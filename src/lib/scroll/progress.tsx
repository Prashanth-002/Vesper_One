"use client";

import type { ReactNode } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

/**
 * Scroll progress, read by the 3D scene without React re-rendering.
 *
 * The canvas must not re-render on scroll - that would re-run the whole R3F
 * reconciler at 60fps. Instead every section registers itself with a
 * ScrollTrigger and writes a normalised local progress into this mutable
 * store; the render loop reads it inside useFrame.
 */

export type SectionProgress = {
  /** Which section is currently dominant on screen. */
  active: string;
  /** Local progress (0..1) inside the dominant section. */
  local: number;
  /** Global page progress, 0..1. */
  page: number;
  /** True while the exploded section is pinned and interactive. */
  exploded: boolean;
  /** Cached scroll velocity, signed, in px/frame - used to damp the model. */
  velocity: number;
};

type Store = {
  current: SectionProgress;
  listeners: Set<(s: SectionProgress) => void>;
};

const initial: SectionProgress = {
  active: "hero",
  local: 0,
  page: 0,
  exploded: false,
  velocity: 0,
};

const ScrollProgressContext = createContext<Store | null>(null);

export function ScrollProgressProvider({ children }: { children: ReactNode }) {
  const store = useMemo<Store>(
    () => ({ current: { ...initial }, listeners: new Set() }),
    []
  );

  return (
    <ScrollProgressContext.Provider value={store}>
      {children}
    </ScrollProgressContext.Provider>
  );
}

/** Mutable store for the render loop (no re-renders). */
export function useScrollStore() {
  const store = useContext(ScrollProgressContext);
  if (!store) throw new Error("useScrollStore must be used inside provider");
  return store;
}

/**
 * Subscribe a section. Returns a setter that writes progress into the store
 * and only notifies DOM listeners (used by the HUD), never React components.
 */
export function useSectionReporter(id: string) {
  const store = useScrollStore();
  return useCallback(
    (local: number, extra?: Partial<SectionProgress>) => {
      const next: SectionProgress = {
        ...store.current,
        active: id,
        local,
        ...extra,
      };
      store.current = next;
      store.listeners.forEach((fn) => fn(next));
    },
    [id, store]
  );
}

/**
 * React-facing read of the active section, for UI that genuinely needs to
 * re-render (nav state, section captions). Throttled to changes only.
 */
export function useActiveSection() {
  const store = useScrollStore();
  const [active, setActive] = useState(store.current.active);
  const [exploded, setExploded] = useState(store.current.exploded);

  useEffect(() => {
    const fn = (s: SectionProgress) => {
      setActive((prev) => (prev === s.active ? prev : s.active));
      setExploded((prev) => (prev === s.exploded ? prev : s.exploded));
    };
    store.listeners.add(fn);
    return () => {
      store.listeners.delete(fn);
    };
  }, [store]);

  return { active, exploded };
}

/* ---------------------------------------------------------------------------
   Reduced motion / capability detection
   ------------------------------------------------------------------------- */

export type DeviceTier = "high" | "low";

export function useDeviceTier(): DeviceTier {
  const [tier, setTier] = useState<DeviceTier>("high");
  const settled = useRef(false);

  useEffect(() => {
    if (settled.current) return;
    settled.current = true;

    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const narrow = window.innerWidth < 820;
    const cores = navigator.hardwareConcurrency ?? 4;
    const mem = (navigator as Navigator & { deviceMemory?: number })
      .deviceMemory;

    // A phone is "low" by default; a desktop with few cores or little RAM is
    // also downgraded. This only changes pixel ratio and particle counts, it
    // never removes a section.
    const low =
      (coarse && narrow) || cores <= 4 || (typeof mem === "number" && mem <= 4);
    setTier(low ? "low" : "high");
  }, []);

  return tier;
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const fn = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);
  return reduced;
}
