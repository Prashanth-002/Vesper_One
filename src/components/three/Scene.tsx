"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { AdaptiveDpr, PerformanceMonitor } from "@react-three/drei";
import { Drone, projectAssemblyCenter } from "./Drone";
import { StudioRig } from "./StudioRig";
import { FOV, poseToCamera } from "@/lib/scene/camera";
import { sampleWindow, WINDOWS, POSES, poseCamera, type Pose, type SectionId } from "@/lib/scene/journey";
import { fitDistance } from "@/lib/scene/fit";
import { useScrollStore, useReducedMotion } from "@/lib/scroll/progress";
import { liveRig, preparedOf } from "@/lib/model/registry";
import { sceneCommand } from "@/lib/scene/controls";

/**
 * three r183 deprecates `Clock` in favour of `Timer`, and warns on every
 * construction. The construction happens inside React Three Fiber's store
 * (`clock: new THREE.Clock()`) rather than in our code, so migrating our own
 * frames to `Timer` would not silence it. Filter that one message - every other
 * three console call is forwarded untouched.
 */
const threeConsole = globalThis as { __vesperClockWarnFiltered?: boolean };
if (!threeConsole.__vesperClockWarnFiltered) {
  threeConsole.__vesperClockWarnFiltered = true;
  const forward = THREE.getConsoleFunction();
  THREE.setConsoleFunction((type, message, ...params) => {
    if (message.startsWith("THREE.Clock: This module has been deprecated")) return;
    if (forward) return forward(type, message, ...params);
    console[type](message, ...params);
  });
}
/**
 * The single canvas for the whole page.
 *
 * It is fixed and full-viewport, sitting behind the DOM. Sections scroll over
 * it and write their local progress; the camera drives from that. Because the
 * canvas never unmounts, the model never reloads, and the movement is one
 * continuous take rather than a series of per-section scenes.
 */

/**
 * Camera driver.
 *
 * Two jobs, in order:
 *   1. Solve the framing distance from the loaded model's real bounding box, so
 *      the subject fills the frame as authored at whatever aspect ratio the
 *      window happens to be. Poses that set `distOverride` (the lens macro) skip
 *      this.
 *   2. Place the camera on that orbit and smooth only the look-at, which
 *      absorbs scroll jitter without delaying the framing.
 *
 * The bounding box grows while the model explodes - parts travel outward - so
 * the fit is re-run each frame against the live measured extent rather than a
 * one-off measurement. That is why the exploded view never clips as it opens.
 */
function CameraDriver({ poseRef }: { poseRef: React.RefObject<Pose> }) {
  const { camera, size } = useThree();
  const store = useScrollStore();

  const eye = useMemo(() => new THREE.Vector3(), []);
  const out = useMemo(
    () => ({ position: new THREE.Vector3(), target: new THREE.Vector3() }),
    []
  );
  const box = useMemo(() => new THREE.Box3(), []);
  const pivot = useMemo(() => new THREE.Vector3(), []);
  const targetV = useMemo(() => new THREE.Vector3(), []);
  const explodedBox = useMemo(() => new THREE.Box3(), []);

  // Current interpolated look target, smoothed so section handoffs never snap.
  const smoothTarget = useRef(new THREE.Vector3(...POSES[0].target));
  const inited = useRef(false);

  /**
   * Eased anatomy magnification. Starts at 1 (the shot list's own framing) and
   * follows `sceneCommand.zoom` a few tenths of a second behind, so pressing
   * Zoom reads as a camera move rather than a cut.
   */
  const zoomRef = useRef(1);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    const s = store.current;

    const window = WINDOWS[(s.active as SectionId) ?? "hero"] ?? WINDOWS.hero;
    const pose = sampleWindow(window, s.local);

    const aspect = size.width / Math.max(1, size.height);

    // --- solve framing from measured geometry ---
    if (!pose.distOverride) {
      const prepared = preparedOf.get();
      if (prepared) {
        const origin = prepared.wholeCenter;
        const e = liveRig.explode;

        // The box is model-space and axis-aligned, so the solver applies the
        // rig's rotation to it corner by corner. That is far tighter than
        // fitting an already-rotated world-space AABB, which over-estimates and
        // pulled the subject noticeably smaller than authored.
        explodedBox.copy(prepared.whole).union(prepared.exploded);
        box.copy(prepared.whole);
        box.max.lerp(explodedBox.max, e);
        box.min.lerp(explodedBox.min, e);
        box.min.sub(origin);
        box.max.sub(origin);

        // Vertical breathing room: the diagram is tall, so a small extra margin
        // stops the lowest part from kissing the bottom edge.
        const pad = 0.04 * (box.max.y - box.min.y);
        box.max.y += pad;
        box.min.y -= pad;

        // While the stack is open, aim at the centre of the envelope rather
        // than the authored target. The separated assembly is much taller than
        // the airframe and its centre drifts as parts lift, so a fixed aim
        // point leaves the diagram off-centre. Blending by the explosion amount
        // keeps the reassembled shots on their authored composition while
        // letting the diagram centre itself.
        box.getCenter(targetV);
        if (e > 0.001) {
          pose.target = [
            pose.target[0] + (targetV.x - pose.target[0]) * e,
            pose.target[1] + (targetV.y - pose.target[1]) * e,
            pose.target[2] + (targetV.z - pose.target[2]) * e,
          ];
        }
        targetV.set(pose.target[0], pose.target[1], pose.target[2]);

        // Rotation happens about the origin, so that is the pivot.
        pivot.set(0, 0, 0);

        // Solve against the same orientation the rig is actually drawing.
        pose.dist = fitDistance(
          box,
          pivot,
          targetV,
          liveRig.yaw,
          liveRig.pitch,
          liveRig.roll,
          pose.az,
          pose.el,
          aspect,
          { fill: pose.fill, bias: pose.bias }
        );

        /**
         * Anatomy zoom. Dividing the solved distance by the zoom keeps the
         * subject's framing continuous while magnifying it: at zoom 1.6 the
         * camera is 1.6x closer, so the airframe is 1.6x larger on screen.
         *
         * The target comes from the DOM section, but the value used is eased
         * toward it here, once per frame. Applying the raw target would make a
         * button press a cut; easing it makes the move a dolly. The clamp stops
         * a runaway value from putting the camera inside the model.
         */
        const targetZoom = Math.max(0.7, Math.min(1.9, sceneCommand.zoom));
        zoomRef.current +=
          (targetZoom - zoomRef.current) * Math.min(1, dt * 4.5);
        pose.dist = Math.max(0.02, pose.dist / zoomRef.current);
      }
    }

    poseRef.current = pose;

    poseToCamera(pose, out, aspect);

    eye.copy(out.position);

    // Smooth only the look-at, and only lightly: the pose path itself is
    // already continuous, this just absorbs scroll jitter and window changes.
    const k = inited.current ? Math.min(1, dt * 9) : 1;
    smoothTarget.current.lerp(out.target, k);
    inited.current = true;

    camera.position.copy(eye);
    camera.lookAt(smoothTarget.current);

    // Dev-only probe: lets the framing be verified numerically instead of by
    // eyeballing screenshots. Stripped from production builds.
    if (process.env.NODE_ENV !== "production") {
      (window as unknown as { __vesper?: unknown }).__vesper = {
        pose,
        camera,
        width: size.width,
        height: size.height,
      };
    }
  });

  return null;
}

/**
 * Publishes the live camera + measured assembly centres so the DOM overlay can
 * pin labels to real geometry without re-rendering React.
 */
function HotspotBridge() {
  const { camera, size } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    const prepared = preparedOf.get();
    if (!prepared) return;
    for (const id of IDS) {
      const el = document.querySelector<HTMLElement>(
        `[data-hotspot-anchor="${id}"]`
      );
      if (!el) continue;
      const visible = projectAssemblyCenter(
        prepared,
        id,
        camera,
        size.width,
        size.height,
        v
      );
      el.style.transform = `translate3d(${v.x.toFixed(1)}px, ${v.y.toFixed(1)}px, 0)`;
      el.style.opacity = visible ? "1" : "0";
    }
  });

  return null;
}

const IDS = [
  "motor-0",
  "gimbal",
  "battery",
  "internals",
  "gps",
  "shell-upper",
] as const;

export function Scene({
  onModelReady,
}: {
  onModelReady?: (info: { triangles: number; parts: number }) => void;
}) {
  const reduced = useReducedMotion();
  const [dpr, setDpr] = useState(1.6);
  const [failed, setFailed] = useState(false);
  const poseRef = useRef<Pose>(POSES[0]);

  // Prefer a device-appropriate pixel ratio. Capped at 2 - beyond that the
  // cost is invisible but the fill rate doubles.
  useEffect(() => {
    const cap = Math.min(2, window.devicePixelRatio || 1);
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    setDpr(coarse ? Math.min(1.5, cap) : cap);
  }, []);

  if (failed) return null;

  return (
    <Canvas
      className="!fixed inset-0"
      style={{ position: "fixed", inset: 0, pointerEvents: "none" }}
      dpr={dpr}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
        preserveDrawingBuffer: false,
      }}
      camera={{ fov: FOV, near: 0.01, far: 20, position: poseCamera(POSES[0]) }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.06;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
      }}
      onError={() => setFailed(true)}
      frameloop={reduced ? "demand" : "always"}
    >
      <PerformanceMonitor
        onDecline={() => setDpr((d) => Math.max(1, d - 0.25))}
        onIncline={() => setDpr((d) => Math.min(2, d + 0.1))}
      />
      <AdaptiveDpr pixelated={false} />

      <Suspense fallback={null}>
        <StudioRig tier={dpr > 1.4 ? "high" : "low"} />
        <Drone poseRef={poseRef} onReady={onModelReady} />
      </Suspense>

      <CameraDriver poseRef={poseRef} />
      <HotspotBridge />
    </Canvas>
  );
}
