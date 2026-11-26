/**
 * A tiny mutable command bus between the DOM sections and the render loop.
 *
 * Deliberately not React state: the exploded-view section needs to tell the
 * scene "hold the explode at 1 and let the user drag" on every pointer move,
 * and routing that through React would re-render the canvas tree on each
 * event. These are plain fields read inside useFrame.
 */

export const sceneCommand = {
  /**
   * When non-null, overrides the scroll-derived explode amount. Used by the
   * manual "Reassemble" control so the user can collapse the stack without
   * the scroll position fighting them back.
   */
  explodeOverride: null as number | null,

  /** Drag-to-inspect offset while the exploded section is active, radians. */
  inspectYaw: 0,
  inspectPitch: 0,

  /** True while a drag is in progress (suppresses idle drift). */
  dragging: false,

  /**
   * Exploded-view magnification, 1 = the shot list's authored framing.
   *
   * Multiplied into the solved camera distance as `distance / zoom`, so values
   * above 1 move the camera in and values below 1 back it out. It is a
   * multiplier rather than an absolute distance on purpose: the fit solver
   * already knows how far away the subject has to be for the current aspect
   * ratio and explosion state, and zooming should refine that answer, not
   * replace it. An absolute distance would frame differently after a resize.
   *
   * Only the anatomy section writes this; every other section leaves it at 1.
   */
  zoom: 1,

  /** Reset the inspect offsets with a smooth return, set by the section. */
  resetInspect: false,
};

export function clearExplodeOverride() {
  sceneCommand.explodeOverride = null;
}

export function setExplodeOverride(v: number | null) {
  sceneCommand.explodeOverride = v;
}
