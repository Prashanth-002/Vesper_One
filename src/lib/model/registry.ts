import type { PreparedModel } from "./prepare";

/**
 * A module-level handle on the prepared model.
 *
 * The hotspot overlay lives in DOM space but needs the model's measured
 * assembly centres plus the live camera. Rather than threading a ref through
 * the R3F tree (which would couple the overlay to a specific scene graph), the
 * Drone publishes itself here when it becomes ready. Only ever one drone on
 * the page, so a single slot is correct.
 */
let current: PreparedModel | null = null;
const listeners = new Set<(p: PreparedModel | null) => void>();

export const preparedOf = {
  get: () => current,
  set(p: PreparedModel | null) {
    current = p;
    listeners.forEach((fn) => fn(p));
  },
  subscribe(fn: (p: PreparedModel | null) => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};

/**
 * The rig's *live* state, published by the Drone each frame.
 *
 * The camera fit needs to know where the model actually is and how it is
 * actually oriented right now - not what the shot list asked for. The two drift
 * apart because the rig smooths yaw toward its target and adds an accumulating
 * idle spin on top, so a fit computed from the pose alone frames a slightly
 * different orientation than the one being drawn. That mismatch is what let the
 * subject drift off the right edge at some scroll positions while the solver
 * reported a clean fit.
 */
export type LiveRig = {
  /** Total yaw currently applied, radians: smoothed pose yaw + drag + spin. */
  yaw: number;
  /** Total pitch currently applied, radians. */
  pitch: number;
  /** Total bank currently applied, radians. Negative banks to the right. */
  roll: number;
  /** Smoothed explosion amount actually being rendered, 0..1. */
  explode: number;
};

export const liveRig: LiveRig = {
  yaw: 0,
  pitch: 0,
  roll: 0,
  explode: 0,
};
