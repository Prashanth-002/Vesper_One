/**
 * Pointer input, published for the render loop.
 *
 * Two independent consumers:
 *
 * - The hero yaw, which turns the airframe a few degrees toward the cursor.
 * - The gimbal, which yaws and tilts its head to look at the cursor.
 *
 * Kept in a mutable module object rather than React state because it updates on
 * every pointer move and the scene reads it inside `useFrame` - a state update
 * per move would re-render the whole tree at 120 Hz.
 *
 * Values are normalised to -1..1 across the viewport so the effect is
 * resolution-independent, and they are eased toward zero when the pointer
 * leaves so the aircraft settles rather than freezing mid-turn.
 */
export type PointerState = {
  /** -1 (left edge) .. 1 (right edge). */
  x: number;
  /** -1 (top edge) .. 1 (bottom edge). */
  y: number;
  /** 0..1, ramps down when the pointer is absent or over a control. */
  weight: number;
};

export const pointer: PointerState = { x: 0, y: 0, weight: 0 };

/** Eased pointer values, written by the render loop and read by whatever needs
 *  them (the gimbal uses these so the head does not snap between moves). */
export const pointerEased: PointerState = { x: 0, y: 0, weight: 0 };

let bound = false;

/** Start listening. Safe to call from several components; binds once. */
export function bindPointerTracking() {
  if (bound || typeof window === "undefined") return;
  bound = true;

  const onMove = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    pointer.weight = 1;
  };

  const leave = () => {
    pointer.weight = 0;
  };

  window.addEventListener("pointermove", onMove, { passive: true });
  // Touch devices have no hover state, so a tap should not leave the head
  // permanently off-centre.
  window.addEventListener("pointerdown", onMove, { passive: true });
  window.addEventListener("pointerleave", leave);
  document.addEventListener("pointerleave", leave);
  window.addEventListener("blur", leave);
}

/**
 * Ease the raw pointer values. Called once per frame from the Drone, before
 * anything reads `pointerEased`.
 */
export function easePointer(dt: number) {
  const k = Math.min(1, dt * 6);
  pointerEased.x += (pointer.x - pointerEased.x) * k;
  pointerEased.y += (pointer.y - pointerEased.y) * k;
  pointerEased.weight += (pointer.weight - pointerEased.weight) * Math.min(1, dt * 4);
}
