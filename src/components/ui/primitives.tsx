"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";

/* ---------------------------------------------------------------------------
   Buttons
   ------------------------------------------------------------------------- */

type ButtonProps = {
  children: React.ReactNode;
  href?: string;
  onClick?: () => void;
  variant?: "solid" | "ghost" | "line";
  className?: string;
  type?: "button" | "submit";
  disabled?: boolean;
};

/**
 * Primary action. The solid variant is a near-white plate that inverts on
 * hover, which reads as a physical key rather than a glowing pill. No glows,
 * no gradient fills - the premium cue is the restraint and the easing.
 */
export function Button({
  children,
  href,
  onClick,
  variant = "solid",
  className = "",
  type = "button",
  disabled,
}: ButtonProps) {
  const base =
    "group relative inline-flex items-center justify-center gap-2.5 overflow-hidden rounded-full text-[0.8125rem] font-medium tracking-[0.01em] transition-colors duration-500 disabled:opacity-40 disabled:pointer-events-none";

  const styles = {
    solid:
      "bg-bone text-ground px-7 py-3.5 hover:bg-white",
    ghost:
      "border border-hair-strong text-bone px-7 py-3.5 hover:border-white/35 hover:bg-white/[0.04]",
    line: "text-silver px-1 py-1 hover:text-bone",
  }[variant];

  const inner = (
    <>
      <span className="relative z-10 flex items-center gap-2.5">
        {children}
      </span>
      {variant === "line" && (
        <span className="absolute bottom-0 left-0 h-px w-full origin-left scale-x-100 bg-white/20 transition-transform duration-500 group-hover:scale-x-0" />
      )}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={`${base} ${styles} ${className}`}>
        {inner}
      </Link>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${base} ${styles} ${className}`}
    >
      {inner}
    </button>
  );
}

/** Arrow that slides on hover - the one recurring micro-interaction. */
export function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={`h-3.5 w-3.5 transition-transform duration-500 ease-out group-hover:translate-x-1 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M2 8h11M9 4l4 4-4 4"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ---------------------------------------------------------------------------
   Reveal
   ------------------------------------------------------------------------- */

/**
 * Fade + rise on entry. Uses IntersectionObserver rather than scroll
 * listeners so it costs nothing while off screen, and `once` so content never
 * re-animates when the user scrolls back.
 */
export function Reveal({
  children,
  delay = 0,
  y = 18,
  className = "",
  as = "div",
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  as?: "div" | "section" | "li" | "span";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: "-8% 0px -12% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const Tag = motion[as];

  return (
    <Tag
      ref={ref as never}
      className={className}
      initial={reduced ? false : { opacity: 0, y }}
      animate={shown ? { opacity: 1, y: 0 } : undefined}
      transition={{
        duration: 1.05,
        delay,
        ease: [0.16, 1, 0.3, 1],
      }}
    >
      {children}
    </Tag>
  );
}

/**
 * Masked line reveal for headlines: each line rises from behind a clip.
 * Splitting by explicit lines (not words) keeps the type's rag intact.
 */
export function RevealLines({
  lines,
  className = "",
  lineClassName = "",
  delay = 0,
  as: Tag = "h2",
}: {
  lines: string[];
  className?: string;
  lineClassName?: string;
  delay?: number;
  as?: "h1" | "h2" | "h3" | "p";
}) {
  const reduced = useReducedMotion();
  return (
    <Tag className={className}>
      {lines.map((line, i) => (
        <span key={i} className="mask-line">
          <motion.span
            className={`block ${lineClassName}`}
            initial={reduced ? false : { y: "110%" }}
            whileInView={{ y: "0%" }}
            viewport={{ once: true, margin: "-10% 0px -10% 0px" }}
            transition={{
              duration: 1.15,
              delay: delay + i * 0.075,
              ease: [0.16, 1, 0.3, 1],
            }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </Tag>
  );
}

/* ---------------------------------------------------------------------------
   Eyebrow with index
   ------------------------------------------------------------------------- */

export function Eyebrow({
  index,
  children,
  className = "",
}: {
  index?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <span className="h-px w-7 bg-white/25" aria-hidden="true" />
      {index && (
        <span className="font-mono text-[0.6875rem] tabular-nums tracking-[0.14em] text-ash">
          {index}
        </span>
      )}
      <span className="eyebrow">{children}</span>
    </div>
  );
}
