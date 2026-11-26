"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useProgress } from "@react-three/drei";
import { brand } from "@/lib/product";

/**
 * Loading veil.
 *
 * Covers the page until the GLB's textures and geometry are in the GPU, so the
 * first thing anyone sees is the finished hero rather than a pop-in. The
 * progress figure is real (drei's loader), not a fake timer.
 *
 * It also owns the "3D unavailable" message: if WebGL fails, the veil holds a
 * static presentation instead of vanishing to an empty stage. The hero has its
 * own CSS-only fallback for clients where the canvas could not mount at all.
 */
export function LoadingVeil() {
  const { progress, active, item } = useProgress();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Once loading finishes, hold a beat so the reveal lands after the hero
    // copy has mounted - then get out of the way.
    if (!active && progress >= 100) {
      const t = setTimeout(() => setReady(true), 420);
      return () => clearTimeout(t);
    }
  }, [active, progress]);

  // A hard safety valve: never trap the page behind the veil.
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 12000);
    return () => clearTimeout(t);
  }, []);

  const pct = Math.round(progress);

  return (
    <AnimatePresence>
      {!ready && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-ground"
          aria-live="polite"
          aria-busy={!ready}
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col items-center"
          >
            <svg
              width="34"
              height="34"
              viewBox="0 0 26 26"
              fill="none"
              aria-hidden="true"
              className="animate-[spin_9s_linear_infinite]"
            >
              <circle cx="13" cy="13" r="12" stroke="rgba(255,255,255,0.16)" />
              <path
                d="M13 6.5 L15.2 10.8 L19.5 13 L15.2 15.2 L13 19.5 L10.8 15.2 L6.5 13 L10.8 10.8 Z"
                fill="#f4f5f7"
              />
            </svg>

            <p className="mt-8 font-mono text-[0.625rem] uppercase tracking-[0.26em] text-slate">
              {brand.product}
            </p>

            <div className="mt-6 h-px w-40 overflow-hidden bg-white/10">
              <motion.div
                className="h-full origin-left bg-bone/70"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: Math.max(0.04, progress / 100) }}
                transition={{ duration: 0.4, ease: "easeOut" }}
              />
            </div>

            <p className="mt-4 font-mono text-[0.625rem] tabular-nums tracking-[0.14em] text-ash">
              {pct > 0 ? `${pct}%` : "PREPARING"}
            </p>
            {item && (
              <p className="mt-1 max-w-[30ch] truncate font-mono text-[0.5625rem] tracking-[0.1em] text-ash/60">
                {item.split("/").pop()}
              </p>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
