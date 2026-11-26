"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { Arrow } from "@/components/ui/primitives";
import { brand, headlineSpecs } from "@/lib/product";

/**
 * Hero.
 *
 * Layout logic: the drone is rendered by the fixed canvas behind this section
 * and is biased to the right by the hero pose. So the copy occupies the left
 * 45% on desktop and the airframe gets the rest of the frame. On mobile the
 * bias collapses and the copy sits at the bottom, above the drone.
 *
 * The headline is set in three masked lines that rise in sequence - the one
 * piece of choreographed type on the page.
 */
export function Hero() {
  return (
    <section
      data-scene-section="hero"
      className="relative flex min-h-[100svh] flex-col justify-end overflow-hidden pb-14 pt-28 sm:justify-center sm:pb-0 sm:pt-0"
      aria-labelledby="hero-title"
    >
      <div className="mx-auto w-full max-w-[1600px] px-5 sm:px-8 lg:px-12">
        <div className="sm:max-w-[52%] lg:max-w-[46%]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.2, delay: 0.5 }}
            className="mb-7 flex items-center gap-3"
          >
            <span className="h-px w-8 bg-ice/50" aria-hidden="true" />
            <span className="font-mono text-[0.625rem] uppercase tracking-[0.22em] text-ice/80">
              {brand.product}
            </span>
          </motion.div>

          <h1
            id="hero-title"
            className="display text-[clamp(2.85rem,7.4vw,6.6rem)] text-bone"
          >
            {["Beyond the", "limits", "of flight."].map((line, i) => (
              <span key={line} className="mask-line">
                <motion.span
                  className="block"
                  initial={{ y: "112%" }}
                  animate={{ y: "0%" }}
                  transition={{
                    duration: 1.35,
                    delay: 0.62 + i * 0.1,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                >
                  {i === 2 ? (
                    <span className="text-silver">{line}</span>
                  ) : (
                    line
                  )}
                </motion.span>
              </span>
            ))}
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.2, delay: 1.05, ease: [0.16, 1, 0.3, 1] }}
            className="lede mt-5 max-w-[36ch]"
          >
            Precision engineering. Intelligent flight. Extraordinary vision.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.2, delay: 1.2, ease: [0.16, 1, 0.3, 1] }}
            className="mt-6 flex flex-wrap items-center gap-3"
          >
            <Link
              href="#explore"
              className="group inline-flex items-center justify-center gap-2.5 rounded-full bg-bone px-7 py-3.5 text-[0.8125rem] font-medium text-ground transition-colors duration-500 hover:bg-white"
            >
              Explore the drone
              <Arrow />
            </Link>
            <Link
              href="#contact"
              className="group inline-flex items-center justify-center gap-2.5 rounded-full border border-hair-strong px-7 py-3.5 text-[0.8125rem] font-medium text-bone transition-all duration-500 hover:border-white/35 hover:bg-white/[0.05]"
            >
              Enquire now
            </Link>
          </motion.div>
        </div>
      </div>

      {/* Spec strip pinned to the bottom rail. Values are visible placeholders
          until the datasheet is supplied - see lib/product.ts. */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.4, delay: 1.5 }}
        className="mx-auto mt-14 w-full max-w-[1600px] px-5 sm:absolute sm:inset-x-0 sm:bottom-0 sm:mt-0 sm:px-8 sm:pb-9 lg:px-12"
      >
        <div className="border-t border-hair pt-5">
          <dl className="grid grid-cols-2 gap-y-4 sm:grid-cols-4 sm:gap-x-10">
            {headlineSpecs.map((spec) => (
              <div key={spec.id} className="flex flex-col gap-1.5">
                <dt className="font-mono text-[0.5625rem] uppercase tracking-[0.18em] text-ash">
                  {spec.label}
                </dt>
                <dd className="text-[0.875rem] tabular-nums text-silver">
                  {spec.value ?? (
                    <span className="spec-pending" title="Pending manufacturer confirmation">
                      to be confirmed
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </motion.div>

      {/* Scroll cue */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1, delay: 2 }}
        className="pointer-events-none absolute bottom-9 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 lg:flex"
        aria-hidden="true"
      >
        <span className="font-mono text-[0.5625rem] uppercase tracking-[0.24em] text-ash">
          Scroll
        </span>
        <span className="h-9 w-px overflow-hidden bg-white/10">
          <motion.span
            className="block h-full w-full bg-silver/60"
            animate={{ y: ["-100%", "100%"] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          />
        </span>
      </motion.div>
    </section>
  );
}
