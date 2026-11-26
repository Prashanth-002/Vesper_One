"use client";

import { useRef, useState } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { Eyebrow, Reveal } from "@/components/ui/primitives";
import { features } from "@/lib/product";

/**
 * Section 5 - key features.
 *
 * Editorial rather than a card grid. The layout is a single tall column of
 * numbered entries with an oversized index numeral, a hairline that extends on
 * hover, and a running description. Two entries are pulled out as "plates"
 * with a technical diagram drawn in SVG, which breaks the rhythm without
 * adding sections.
 *
 * No photography is used because there is none: inventing lifestyle imagery
 * would be dishonest for a product page. The visual interest comes from
 * typography, the SVG schematics (drawn from the model's real topology) and
 * generous space.
 */
export function Features() {
  const sectionRef = useRef<HTMLElement>(null);
  const [open, setOpen] = useState<string | null>(features[0].id);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });
  const drift = useTransform(scrollYProgress, [0, 1], [0, -40]);

  return (
    <section
      ref={sectionRef}
      data-scene-section="features"
      id="features"
      className="relative z-10"
      aria-labelledby="features-title"
    >
      <div className="mx-auto w-full max-w-[1600px] px-5 pt-28 sm:px-8 sm:pt-36 lg:px-12">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <Eyebrow index="05">Engineering</Eyebrow>
            <h2
              id="features-title"
              className="mt-6 max-w-[15ch] text-[clamp(2rem,4.4vw,3.7rem)] font-normal leading-[1.03] tracking-[-0.035em] text-bone"
            >
              What the airframe
              <span className="text-silver"> actually does.</span>
            </h2>
          </div>
          <div className="lg:col-span-4 lg:col-start-9 lg:pt-5">
            <p className="text-[0.875rem] leading-relaxed text-slate">
              Six systems, each traceable to a physical assembly in the model.
              Nothing listed here is a capability the airframe does not
              demonstrate.
            </p>
          </div>
        </div>
      </div>

      {/* Feature ledger */}
      <div className="mx-auto mt-16 w-full max-w-[1600px] px-5 sm:mt-20 sm:px-8 lg:px-12">
        <div className="border-t border-hair">
          {features.map((f, i) => (
            <FeatureRow
              key={f.id}
              feature={f}
              index={i}
              isOpen={open === f.id}
              onOpen={() => setOpen(open === f.id ? null : f.id)}
            />
          ))}
        </div>
      </div>

      {/* Schematic plates: the two systems worth drawing */}
      <motion.div
        style={{ y: drift }}
        className="mx-auto mt-20 w-full max-w-[1600px] px-5 sm:mt-28 sm:px-8 lg:px-12"
      >
        <div className="grid gap-6 sm:grid-cols-2 lg:gap-8">
          <SchematicPlate
            label="Propulsion layout"
            caption="Four matched motor positions, measured from the model."
            diagram={<PropulsionDiagram />}
          />
          <SchematicPlate
            label="Sensor coverage"
            caption="Forward, downward and rearward vision arrays."
            diagram={<SensorDiagram />}
          />
        </div>
      </motion.div>
    </section>
  );
}

function FeatureRow({
  feature,
  index,
  isOpen,
  onOpen,
}: {
  feature: (typeof features)[number];
  index: number;
  isOpen: boolean;
  onOpen: () => void;
}) {
  return (
    <Reveal delay={index * 0.03}>
      <div className="group border-b border-hair">
        <button
          type="button"
          onClick={onOpen}
          aria-expanded={isOpen}
          className="flex w-full items-start gap-5 py-6 text-left sm:items-center sm:gap-8 sm:py-7"
        >
          <span className="w-7 shrink-0 pt-1 font-mono text-[0.625rem] tabular-nums tracking-[0.1em] text-ash transition-colors duration-400 group-hover:text-ice/70 sm:pt-0">
            {feature.index}
          </span>

          <span
            className={`flex-1 text-[clamp(1.15rem,2.4vw,1.85rem)] font-normal leading-[1.2] tracking-[-0.025em] transition-colors duration-500 ${
              isOpen ? "text-bone" : "text-silver group-hover:text-bone"
            }`}
          >
            {feature.title}
          </span>

          <span
            className={`mt-1.5 flex h-5 w-5 shrink-0 items-center justify-center transition-transform duration-500 sm:mt-0 ${
              isOpen ? "rotate-45" : "rotate-0"
            }`}
            aria-hidden="true"
          >
            <span className="absolute h-px w-3.5 bg-ash" />
            <span className="absolute h-3.5 w-px bg-ash" />
          </span>
        </button>

        <div
          className={`grid transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isOpen
              ? "grid-rows-[1fr] opacity-100"
              : "grid-rows-[0fr] opacity-0"
          }`}
        >
          <div className="overflow-hidden">
            <div className="flex gap-5 pb-7 pl-12 sm:gap-8 sm:pl-[4.75rem]">
              <p className="max-w-[58ch] text-[0.875rem] leading-relaxed text-slate">
                {feature.copy}
              </p>
            </div>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

function SchematicPlate({
  label,
  caption,
  diagram,
}: {
  label: string;
  caption: string;
  diagram: React.ReactNode;
}) {
  return (
    <figure className="group relative overflow-hidden rounded-lg border border-hair bg-ground-2/40 p-6 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <figcaption>
          <p className="font-mono text-[0.5625rem] uppercase tracking-[0.2em] text-ash">
            {label}
          </p>
          <p className="mt-2 max-w-[30ch] text-[0.75rem] leading-relaxed text-slate">
            {caption}
          </p>
        </figcaption>
        <span className="font-mono text-[0.5625rem] tracking-[0.1em] text-ash/60">
          FIG.
        </span>
      </div>
      <div className="mt-6 flex items-center justify-center">{diagram}</div>
    </figure>
  );
}

/**
 * Propulsion diagram. Positions are taken from the measured model: motors at
 * (±0.118, ±0.118) with props above, so the X is drawn to scale.
 */
function PropulsionDiagram() {
  const c = 118;
  const s = 150;
  const rotors = [
    { x: c - s, y: c - s, r: 34, cw: true },
    { x: c + s, y: c - s, r: 34, cw: false },
    { x: c - s, y: c + s, r: 34, cw: false },
    { x: c + s, y: c + s, r: 34, cw: true },
  ];

  return (
    <svg
      viewBox="0 0 236 236"
      className="h-[13rem] w-[13rem]"
      fill="none"
      role="img"
      aria-label="Propulsion layout: four motors at the corners of a square, with counter-rotating propeller pairs."
    >
      {/* Arms */}
      <g stroke="rgba(255,255,255,0.18)" strokeWidth="1">
        <line x1={c} y1={c} x2={c - s} y2={c - s} />
        <line x1={c} y1={c} x2={c + s} y2={c - s} />
        <line x1={c} y1={c} x2={c - s} y2={c + s} />
        <line x1={c} y1={c} x2={c + s} y2={c + s} />
      </g>

      {/* Rotor discs */}
      {rotors.map((r, i) => (
        <g key={i}>
          <circle
            cx={r.x}
            cy={r.y}
            r={r.r}
            stroke="rgba(143,230,244,0.28)"
            strokeWidth="0.75"
            strokeDasharray="2 4"
            className="transition-all duration-700 group-hover:stroke-[rgba(143,230,244,0.5)]"
          />
          <circle
            cx={r.x}
            cy={r.y}
            r="4.5"
            stroke="rgba(255,255,255,0.55)"
            strokeWidth="1"
          />
          {/* Rotation indicator */}
          <path
            d={
              r.cw
                ? `M ${r.x - 9} ${r.y - 13} A 16 16 0 0 1 ${r.x + 9} ${r.y - 13}`
                : `M ${r.x + 9} ${r.y - 13} A 16 16 0 0 0 ${r.x - 9} ${r.y - 13}`
            }
            stroke="rgba(255,255,255,0.3)"
            strokeWidth="1"
            strokeLinecap="round"
          />
          <path
            d={
              r.cw
                ? `M ${r.x + 9} ${r.y - 13} l -2.5 -3 M ${r.x + 9} ${r.y - 13} l 3.5 0.5`
                : `M ${r.x - 9} ${r.y - 13} l 2.5 -3 M ${r.x - 9} ${r.y - 13} l -3.5 0.5`
            }
            stroke="rgba(255,255,255,0.3)"
            strokeWidth="1"
            strokeLinecap="round"
          />
        </g>
      ))}

      {/* Centre body */}
      <rect
        x={c - 26}
        y={c - 20}
        width="52"
        height="40"
        rx="9"
        stroke="rgba(255,255,255,0.32)"
        strokeWidth="1"
      />
      <line
        x1={c}
        y1={c - 20}
        x2={c}
        y2={c + 20}
        stroke="rgba(255,255,255,0.12)"
      />
      <circle cx={c} cy={c} r="2" fill="rgba(143,230,244,0.75)" />

      {/* Axis ticks */}
      <g stroke="rgba(255,255,255,0.1)" strokeWidth="0.75">
        <line x1={c} y1="10" x2={c} y2="24" />
        <line x1={c} y1="226" x2={c} y2="212" />
      </g>
      <text
        x={c}
        y="8"
        textAnchor="middle"
        className="fill-[#4d545d] font-mono"
        style={{ fontSize: 6, letterSpacing: "0.1em" }}
      >
        FWD
      </text>
    </svg>
  );
}

/** Sensor coverage diagram: forward pair, downward array, rearward pair. */
function SensorDiagram() {
  return (
    <svg
      viewBox="0 0 236 236"
      className="h-[13rem] w-[13rem]"
      fill="none"
      role="img"
      aria-label="Sensor coverage: forward, downward and rearward vision arrays."
    >
      {/* Airframe plan */}
      <g stroke="rgba(255,255,255,0.24)" strokeWidth="1">
        <rect x="88" y="66" width="60" height="104" rx="20" />
        <line x1="88" y1="100" x2="46" y2="80" />
        <line x1="148" y1="100" x2="190" y2="80" />
        <line x1="88" y1="136" x2="46" y2="156" />
        <line x1="148" y1="136" x2="190" y2="156" />
      </g>

      {/* Motor positions */}
      {[
        [46, 80],
        [190, 80],
        [46, 156],
        [190, 156],
      ].map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r="10"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="1"
        />
      ))}

      {/* Forward FOV cones */}
      <path
        d="M 106 72 L 84 18 L 152 18 L 130 72 Z"
        stroke="rgba(143,230,244,0.32)"
        strokeWidth="0.75"
        fill="rgba(143,230,244,0.05)"
      />
      <circle cx="106" cy="74" r="2.5" fill="rgba(143,230,244,0.8)" />
      <circle cx="130" cy="74" r="2.5" fill="rgba(143,230,244,0.8)" />

      {/* Rear FOV */}
      <path
        d="M 106 164 L 88 210 L 148 210 L 130 164 Z"
        stroke="rgba(143,230,244,0.18)"
        strokeWidth="0.75"
        fill="rgba(143,230,244,0.03)"
      />
      <circle cx="106" cy="162" r="2" fill="rgba(143,230,244,0.5)" />
      <circle cx="130" cy="162" r="2" fill="rgba(143,230,244,0.5)" />

      {/* Downward array */}
      <g stroke="rgba(255,255,255,0.2)" strokeWidth="0.75" strokeDasharray="2 3">
        <circle cx="104" cy="118" r="14" />
        <circle cx="132" cy="118" r="14" />
      </g>
      <circle cx="104" cy="118" r="2" fill="rgba(255,255,255,0.5)" />
      <circle cx="132" cy="118" r="2" fill="rgba(255,255,255,0.5)" />

      {/* Gimbal */}
      <rect
        x="110"
        y="92"
        width="16"
        height="14"
        rx="3"
        stroke="rgba(255,255,255,0.4)"
        strokeWidth="1"
      />
      <circle cx="118" cy="99" r="3" stroke="rgba(143,230,244,0.7)" />

      <text
        x="118"
        y="12"
        textAnchor="middle"
        className="fill-[#4d545d] font-mono"
        style={{ fontSize: 6, letterSpacing: "0.1em" }}
      >
        FORWARD
      </text>
      <text
        x="118"
        y="224"
        textAnchor="middle"
        className="fill-[#4d545d] font-mono"
        style={{ fontSize: 6, letterSpacing: "0.1em" }}
      >
        REAR
      </text>
    </svg>
  );
}
