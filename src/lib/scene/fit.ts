import * as THREE from "three";

/**
 * Distance solver for shot framing.
 *
 * Why this exists: choosing a camera distance by hand and hoping the subject
 * fits does not survive contact with a real asset. An earlier pass reasoned
 * from "visible width at distance d" using the airframe's flat 0.36 m diagonal,
 * and the measured result came out 1.9x wider than predicted - because the
 * subject is a rotated *box under perspective*, so its nearest corners are
 * magnified far beyond the flat-projection figure. Every hand-tuned distance
 * was wrong by a different amount, which is why parts kept clipping.
 *
 * So the shot list authors a *fill* instead - "the subject should occupy this
 * fraction of frame width" - and the distance is solved from the live geometry.
 * That makes framing correct at any aspect ratio and any extent, including the
 * exploded state, which is larger than the assembled one.
 *
 * DERIVATION
 * ----------
 * The model rotates about `pivot` (its measured centre) and the camera looks at
 * `target`; those are usually the same point but not always - the exploded shot
 * lifts the target so the separated stack sits higher in frame. A corner c maps
 * to world space as
 *
 *     w = R * (c - pivot) + pivot
 *
 * and the vector the camera actually sees is `rel = w - target`. With the eye at
 * `target + d*u` looking along `f = -u`, and an orthonormal basis (f, r, up):
 *
 *     depth z = rel . f + d
 *     horiz h = rel . r        (independent of d, because u ⊥ r)
 *     vert  v = rel . up
 *
 * The NDC limit then pins d per corner:
 *
 *     |h| / (z * tanHalf * aspect) <= halfX,   |v| / (z * tanHalf) <= halfY
 *
 *     =>  d >= |h| / (halfX * tanHalf * aspect) + rel.f   (since z >= 0 needs
 *             d >= -rel.f, and solving gives d = |h|/(...) - rel.f ... see below)
 *
 * Solving |h| <= halfX * tanHalf * aspect * (rel.f + d) for d:
 *
 *     d >= |h| / (halfX * tanHalf * aspect) - rel.f
 *
 * Taking the maximum over the eight corners gives the answer. NDC spans -1..1
 * across the frame, so a subject filling fraction `fill` of the width has NDC
 * half-extent exactly `fill`.
 */

const TAN_HALF = Math.tan((30 * Math.PI) / 360);

/**
 * Fraction of the half-frame the subject may occupy before touching an edge.
 *
 * The earlier 0.88 assumed the supplied box was a tight fit; it is not. The
 * boxes handed in here are axis-aligned bounds of a rotated, perspective-
 * projected subject, so they over-estimate away from the cardinal angles. 0.8
 * leaves just enough air that the silhouette never kisses the frame edge while
 * still filling it convincingly.
 */
const EDGE = 0.8;

const _u = new THREE.Vector3();
const _f = new THREE.Vector3();
const _r = new THREE.Vector3();
const _up = new THREE.Vector3();
const _rel = new THREE.Vector3();

export type FitOptions = {
  /** Intended subject width as a fraction of frame width. */
  fill: number;
  /** Horizontal subject offset from frame centre, fraction of frame width. */
  bias?: number;
};

/**
 * Required camera distance for `box` seen from (azimuth, elevation), with the
 * model rotated by (yaw, pitch) about `pivot` and the camera aimed at `target`.
 */
export function fitDistance(
  box: THREE.Box3,
  pivot: THREE.Vector3,
  target: THREE.Vector3,
  yaw: number,
  pitch: number,
  roll: number,
  azimuthDeg: number,
  elevationDeg: number,
  aspect: number,
  opts: FitOptions
): number {
  if (box.isEmpty()) return 1;

  const a = (azimuthDeg * Math.PI) / 180;
  const e = (elevationDeg * Math.PI) / 180;

  // Eye direction from target, and the camera basis it implies.
  _u.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
  _f.copy(_u).negate();
  _r.crossVectors(_f, THREE.Object3D.DEFAULT_UP);
  if (_r.lengthSq() < 1e-9) _r.set(1, 0, 0);
  _r.normalize();
  _up.crossVectors(_r, _f).normalize();

  const a2 = Math.max(0.35, aspect);

  // How much of the half-frame the subject may use. A biased subject has less
  // room on the side it is pushed toward, so the allowance shrinks by twice the
  // bias (NDC offset = 2 * bias).
  const bias = opts.bias ?? 0;
  const allowedX = Math.max(0.08, EDGE - 2 * Math.abs(bias));
  const allowedY = EDGE;

  // Authoring intent, never exceeding what fits.
  const halfX = Math.min(Math.max(0.05, opts.fill), allowedX);
  const halfY = allowedY;

  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);

  let required = 0.02;

  for (let i = 0; i < 8; i++) {
    const lx = (i & 1 ? box.max.x : box.min.x) - pivot.x;
    const ly = (i & 2 ? box.max.y : box.min.y) - pivot.y;
    const lz = (i & 4 ? box.max.z : box.min.z) - pivot.z;

    // Euler order is three's default "XYZ", so the composed matrix is
    // R = Rx * Ry * Rz: a corner is rolled about Z FIRST, then yawed about Y,
    // then pitched about X. Mirrors the Drone rig exactly - the solver must be
    // told about every axis the rig actually draws, in the right order, or the
    // box it measures stops matching the silhouette on screen.
    const xr = lx * cr - ly * sr;
    const yr = lx * sr + ly * cr;
    const x2 = xr * cy + lz * sy;
    const z2 = -xr * sy + lz * cy;
    const y3 = yr * cp - z2 * sp;
    const z3 = yr * sp + z2 * cp;

    // World position of this corner, then the vector the camera sees.
    _rel.set(
      x2 + pivot.x - target.x,
      y3 + pivot.y - target.y,
      z3 + pivot.z - target.z
    );

    const z0 = _rel.dot(_f);
    const hx = Math.abs(_rel.dot(_r));
    const hy = Math.abs(_rel.dot(_up));

    // d >= |h| / (half * tanHalf * scale) - z0
    const dx = hx / (halfX * TAN_HALF * a2) - z0;
    const dy = hy / (halfY * TAN_HALF) - z0;

    required = Math.max(required, dx, dy);
  }

  // Never let the solver put the camera inside the subject.
  const radius = box.getSize(new THREE.Vector3()).length() / 2;
  return Math.max(0.02, required, radius * 0.75);
}
