"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eyebrow } from "@/components/ui/primitives";
import { HOTSPOTS, type HotspotId } from "@/lib/model/components";
import { sceneCommand } from "@/lib/scene/controls";

/**
 * Section 3 - exploded view.
 *
 * Three interaction layers:
 *
 * 1. SCROLL separates the stack. The section is tall and sticky; the scene
 *    reads its progress and drives the explode amount, so the separation is
 *    scrubbable in both directions.
 * 2. DRAG lets the user orbit the separated stack. Pointer deltas are written
 *    into a mutable command object and consumed by the render loop - no React
 *    state per pointer move.
 * 3. HOTSPOTS pin labels to measured assembly centres. The scene projects each
 *    centre to screen space every frame and writes a transform onto the
 *    matching DOM node, so labels track the real geometry even mid-drag.
 *
 * The "Reassemble" control writes an override so the user can collapse the
 * model without scrolling - and it stays collapsed until they scroll or hit
 * reset, rather than snapping back.
 */
/**
 * Zoom limits.
 *
 * 1.8x was the first instinct, but the separated stack is nearly twice the
 * airframe's height and the fit already fills the frame vertically - at 1.8x the
 * top propellers and the landing gear both left the window, which reads as a
 * bug rather than a close-up. 1.5x crops just enough to feel like leaning in
 * while every sub-assembly stays reachable.
 */
const MIN_ZOOM = 0.8;
const MAX_ZOOM = 1.5;
const STEP_ZOOM = 0.15;
const ZOOM_LEVELS = [0.8, 1, 1.15, 1.3, 1.5];

/** Snap to the nearest authored level so the readout stays a clean number. */
function stepZoom(current: number, delta: number) {
  const next = current + delta;
  let best = ZOOM_LEVELS[0];
  for (const level of ZOOM_LEVELS) {
    if (Math.abs(level - next) < Math.abs(best - next)) best = level;
  }
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, best));
}

export function Exploded() {
  const sectionRef = useRef<HTMLElement>(null);
  const dragRef = useRef<{
    active: boolean;
    x: number;
    y: number;
    startYaw: number;
    startPitch: number;
  }>({ active: false, x: 0, y: 0, startYaw: 0, startPitch: 0 });

  const [assembled, setAssembled] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [activeHotspot, setActiveHotspot] = useState<HotspotId | null>(null);
  const [inView, setInView] = useState(false);
  const [zoom, setZoom] = useState(1);

  // Publish the zoom to the render loop. A plain assignment, not React state in
  // the scene: the scene eases toward this value inside its own frame loop.
  useEffect(() => {
    sceneCommand.zoom = inView ? zoom : 1;
  }, [zoom, inView]);

  // Only respond to pointer events while this section actually owns the frame.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => setInView(e.intersectionRatio > 0.35),
      { threshold: [0, 0.35, 0.6, 1] }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Release the explode override once the section is left behind, so the next
  // section's scroll state is authoritative again. Zoom resets too - the
  // anatomy is the only section that magnifies, and leaving the value behind
  // would silently reframe the optics section.
  useEffect(() => {
    if (inView) return;
    sceneCommand.explodeOverride = null;
    sceneCommand.inspectYaw = 0;
    sceneCommand.inspectPitch = 0;
    sceneCommand.zoom = 1;
    setZoom(1);
    setAssembled(false);
    setActiveHotspot(null);
  }, [inView]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!inView) return;
      // Ignore clicks that land on a control or a hotspot button.
      const target = e.target as HTMLElement;
      if (target.closest("button, a, input, textarea, select")) return;

      dragRef.current = {
        active: true,
        x: e.clientX,
        y: e.clientY,
        startYaw: sceneCommand.inspectYaw,
        startPitch: sceneCommand.inspectPitch,
      };
      sceneCommand.dragging = true;
      setDragging(true);
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    },
    [inView]
  );

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d.active) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    // Clamp yaw so the user can always get back to a readable angle.
    sceneCommand.inspectYaw = d.startYaw + dx * 0.008;
    sceneCommand.inspectPitch = Math.max(
      -0.55,
      Math.min(0.55, d.startPitch + dy * 0.004)
    );
  }, []);

  const endDrag = useCallback(() => {
    dragRef.current.active = false;
    sceneCommand.dragging = false;
    setDragging(false);
  }, []);

  const reassemble = () => {
    const next = assembled ? null : 0;
    sceneCommand.explodeOverride = next;
    setAssembled(!assembled);
    sceneCommand.inspectYaw = 0;
    sceneCommand.inspectPitch = 0;
  };

  return (
    <section
      ref={sectionRef}
      data-scene-section="explode"
      id="anatomy"
      className="relative z-10 h-[250vh] sm:h-[280vh]"
      aria-labelledby="explode-title"
    >
      <div
        className="sticky top-0 flex h-[100svh] touch-none select-none flex-col justify-between overflow-hidden"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={endDrag}
        style={{ cursor: dragging ? "grabbing" : inView ? "grab" : "default" }}
      >
        {/* ---------- Hotspot layer ---------- */}
        <HotspotLayer
          active={activeHotspot}
          onHover={setActiveHotspot}
          visible={inView}
        />

        {/* ---------- Top rail ---------- */}
        <div className="relative z-20 mx-auto w-full max-w-[1600px] px-5 pt-24 sm:px-8 sm:pt-28 lg:px-12">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <Eyebrow index="03">Anatomy</Eyebrow>
              <h2
                id="explode-title"
                className="mt-5 max-w-[16ch] text-[clamp(1.75rem,3.6vw,3.1rem)] font-normal leading-[1.05] tracking-[-0.03em] text-bone"
              >
                Every component, in its place.
              </h2>
            </div>

            <p className="max-w-[34ch] text-[0.8125rem] leading-relaxed text-slate">
              Scroll to separate the airframe. Drag to inspect the assembly from
              any angle.
            </p>
          </div>
        </div>

        {/* ---------- Bottom rail: legend + controls ---------- */}
        <div className="relative z-20 mx-auto w-full max-w-[1600px] px-5 pb-8 sm:px-8 sm:pb-10 lg:px-12">
          <div className="flex flex-col gap-5 border-t border-hair pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-7 gap-y-2.5">
              <span className="font-mono text-[0.5625rem] uppercase tracking-[0.2em] text-ash">
                Sub-assemblies
              </span>
              {[
                "Airframe",
                "Propulsion",
                "Avionics",
                "Power",
                "Gimbal",
              ].map((label) => (
                <span
                  key={label}
                  className="flex items-center gap-2 text-[0.75rem] text-silver"
                >
                  <span className="h-1 w-1 rounded-full bg-ice/60" />
                  {label}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden font-mono text-[0.5625rem] uppercase tracking-[0.18em] text-ash sm:inline">
                Drag to inspect
              </span>

              {/* Zoom. The scene eases toward `sceneCommand.zoom`, so both
                  buttons and the readout feel like camera controls rather than
                  a value being set. */}
              <div
                className="flex items-center gap-1 rounded-full border border-hair-strong p-1"
                role="group"
                aria-label="Zoom the assembly"
              >
                <button
                  type="button"
                  onClick={() => setZoom((z) => stepZoom(z, -STEP_ZOOM))}
                  disabled={zoom <= MIN_ZOOM + 1e-3}
                  aria-label="Zoom out"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-bone transition-colors duration-300 hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-transparent"
                >
                  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                    <path d="M1 5h8" stroke="currentColor" strokeWidth="1.2" />
                  </svg>
                </button>

                <span
                  className="w-9 select-none text-center font-mono text-[0.5625rem] tabular-nums text-ash"
                  aria-live="polite"
                >
                  {zoom.toFixed(1)}x
                </span>

                <button
                  type="button"
                  onClick={() => setZoom((z) => stepZoom(z, STEP_ZOOM))}
                  disabled={zoom >= MAX_ZOOM - 1e-3}
                  aria-label="Zoom in"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-bone transition-colors duration-300 hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-transparent"
                >
                  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                    <path
                      d="M1 5h8M5 1v8"
                      stroke="currentColor"
                      strokeWidth="1.2"
                    />
                  </svg>
                </button>
              </div>

              <button
                type="button"
                onClick={reassemble}
                className="rounded-full border border-hair-strong px-5 py-2 text-[0.75rem] font-medium text-bone transition-colors duration-500 hover:border-white/35 hover:bg-white/[0.05]"
              >
                {assembled ? "Separate again" : "Reassemble"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Hotspot overlay.
 *
 * Each label is absolutely positioned at 0,0 and moved with a transform that
 * the render loop writes directly (see Scene.tsx / HotspotBridge). Using a
 * transform instead of left/top keeps it on the compositor.
 */
function HotspotLayer({
  active,
  onHover,
  visible,
}: {
  active: HotspotId | null;
  onHover: (id: HotspotId | null) => void;
  visible: boolean;
}) {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 hidden md:block"
      aria-hidden={!visible}
    >
      {HOTSPOTS.map((h) => {
        const isActive = active === h.id;
        return (
          <div
            key={h.id}
            data-hotspot-anchor={h.anchor}
            className="absolute left-0 top-0 will-change-transform"
            style={{ opacity: 0 }}
          >
            <div className="relative -translate-x-1/2 -translate-y-1/2">
              <button
                type="button"
                onMouseEnter={() => onHover(h.id)}
                onMouseLeave={() => onHover(null)}
                onFocus={() => onHover(h.id)}
                onBlur={() => onHover(null)}
                className="pointer-events-auto flex h-6 w-6 items-center justify-center rounded-full"
                aria-label={`${h.label}: ${h.lines.join(", ")}`}
              >
                <span
                  className={`absolute inset-0 rounded-full border transition-all duration-500 ${
                    isActive
                      ? "scale-100 border-ice/60 bg-ice/10"
                      : "scale-[0.55] border-white/30 bg-white/5"
                  }`}
                />
                <span
                  className={`h-1 w-1 rounded-full transition-colors duration-500 ${
                    isActive ? "bg-ice" : "bg-white/70"
                  }`}
                />
              </button>

              {/* Label card */}
              <div
                className={`pointer-events-none absolute left-7 top-1/2 w-[11.5rem] -translate-y-1/2 transition-all duration-500 ${
                  isActive
                    ? "translate-x-0 opacity-100"
                    : "pointer-events-none -translate-x-1 opacity-0"
                }`}
              >
                <div className="rounded-md border border-hair-strong bg-ground-2/92 p-3 backdrop-blur-md">
                  <p className="font-mono text-[0.5625rem] uppercase tracking-[0.18em] text-ice/80">
                    {h.label}
                  </p>
                  <ul className="mt-2 space-y-1">
                    {h.lines.map((line) => (
                      <li
                        key={line}
                        className="text-[0.6875rem] leading-snug text-silver"
                      >
                        {line}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
