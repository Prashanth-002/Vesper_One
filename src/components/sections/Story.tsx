"use client";

import { useRef } from "react";
import { useStoryBeats } from "@/components/scroll/ScrollEngine";
import { Eyebrow } from "@/components/ui/primitives";

/**
 * Section 2 - scroll storytelling.
 *
 * A tall outer section with a sticky inner stage. The canvas is fixed behind
 * everything, so as this section scrolls the drone turns and the camera arcs
 * through three poses; the DOM work is three captions cross-fading.
 *
 * LAYOUT CONTRACT
 * ---------------
 * The drone is composed into the right 60% of the frame by the shot list
 * (POSES[2..4] carry a positive `bias`). Everything in this section therefore
 * lives in the left column or along the bottom-left: header at the top,
 * captions at the bottom. Nothing is placed right of centre, because that is
 * where the aircraft is - copy over the airframe was the first version's
 * biggest readability failure.
 */

const BEATS = [
  {
    index: "01",
    label: "Airframe",
    title: "Built around the lens.",
    copy: "The camera is not an accessory bolted to a shell. The airframe is laid out around it, so the optical axis runs straight through the centre of mass.",
  },
  {
    index: "02",
    label: "Structure",
    title: "Carbon where it counts.",
    copy: "Load travels from each propeller, through a machined knuckle, along a carbon-twill spar and into the central bulkheads. Nothing decorative carries force.",
  },
  {
    index: "03",
    label: "Geometry",
    title: "Symmetry you can trust.",
    copy: "Four arms, four motors, four matched propellers. A balanced platform is a stable platform, and a stable platform is a sharp image.",
  },
];

export function Story() {
  const sectionRef = useRef<HTMLElement>(null);
  const beatRefs = useRef<(HTMLDivElement | null)[]>([]);

  useStoryBeats(sectionRef, beatRefs);

  return (
    <section
      ref={sectionRef}
      data-scene-section="story"
      id="explore"
      className="relative z-10 h-[190vh] sm:h-[215vh]"
      aria-labelledby="story-title"
    >
      <div className="sticky top-0 flex h-[100svh] flex-col justify-between py-24 sm:py-28">
        <div className="mx-auto w-full max-w-[1600px] px-5 sm:px-8 lg:px-12">
          <div className="max-w-[30ch]">
            <Eyebrow index="02">The platform</Eyebrow>
            <h2
              id="story-title"
              className="mt-5 text-[clamp(1.375rem,2.1vw,1.75rem)] font-normal leading-[1.2] tracking-[-0.025em] text-bone"
            >
              One airframe, examined in three passes.
            </h2>
          </div>
        </div>

        {/* Caption stage: bottom-left, clear of the aircraft. */}
        <div className="mx-auto w-full max-w-[1600px] px-5 sm:px-8 lg:px-12">
          <div className="relative min-h-[13.5rem] w-full max-w-[27rem] sm:min-h-[12rem]">
            {BEATS.map((beat, i) => (
              <div
                key={beat.index}
                ref={(el) => {
                  beatRefs.current[i] = el;
                }}
                className="absolute inset-0 flex flex-col justify-end"
                style={{ opacity: i === 0 ? 1 : 0 }}
              >
                <div className="mb-3.5 flex items-center gap-3">
                  <span className="font-mono text-[0.625rem] tabular-nums tracking-[0.14em] text-ice/70">
                    {beat.index}
                  </span>
                  <span className="h-px w-6 bg-white/20" aria-hidden="true" />
                  <span className="font-mono text-[0.625rem] uppercase tracking-[0.18em] text-ash">
                    {beat.label}
                  </span>
                </div>
                <h3 className="text-[clamp(1.6rem,2.9vw,2.4rem)] font-normal leading-[1.08] tracking-[-0.03em] text-bone">
                  {beat.title}
                </h3>
                <p className="lede mt-3.5 max-w-[36ch]">{beat.copy}</p>
              </div>
            ))}
          </div>

          {/* Beat progress rail: fills as the three passes advance. */}
          <div className="mt-8 flex gap-1.5" aria-hidden="true">
            {BEATS.map((b, i) => (
              <span key={b.index} className="h-px w-9 bg-white/12">
                <span
                  className="block h-px origin-left bg-ice/60"
                  data-beat-rail={i}
                  style={{ transform: "scaleX(0)" }}
                />
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
