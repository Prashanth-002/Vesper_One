import * as THREE from "three";
import { useMemo } from "react";
import { POSES, poseCamera, type Pose, type Vec3 } from "./journey";

export const FOV = 30;

/** The one camera rig on the page. */
export function useCameraRig() {
  return useMemo(() => new THREE.PerspectiveCamera(FOV, 1, 0.01, 30), []);
}

const up = new THREE.Vector3(0, 1, 0);

/**
 * Resolve a pose into a concrete camera transform.
 *
 * `bias` is the subject's intended offset from frame centre, expressed as a
 * fraction of the frame *width*. That makes it resolution- and
 * distance-independent: "hold the airframe a fifth of a frame to the right"
 * behaves the same whether the camera is 0.6 m or 1.2 m out.
 *
 * Moving the eye along its own right vector slides the subject the other way
 * across frame, so the sign on `shift` is what makes positive bias read as
 * "subject moves right".
 */
export function poseToCamera(
  pose: Pose,
  out: { position: THREE.Vector3; target: THREE.Vector3 },
  aspect: number
) {
  const cam = poseCamera(pose);
  const eye = new THREE.Vector3(cam[0], cam[1], cam[2]);
  const target = new THREE.Vector3(
    pose.target[0],
    pose.target[1],
    pose.target[2]
  );

  const view = target.clone().sub(eye);
  const distance = Math.max(1e-4, view.length());

  // Right vector in the horizontal plane, so the shift never tilts the horizon.
  const right = new THREE.Vector3().crossVectors(view, up).normalize();
  if (!Number.isFinite(right.x)) right.set(1, 0, 0);

  const frameWidth =
    2 * distance * Math.tan((FOV * Math.PI) / 360) * Math.max(0.4, aspect);

  // On a portrait frame a large lateral shift would push the subject off
  // screen entirely, so it is damped as the frame narrows.
  const damp = Math.min(1, Math.max(0.25, (aspect - 0.4) / 1.1));
  const shift = right.multiplyScalar(-pose.bias * frameWidth * damp);

  out.position.copy(eye).add(shift);
  out.target.copy(target).add(shift);
}

/** Linear blend, used for the contact-section handoff. */
export function blendPose(a: Pose, b: Pose, t: number): Pose {
  const l = (x: number, y: number) => x + (y - x) * t;
  const l3 = (x: Vec3, y: Vec3): Vec3 => [
    l(x[0], y[0]),
    l(x[1], y[1]),
    l(x[2], y[2]),
  ];
  return {
    az: l(a.az, b.az),
    el: l(a.el, b.el),
    dist: l(a.dist, b.dist),
    fill: l(a.fill, b.fill),
    // Overrides are flags, not quantities: only blend to "override" when both
    // ends are overrides, which never happens across a section boundary today.
    distOverride: a.distOverride && b.distOverride,
    target: l3(a.target, b.target),
    yaw: l(a.yaw, b.yaw),
    pitch: l(a.pitch, b.pitch),
    roll: l(a.roll, b.roll),
    explode: l(a.explode, b.explode),
    body: l(a.body, b.body),
    bias: l(a.bias, b.bias),
    spin: l(a.spin, b.spin),
    float: l(a.float, b.float),
    pointerTrack: a.pointerTrack && b.pointerTrack,
  };
}

export const HOME_POSE = POSES[0];
