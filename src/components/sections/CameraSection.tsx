"use client";

import { useRef, useState } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { Eyebrow } from "@/components/ui/primitives";
import { cameraFeatures } from "@/lib/product";

/**
 * Section 4 - camera technology.
 *
 * The 3D scene handles the macro: as this section scrolls the camera dives to
 * the lens while the airframe ghosts back to 4% opacity (see POSES[6] and
 * applyBodyOpacity). That means the visual proof of the camera is the actual
 * camera geometry, not a stock render.
 *
 * The DOM layer is an annotation system: a numbered index on the left that
 * highlights as you scroll, and a stack of capability cards on the right. The
 * leader lines are drawn with pseudo-elements so they stay crisp at any DPR.
 */
export function CameraSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });

  // A single vertical rule that grows with scroll - a subtle positional cue.
  const ruleScale = useTransform(scrollYProgress, [0.15, 0.75], [0, 1]);

  return (
    <section
      ref={sectionRef}
      data-scene-section="camera"
      id="technology"
      /*
        The generous min-height is scroll room for the scene, not layout: the
        exploded diagram folds back together across this section's entry, and it
        needs distance to do that smoothly rather than snapping shut at the
        boundary.
      */
      className="relative z-10 pb-[30vh] lg:min-h-[200vh]"
      aria-labelledby="camera-title"
    >
      {/* Intro plate */}
      <div className="mx-auto w-full max-w-[1600px] px-5 pt-28 sm:px-8 sm:pt-36 lg:px-12">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Eyebrow index="04">Optics</Eyebrow>
            <h2
              id="camera-title"
              className="mt-6 text-[clamp(2rem,4.6vw,3.9rem)] font-normal leading-[1.02] tracking-[-0.035em] text-bone"
            >
              The reason
              <br />
              <span className="text-silver">it flies.</span>
            </h2>
          </div>
          <div className="lg:col-span-5 lg:col-start-8 lg:pt-4">
            <p className="lede max-w-[42ch]">
              Everything forward of the battery exists to serve one component.
              A three-axis gimbal carries the lens on machined arms, isolated
              from the airframe by rubber dampers, so the frame stays still while
              the aircraft does not.
            </p>
          </div>
        </div>
      </div>

      {/*
        The macro stage. Tall enough to give the camera dive room to breathe.
        The 3D lens sits in the empty left column, so this section deliberately
        keeps its left side clear on desktop.
      */}
      <div className="relative mt-16 sm:mt-24">
        <div className="mx-auto w-full max-w-[1600px] px-5 sm:px-8 lg:px-12">
          <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
            {/* Left: annotation index (desktop only) */}
            <div className="hidden lg:col-span-3 lg:block">
              <div className="sticky top-32">
                <p className="font-mono text-[0.5625rem] uppercase tracking-[0.2em] text-ash">
                  Capabilities
                </p>
                <motion.div
                  className="mt-5 h-px w-full origin-left bg-white/12"
                  style={{ scaleX: ruleScale }}
                  aria-hidden="true"
                />
                <ol className="mt-6 space-y-3.5">
                  {cameraFeatures.map((f, i) => (
                    <li key={f.id}>
                      <button
                        type="button"
                        onMouseEnter={() => setActive(i)}
                        onFocus={() => setActive(i)}
                        className="group flex w-full items-baseline gap-3 text-left"
                      >
                        <span
                          className={`font-mono text-[0.5625rem] tabular-nums tracking-[0.1em] transition-colors duration-400 ${
                            active === i ? "text-ice" : "text-ash"
                          }`}
                        >
                          {f.index}
                        </span>
                        <span
                          className={`text-[0.8125rem] leading-snug transition-colors duration-400 ${
                            active === i
                              ? "text-bone"
                              : "text-slate group-hover:text-silver"
                          }`}
                        >
                          {f.title}
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/*
              Centre column: reserved for the 3D airframe. The model is biased
              into this gap by its shot bias rather than by DOM layout, so the
              spacer only has to hold the height the sticky copy needs.
            */}
            <div className="hidden lg:col-span-4 lg:block" aria-hidden="true">
              <div className="h-[38rem]" />
            </div>

            {/* Right: capability detail stack */}
            <div className="lg:col-span-5">
              <div className="divide-y divide-hair border-y border-hair">
                {cameraFeatures.map((f, i) => (
                  <CapabilityRow
                    key={f.id}
                    feature={f}
                    active={active === i}
                    onEnter={() => setActive(i)}
                  />
                ))}
              </div>

              <p className="mt-8 flex items-start gap-2.5 font-mono text-[0.625rem] leading-relaxed tracking-[0.04em] text-ash">
                <span
                  className="mt-[0.3rem] inline-block h-1 w-1 shrink-0 rounded-full bg-ash"
                  aria-hidden="true"
                />
                <span>
                  Capability categories shown. Photographic specifications are
                  pending manufacturer confirmation and are not claimed here.
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Closing technical strip: what the geometry actually contains */}
      <div className="mx-auto mt-24 w-full max-w-[1600px] px-5 pb-28 sm:px-8 sm:pb-36 lg:px-12">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 border-t border-hair pt-8 sm:grid-cols-4 sm:gap-x-10">
          {[
            { k: "Axes", v: "Three", note: "yaw · roll · tilt" },
            { k: "Suspension", v: "Four", note: "rubber dampers" },
            { k: "Lens", v: "Coated", note: "multi-element barrel" },
            { k: "Mount", v: "Machined", note: "aluminium rail" },
          ].map((item) => (
            <div key={item.k}>
              <p className="font-mono text-[0.5625rem] uppercase tracking-[0.18em] text-ash">
                {item.k}
              </p>
              <p className="mt-2 text-[1.125rem] font-normal tracking-[-0.01em] text-bone">
                {item.v}
              </p>
              <p className="mt-1 font-mono text-[0.625rem] tracking-[0.04em] text-slate">
                {item.note}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CapabilityRow({
  feature,
  active,
  onEnter,
}: {
  feature: (typeof cameraFeatures)[number];
  active: boolean;
  onEnter: () => void;
}) {
  return (
    <div
      onMouseEnter={onEnter}
      className="group relative py-6 transition-colors duration-500"
    >
      <div className="flex items-start gap-5">
        <span
          className={`mt-1 shrink-0 font-mono text-[0.5625rem] tabular-nums tracking-[0.1em] transition-colors duration-400 lg:hidden ${
            active ? "text-ice" : "text-ash"
          }`}
        >
          {feature.index}
        </span>
        <div className="min-w-0">
          <div className="flex items-baseline justify-between gap-4">
            <h3
              className={`text-[1rem] font-normal tracking-[-0.01em] transition-colors duration-400 ${
                active ? "text-bone" : "text-silver"
              }`}
            >
              {feature.title}
            </h3>
            <span className="shrink-0 font-mono text-[0.625rem] tabular-nums text-ash">
              {feature.spec ?? (
                <span
                  className="spec-pending"
                  title="Pending manufacturer confirmation"
                >
                  tbc
                </span>
              )}
            </span>
          </div>
          <p
            className={`mt-2 max-w-[46ch] text-[0.8125rem] leading-relaxed transition-colors duration-500 ${
              active ? "text-slate" : "text-ash"
            }`}
          >
            {feature.copy}
          </p>
        </div>
      </div>

      {/* Left accent that appears on the active row */}
      <span
        className={`absolute -left-3 top-0 h-full w-px origin-top bg-ice/50 transition-transform duration-500 sm:-left-4 ${
          active ? "scale-y-100" : "scale-y-0"
        }`}
        aria-hidden="true"
      />
    </div>
  );
}
