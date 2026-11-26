"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import {
  prepareModel,
  applyExplode,
  applyAssemblyOpacity,
  applyPropSpin,
  applyGimbalLook,
  applyEyeLook,
  type PreparedModel,
} from "@/lib/model/prepare";
import { liveRig, preparedOf } from "@/lib/model/registry";
import type { SampledPose } from "@/lib/scene/journey";
import { sceneCommand } from "@/lib/scene/controls";
import {
  bindPointerTracking,
  easePointer,
  pointerEased,
} from "@/lib/scene/pointer";

export const MODEL_URL = "/models/drone.glb";

/**
 * Idle turn ceiling and pointer influence, radians.
 *
 * The hero no longer spins continuously - it holds an angle and drifts gently
 * toward the cursor, which is what makes it feel alive without reading as a
 * turntable. Every other section already holds a fixed angle, so this ceiling
 * now only bounds the hero's own drift.
 */
const SPIN_LIMIT = 0.26;

/**
 * Idle-drift decay time constant, per second.
 *
 * When a pose stops asking for spin, the accumulated angle is wound back to zero
 * rather than frozen, so every section that does not spin shows the airframe at
 * exactly the hero's resting orientation. The rate is deliberately gentle: at
 * 1.1/s the drift decays over about a second, which keeps the settle smooth
 * instead of snapping the model back the instant the rate passes zero.
 */
const SPIN_DECAY = 1.1;

/** How far the airframe turns toward the cursor, radians at full deflection. */
const HERO_POINTER_YAW = 0.2;
const HERO_POINTER_PITCH = 0.06;

/**
 * How far the gimbal and eyes turn toward the cursor, radians.
 *
 * The lens points along the airframe's +Z. A rotation of +a about Y moves that
 * vector to (sin a, 0, cos a), i.e. toward +X, and a rotation of +b about X
 * moves it to (0, -sin b, cos b), i.e. downward. So POSITIVE yaw and POSITIVE
 * tilt both point the head the way a positive pointer x/y should read.
 *
 * The camera is the expressive element and swings freely; the eyes are set in
 * the nose moulding and only shift within their sockets, so their range is a
 * small fraction of the camera's - enough to read as alive, not enough to look
 * detached from the shell.
 */
const GIMBAL_YAW = 0.5;
const GIMBAL_TILT = 0.26;
/**
 * The sensors are small - a 16 mm housing on a 258 mm airframe - so the angle
 * is generous even though the movement is not: at this range the glass shifts
 * by about a millimetre and a half, which reads as a glance without lifting the
 * housing out of its recess.
 */
const EYE_YAW = 0.26;
const EYE_TILT = 0.16;

/**
 * Propeller idle speed, radians per second (~2.2 rev/s).
 *
 * Fast enough to read as turning rather than twitching, slow enough that the
 * two-blade silhouette is still legible at a glance. At the 60fps the page
 * targets this is about 23 degrees per frame, which is well under the point
 * where a two-blade prop starts to strobe.
 */
const PROP_SPIN = 14;

/**
 * Prepared-model cache.
 *
 * `prepareModel` mutates the scene (clones materials, tags nodes) and records
 * each part's rest position. In React StrictMode a component can mount twice,
 * and useGLTF returns the same cached scene object - re-preparing it would
 * capture already-exploded positions as "rest" and the model would drift.
 * Keying on the scene object makes preparation idempotent.
 */
const preparedCache = new WeakMap<THREE.Object3D, PreparedModel>();

// Reused by the dev-only framing probe.
const probeBox = new THREE.Box3();
const probeVec = new THREE.Vector3();

function getPrepared(scene: THREE.Object3D) {
  const hit = preparedCache.get(scene);
  if (hit) return hit;
  const made = prepareModel(scene as THREE.Group);
  preparedCache.set(scene, made);
  return made;
}

type Props = {
  poseRef: React.RefObject<SampledPose>;
  onReady?: (info: { triangles: number; parts: number }) => void;
};

export function Drone({ poseRef, onReady }: Props) {
  const { scene } = useGLTF(MODEL_URL);
  const group = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);

  const prepared = useMemo(() => getPrepared(scene), [scene]);

  const reported = useRef(false);
  useEffect(() => {
    preparedOf.set(prepared);
    if (reported.current) return;
    reported.current = true;
    onReady?.({ triangles: prepared.triangles, parts: prepared.parts.length });
  }, [onReady, prepared]);

  // Cursor tracking drives both the hero's drift and the gimbal's aim.
  useEffect(() => {
    bindPointerTracking();
  }, []);

  // `spinAccum` integrates the idle turn rather than multiplying a rate by
  // elapsed time. Multiplying by clock time means the angle depends on how long
  // the tab has been open, so returning to the hero after reading the page finds
  // the aircraft part-way through an arbitrary rotation - which reads as the
  // model "spinning for ages" between sections. Integrating the rate keeps the
  // turn proportional to time actually spent in that pose, and the rate itself
  // is blended toward zero as soon as a section wants a fixed angle.
  const smooth = useRef({
    explode: 0,
    body: 1,
    yaw: 0,
    pitch: 0,
    roll: 0,
    spinAccum: 0,
  });

  useFrame((state, delta) => {
    const pose = poseRef.current;
    if (!pose || !group.current || !inner.current) return;

    const dt = Math.min(0.05, delta);
    const s = smooth.current;

    // --- explode (scroll amount, or the user's manual override) ---
    const targetExplode = sceneCommand.explodeOverride ?? pose.explode;
    s.explode += (targetExplode - s.explode) * Math.min(1, dt * 7.5);
    applyExplode(prepared, s.explode);

    // --- body ghosting ---
    //
    // Nothing ghosts any more: the exploded view relies on real separation, and
    // the optics section shows the airframe whole. `body` therefore stays at 1
    // and the blend is kept only so a future pose could ask for it. Snapping
    // straight to 1 (rather than easing) guarantees the model never appears
    // semi-transparent when a section arrives.
    s.body = pose.body >= 0.999 ? 1 : pose.body;
    applyAssemblyOpacity(prepared, s.body);

    // --- orientation: scroll yaw plus any drag inspection offset ---
    const dragYaw = sceneCommand.inspectYaw;
    const dragPitch = sceneCommand.inspectPitch;

    // --- cursor proximity ---
    //
    // The airframe drifts a few degrees toward the pointer and the gimbal looks
    // at it. Both are scaled by `weight`, which falls to zero when the pointer
    // leaves the window, so the aircraft settles back to its resting attitude
    // instead of freezing mid-turn.
    easePointer(dt);
    const px = pointerEased.x * pointerEased.weight;
    const py = pointerEased.y * pointerEased.weight;

    // Only the hero responds as a whole airframe; in later sections the model's
    // attitude belongs to the shot list, and the gimbal carries all the motion.
    const heroInfluence = pose.pointerTrack ? 1 : 0;

    s.yaw +=
      (pose.yaw +
        dragYaw +
        px * HERO_POINTER_YAW * heroInfluence -
        s.yaw) *
      Math.min(1, dt * 5);
    s.pitch +=
      (pose.pitch +
        dragPitch +
        py * HERO_POINTER_PITCH * heroInfluence -
        s.pitch) *
      Math.min(1, dt * 5);

    // --- bank ---
    //
    // The shot list can bank the airframe about its fore-aft axis, which is what
    // gives the transitional poses a little life. It is eased like the other
    // angles and NEVER combined with the idle wobble below, so a pose that asks
    // for zero roll really is level.
    s.roll += (pose.roll - s.roll) * Math.min(1, dt * 5);

    // --- idle float and slow spin ---
    //
    // The idle turn integrates a rate, so its angle depends on how long the pose
    // has been held rather than on tab uptime. When the shot list stops asking
    // for spin, the accumulated angle is wound back to zero rather than frozen:
    // without that, lingering anywhere on the page kept the model further round,
    // so the airframe arrived at the optics section at a different angle from the
    // one it opened the page with. Every section that does not ask to spin
    // therefore shows the model at exactly the hero's resting orientation.
    if (Math.abs(pose.spin) > 0.005) {
      s.spinAccum += pose.spin * dt;
      s.spinAccum = Math.max(-SPIN_LIMIT, Math.min(SPIN_LIMIT, s.spinAccum));
    } else {
      s.spinAccum -= s.spinAccum * Math.min(1, dt * SPIN_DECAY);
      if (Math.abs(s.spinAccum) < 1e-4) s.spinAccum = 0;
    }
    const t = state.clock.getElapsedTime();
    const floatY = Math.sin(t * 0.72) * pose.float;
    // The wobble is added to the authored bank rather than replacing it, so a
    // banking pose still breathes. It is zeroed when the pose is not floating,
    // which keeps the settled studio shots perfectly steady.
    const wobble = Math.sin(t * 0.42) * 0.01 * (pose.float > 0.0005 ? 1 : 0);

    inner.current.rotation.set(s.pitch, s.yaw + s.spinAccum, s.roll + wobble);

    // Only the float offset animates; the recentring offset is a static
    // translate inside the rotating group, so the fit solver can treat the
    // model as "rotation about the origin" exactly.
    group.current.position.y = floatY;

    // Publish what is actually on screen. The fit runs from the shot list's
    // yaw, but the rig smooths toward it and adds an accumulating idle spin, so
    // the two drift apart; solving against the live values keeps the subject
    // where the solver says it is.
    liveRig.yaw = s.yaw + s.spinAccum;
    liveRig.pitch = s.pitch;
    liveRig.roll = s.roll + wobble;
    liveRig.explode = s.explode;

    // Dev-only probe: publishes the model's real projected extent in CSS pixels
    // so framing can be checked numerically. Removed from production builds.
    if (process.env.NODE_ENV !== "production" && state.camera) {
      const box = probeBox.setFromObject(prepared.root);
      if (!box.isEmpty()) {
        const cam = state.camera as THREE.PerspectiveCamera;
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;

        for (let i = 0; i < 8; i++) {
          probeVec.set(
            i & 1 ? box.max.x : box.min.x,
            i & 2 ? box.max.y : box.min.y,
            i & 4 ? box.max.z : box.min.z
          );
          probeVec.project(cam);
          const sx = (probeVec.x * 0.5 + 0.5) * state.size.width;
          const sy = (-probeVec.y * 0.5 + 0.5) * state.size.height;
          if (sx < minX) minX = sx;
          if (sx > maxX) maxX = sx;
          if (sy < minY) minY = sy;
          if (sy > maxY) maxY = sy;
        }

        (window as unknown as { __framing?: unknown }).__framing = {
          centre: [
            +prepared.wholeCenter.x.toFixed(4),
            +prepared.wholeCenter.y.toFixed(4),
            +prepared.wholeCenter.z.toFixed(4),
          ],
          left: +minX.toFixed(1),
          right: +maxX.toFixed(1),
          top: +minY.toFixed(1),
          bottom: +maxY.toFixed(1),
          fillW: +((maxX - minX) / state.size.width).toFixed(3),
          centreX: +((minX + maxX) / 2 / state.size.width).toFixed(3),
          fillH: +((maxY - minY) / state.size.height).toFixed(3),
          offLeft: minX < 0,
          offRight: maxX > state.size.width,
          offTop: minY < 0,
          offBottom: maxY > state.size.height,
        };
      }
    }
    // --- gimbal and eyes ---
    //
    // Both look at the same point, so both turn the SAME way - the opposite
    // motion in the brief was the symptom of the old negative sign, which made
    // the head turn away from the cursor while it was meant to follow it.
    //
    // See the constants above for why positive yaw/tilt are the correct sign:
    // the lens points along +Z, so +Y rotation looks toward +X (right of screen)
    // and +X rotation looks toward -Y (down the screen).
    applyGimbalLook(prepared, px * GIMBAL_YAW, py * GIMBAL_TILT);
    applyEyeLook(prepared, px * EYE_YAW, py * EYE_TILT);

    // --- propellers ---
    //
    // Spun from the same integrated clock as the float, at a constant idle
    // speed. They keep turning in every section - a drone whose props are frozen
    // reads as a dead object, and the exploded view in particular benefits from
    // the blades still turning on their separated hubs.
    applyPropSpin(prepared, t * PROP_SPIN);
  });

  return (
    // Three nested groups, each with one job:
    //   group  - carries the idle float offset only
    //   inner  - rotates (yaw, pitch, roll)
    //   centre - static translate that puts the airframe's measured centre on
    //            the rotation origin, so the model turns about itself instead of
    //            swinging around the model file's arbitrary origin. The fit
    //            solver relies on this: it assumes rotation about (0,0,0).
    <group ref={group}>
      <group ref={inner}>
        <group
          position={[
            -prepared.wholeCenter.x,
            -prepared.wholeCenter.y,
            -prepared.wholeCenter.z,
          ]}
        >
          <primitive object={prepared.root} />
        </group>
      </group>
    </group>
  );
}

useGLTF.preload(MODEL_URL);

/** Project an assembly's measured centre into CSS pixel space. */
export function projectAssemblyCenter(
  prepared: PreparedModel,
  assemblyId: string,
  camera: THREE.Camera,
  width: number,
  height: number,
  out: THREE.Vector3
) {
  const c = prepared.centers.get(assemblyId as never);
  if (!c) return false;
  out.copy(c).project(camera);
  out.x = (out.x * 0.5 + 0.5) * width;
  out.y = (-out.y * 0.5 + 0.5) * height;
  return out.z < 1;
}
