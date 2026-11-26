"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import { navLinks, brand } from "@/lib/product";
import { useActiveSection } from "@/lib/scroll/progress";

/**
 * Header.
 *
 * Starts fully transparent over the hero so the drone has the full frame, then
 * condenses to a hairline bar once the user leaves the hero. Active link state
 * comes from the scroll store, so it reflects which section is actually in
 * view rather than which was last clicked.
 */
export function SiteHeader() {
  const { active } = useActiveSection();
  const [condensed, setCondensed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setCondensed(window.scrollY > 80);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Lock the page while the mobile sheet is open.
  useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [menuOpen]);

  const activeHref = {
    hero: "#top",
    story: "#explore",
    explode: "#explore",
    camera: "#technology",
    features: "#technology",
    cta: "#contact",
  }[active];

  return (
    <>
      <motion.header
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 1.1, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="fixed inset-x-0 top-0 z-50"
      >
        <div
          className={`transition-all duration-700 ease-out ${
            condensed
              ? "border-b border-hair bg-ground/72 backdrop-blur-xl"
              : "border-b border-transparent bg-transparent"
          }`}
        >
          <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-5 sm:h-[4.5rem] sm:px-8 lg:px-12">
            <Link
              href="#top"
              aria-label={`${brand.name} home`}
              className="group flex items-center gap-3"
            >
              <BrandMark />
              <span className="hidden flex-col leading-none sm:flex">
                <span className="text-[0.8125rem] font-medium tracking-[0.22em] text-bone">
                  {brand.name}
                </span>
                <span className="mt-1 font-mono text-[0.5625rem] tracking-[0.16em] text-ash">
                  AERIAL SYSTEMS
                </span>
              </span>
            </Link>

            <nav
              aria-label="Primary"
              className="hidden items-center gap-9 md:flex"
            >
              {navLinks.map((link) => {
                const isActive = activeHref === link.href;
                return (
                  <Link
                    key={link.label}
                    href={link.href}
                    className="group relative py-2 text-[0.8125rem] tracking-[0.01em] transition-colors duration-300"
                  >
                    <span
                      className={
                        isActive
                          ? "text-bone"
                          : "text-slate group-hover:text-bone"
                      }
                    >
                      {link.label}
                    </span>
                    <span
                      className={`absolute -bottom-px left-0 h-px bg-ice/70 transition-all duration-500 ${
                        isActive ? "w-full" : "w-0 group-hover:w-full"
                      }`}
                    />
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-3">
              <Link
                href="#contact"
                className="hidden rounded-full border border-hair-strong px-5 py-2 text-[0.75rem] font-medium tracking-[0.02em] text-bone transition-colors duration-500 hover:border-white/35 hover:bg-white/[0.05] sm:inline-flex"
              >
                Enquire
              </Link>

              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                aria-expanded={menuOpen}
                className="flex h-10 w-10 flex-col items-center justify-center gap-[5px] md:hidden"
              >
                <span
                  className={`h-px w-5 bg-bone transition-transform duration-400 ${
                    menuOpen ? "translate-y-[3px] rotate-45" : ""
                  }`}
                />
                <span
                  className={`h-px w-5 bg-bone transition-transform duration-400 ${
                    menuOpen ? "-translate-y-[3px] -rotate-45" : ""
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      </motion.header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="fixed inset-0 z-40 bg-ground/95 backdrop-blur-2xl md:hidden"
          >
            <div className="flex h-full flex-col justify-between px-6 pb-10 pt-24">
              <nav aria-label="Mobile" className="flex flex-col">
                {navLinks.map((link, i) => (
                  <motion.div
                    key={link.label}
                    initial={{ opacity: 0, y: 22 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      delay: 0.08 + i * 0.06,
                      duration: 0.7,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="border-b border-hair"
                  >
                    <Link
                      href={link.href}
                      onClick={() => setMenuOpen(false)}
                      className="flex items-baseline justify-between py-5"
                    >
                      <span className="text-3xl font-normal tracking-[-0.02em] text-bone">
                        {link.label}
                      </span>
                      <span className="font-mono text-[0.625rem] text-ash">
                        0{i + 1}
                      </span>
                    </Link>
                  </motion.div>
                ))}
              </nav>
              <p className="font-mono text-[0.625rem] uppercase tracking-[0.2em] text-ash">
                {brand.product} · {brand.tagline}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/**
 * Brand mark: a four-point rotor cross inside a ring, drawn as geometry.
 * Deliberately abstract - it reads as an airframe seen from above.
 */
function BrandMark() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 26 26"
      fill="none"
      aria-hidden="true"
      className="transition-transform duration-700 ease-out group-hover:rotate-90"
    >
      <circle cx="13" cy="13" r="12" stroke="rgba(255,255,255,0.22)" />
      <path
        d="M13 6.5 L15.2 10.8 L19.5 13 L15.2 15.2 L13 19.5 L10.8 15.2 L6.5 13 L10.8 10.8 Z"
        fill="currentColor"
        className="text-bone"
      />
      <circle cx="13" cy="13" r="1.7" fill="#060708" />
    </svg>
  );
}
