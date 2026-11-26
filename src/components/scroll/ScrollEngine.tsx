"use client";

import { useEffect, useRef } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useScrollStore } from "@/lib/scroll/progress";
import { clearExplodeOverride } from "@/lib/scene/controls";

gsap.registerPlugin(ScrollTrigger);

/**
 * Scroll engine.
 *
 * Responsibilities, in order of importance:
 *
 * 1. Smooth the scroll (Lenis) and share one rAF loop with GSAP, so the page
 *    never has two independent animation loops fighting each other.
 * 2. Publish per-section progress into a mutable store that the render loop
 *    reads. No React state, no re-renders on scroll.
 * 3. Hand off cleanly between sections.
 *
 * THE HANDOFF MATH
 * ----------------
 * A section becomes "active" when it covers the viewport's vertical centre.
 * For the 3D movement to be continuous, the outgoing section must reach
 * progress 1.0 at the exact scroll position where the incoming section takes
 * over - otherwise the camera jumps.
 *
 * The handoff happens when the next section's top reaches the centre line:
 *
 *     scrollY = sectionTop + sectionHeight - viewportHeight / 2
 *
 * So progress is normalised by that same distance:
 *
 *     p = (scrollY - sectionTop) / (sectionHeight - viewportHeight / 2)
 *
 * Because consecutive sections share a boundary pose in `WINDOWS`, the
 * outgoing p=1 and the incoming p=0 resolve to the same camera pose. That is
 * what makes the whole page feel like one continuous take.
 *
 * The final section is special-cased: the document cannot scroll past its own
 * end, so it is normalised by (height - viewportHeight) to still reach 1.
 */
export function ScrollEngine() {
  const store = useScrollStore();

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const lenis = new Lenis({
      lerp: reduced ? 1 : 0.09,
      smoothWheel: !reduced,
      touchMultiplier: 1.5,
      wheelMultiplier: 1,
      syncTouch: false,
    });

    // Documented Lenis/ScrollTrigger integration: Lenis scrolls the real
    // window, so ScrollTrigger needs no scrollerProxy - it just needs to be
    // told when the position changed, and Lenis needs to be driven by GSAP's
    // single ticker.
    lenis.on("scroll", (e: { velocity: number; progress: number }) => {
      store.current.velocity = e.velocity;
      store.current.page = e.progress;
      ScrollTrigger.update();
    });

    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    /* ---- per-frame section reader -------------------------------------- */

    type Entry = { el: HTMLElement; id: string; last: boolean };
    let entries: Entry[] = [];

    const collect = () => {
      entries = Array.from(
        document.querySelectorAll<HTMLElement>("[data-scene-section]")
      ).map((el) => ({
        el,
        id: el.dataset.sceneSection!,
        last: el.hasAttribute("data-scene-last"),
      }));
    };
    collect();

    let raf = 0;
    const measure = () => {
      const vh = window.innerHeight;
      const centre = vh / 2;
      const scrollY = window.scrollY;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - vh
      );

      for (const { el, id, last } of entries) {
        const rect = el.getBoundingClientRect();
        const covers = rect.top <= centre && rect.bottom >= centre;
        if (!covers) continue;

        const height = rect.height;

        /**
         * A section owns the stretch of scroll during which it covers the
         * viewport's centre line: from the moment its top reaches the centre
         * (scrollY = top - vh/2) to the moment its bottom leaves it
         * (scrollY = top + height - vh/2). That span is exactly `height` long,
         * which is why `height` is the denominator - every section then runs a
         * full 0..1 across its own active range and hands off at 1.
         *
         * Two clamps are needed:
         *
         *  - The first section cannot start before the document does, so its
         *    window is clipped at 0. Without this, the hero - which is one
         *    viewport tall and therefore owns only scrollY 0..vh/2 - began life
         *    already halfway through its own window and never showed its opening
         *    pose.
         *  - The last section cannot scroll past the end of the document, so its
         *    window ends at maxScroll or it would never reach 1 - the finale
         *    would stay frozen part-way through.
         *
         * The previous version used `(centre - rect.top) / (height - vh/2)`,
         * which added half a viewport to every section: the hero clamped to 1
         * immediately and the story section reached 1 early and then sat still
         * for its last 50vh. That is exactly why the hero never moved and why
         * the handoff into the story section looked like nothing happened.
         */
        const top = rect.top + scrollY;
        const start = Math.max(0, top - centre);
        const end = last
          ? Math.min(top + height - centre, maxScroll)
          : top + height - centre;
        const denom = Math.max(1, end - start);

        const p = Math.min(1, Math.max(0, (scrollY - start) / denom));

        store.current.active = id;
        store.current.local = p;
        store.current.exploded = id === "explode" && p > 0.34;
        break;
      }

      raf = requestAnimationFrame(measure);
    };
    raf = requestAnimationFrame(measure);

    // Anchor navigation through Lenis so in-page links glide rather than jump.
    const onAnchorClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement).closest<HTMLAnchorElement>(
        'a[href^="#"]'
      );
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href === "#") return;
      const target = document.querySelector(href);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target as HTMLElement, {
        offset: 0,
        duration: reduced ? 0 : 1.4,
      });
      history.replaceState(null, "", href);
    };
    document.addEventListener("click", onAnchorClick);

    const onResize = () => {
      collect();
      ScrollTrigger.refresh();
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("click", onAnchorClick);
      window.removeEventListener("resize", onResize);
      gsap.ticker.remove(tick);
      lenis.destroy();
      clearExplodeOverride();
    };
  }, [store]);

  return null;
}

/**
 * Story-section caption beats.
 *
 * This is the one place ScrollTrigger is used for DOM choreography rather than
 * the scene: three short captions cross-fade as the story section scrolls,
 * pinned to the sticky stage. Kept declarative and self-cleaning.
 */
export function useStoryBeats(
  sectionRef: React.RefObject<HTMLElement | null>,
  beatRefs: React.RefObject<(HTMLElement | null)[]>
) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    const section = sectionRef.current;
    const beats = beatRefs.current;
    if (!section || !beats || beats.length === 0) return;
    done.current = true;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      beats.forEach((b) => b && (b.style.opacity = "1"));
      return;
    }

    const ctx = gsap.context(() => {
      beats.forEach((beat, i) => {
        if (!beat) return;
        gsap.set(beat, { opacity: i === 0 ? 1 : 0, y: i === 0 ? 0 : 14 });
      });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.6,
        },
      });

      const span = 1 / beats.length;
      beats.forEach((beat, i) => {
        if (!beat || i === 0) return;
        tl.to(
          beats[i - 1],
          { opacity: 0, y: -12, duration: 0.3, ease: "power2.inOut" },
          (i - 0.32) * span
        ).to(
          beat,
          { opacity: 1, y: 0, duration: 0.36, ease: "power2.out" },
          (i - 0.28) * span
        );
      });
    }, section);

    return () => ctx.revert();
  }, [sectionRef, beatRefs]);
}
