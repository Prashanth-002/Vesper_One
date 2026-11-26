"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Arrow } from "@/components/ui/primitives";
import { contact } from "@/lib/product";

/**
 * Section 6 - final CTA and enquiry form.
 *
 * The form is the commercial payload of the page, so it gets a real
 * implementation: client validation, an accessible error summary, a pending
 * state, and a success state that replaces the form rather than just flashing a
 * toast. It posts to /api/enquiry, which validates again server-side.
 *
 * The 3D model sits above this section (CTA pose), so the form is on a raised
 * panel with its own ground colour to stay legible over the model.
 */

type Field = "name" | "email" | "company" | "interest" | "message";

const INTERESTS = [
  "Purchase enquiry",
  "Fleet evaluation",
  "Aerial production",
  "Integration",
  "Other",
];

export function Contact() {
  const [values, setValues] = useState<Record<Field, string>>({
    name: "",
    email: "",
    company: "",
    interest: INTERESTS[0],
    message: "",
  });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle"
  );
  const [serverError, setServerError] = useState<string | null>(null);

  const set = (field: Field) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validate = () => {
    const next: Partial<Record<Field, string>> = {};
    if (values.name.trim().length < 2) next.name = "Please enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email.trim()))
      next.email = "Please enter a valid email address.";
    if (values.message.trim().length < 12)
      next.message = "Please tell us a little more (at least 12 characters).";
    return next;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      const first = Object.keys(found)[0];
      document.getElementById(`field-${first}`)?.focus();
      return;
    }

    setStatus("sending");
    try {
      const res = await fetch("/api/enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setServerError(
          (data as { error?: string }).error ??
            "Something went wrong. Please email us directly."
        );
        setStatus("error");
        return;
      }
      setStatus("sent");
    } catch {
      setServerError("Network error. Please email us directly.");
      setStatus("error");
    }
  };

  const fieldClass = (bad?: boolean) =>
    `w-full rounded-md border bg-white/[0.02] px-3.5 py-3 text-[0.875rem] text-bone placeholder:text-ash/70 transition-colors duration-300 focus:outline-none ${
      bad
        ? "border-red-400/50 focus:border-red-400/70"
        : "border-hair-strong focus:border-ice/50"
    }`;

  return (
    <section
      data-scene-section="cta"
      data-scene-last
      id="contact"
      className="relative z-10"
      aria-labelledby="cta-title"
    >
      {/* ---- Cinematic closing statement over the model ---- */}
      <div className="flex min-h-[88svh] items-center">
        <div className="mx-auto w-full max-w-[1600px] px-5 py-28 sm:px-8 sm:py-32 lg:px-12">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <motion.div
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true, margin: "-15%" }}
                transition={{ duration: 1 }}
                className="mb-7 flex items-center gap-3"
              >
                <span className="h-px w-8 bg-ice/50" aria-hidden="true" />
                <span className="font-mono text-[0.625rem] uppercase tracking-[0.22em] text-ice/80">
                  Begin
                </span>
              </motion.div>

              <h2
                id="cta-title"
                className="display text-[clamp(2.4rem,6vw,5.2rem)] text-bone"
              >
                {["Your next", "perspective", "starts here."].map((line, i) => (
                  <span key={line} className="mask-line">
                    <motion.span
                      className="block"
                      initial={{ y: "110%" }}
                      whileInView={{ y: "0%" }}
                      viewport={{ once: true, margin: "-12%" }}
                      transition={{
                        duration: 1.2,
                        delay: i * 0.08,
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
              </h2>

              <motion.p
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-10%" }}
                transition={{ duration: 1, delay: 0.3 }}
                className="lede mt-7 max-w-[34ch]"
              >
                Discover the technology. Experience the possibilities.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-10%" }}
                transition={{ duration: 1, delay: 0.42 }}
                className="mt-9 flex flex-wrap items-center gap-3"
              >
                <Link
                  href="#enquiry"
                  className="group inline-flex items-center justify-center gap-2.5 rounded-full bg-bone px-7 py-3.5 text-[0.8125rem] font-medium text-ground transition-colors duration-500 hover:bg-white"
                >
                  Request a quote
                  <Arrow />
                </Link>
                <a
                  href={`mailto:${contact.email}`}
                  className="inline-flex items-center justify-center gap-2.5 rounded-full border border-hair-strong px-7 py-3.5 text-[0.8125rem] font-medium text-bone transition-all duration-500 hover:border-white/35 hover:bg-white/[0.05]"
                >
                  Contact us
                </a>
              </motion.div>
            </div>
          </div>
        </div>
      </div>

      {/* ---- Enquiry form ---- */}
      <div
        id="enquiry"
        className="mx-auto w-full max-w-[1600px] scroll-mt-24 px-5 pb-28 sm:px-8 sm:pb-36 lg:px-12"
      >
        <div className="grid gap-12 border-t border-hair pt-14 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            <h3 className="text-[1.25rem] font-normal tracking-[-0.015em] text-bone">
              Request a quote
            </h3>
            <p className="mt-3 max-w-[30ch] text-[0.8125rem] leading-relaxed text-slate">
              Tell us what you need the aircraft to do. We reply within one
              business day.
            </p>

            <dl className="mt-8 space-y-4">
              <div>
                <dt className="font-mono text-[0.5625rem] uppercase tracking-[0.18em] text-ash">
                  Email
                </dt>
                <dd className="mt-1">
                  <a
                    href={`mailto:${contact.email}`}
                    className="text-[0.875rem] text-silver transition-colors duration-300 hover:text-bone"
                  >
                    {contact.email}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[0.5625rem] uppercase tracking-[0.18em] text-ash">
                  Telephone
                </dt>
                <dd className="mt-1">
                  <a
                    href={`tel:${contact.phone.replace(/[^+\d]/g, "")}`}
                    className="text-[0.875rem] text-silver transition-colors duration-300 hover:text-bone"
                  >
                    {contact.phone}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[0.5625rem] uppercase tracking-[0.18em] text-ash">
                  Hours
                </dt>
                <dd className="mt-1 text-[0.875rem] text-slate">
                  {contact.hours}
                </dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-7 lg:col-start-6">
            {status === "sent" ? (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                className="rounded-lg border border-hair bg-ground-2/50 p-8 sm:p-10"
                role="status"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-ice/30 bg-ice/[0.07]">
                  <svg
                    viewBox="0 0 16 16"
                    className="h-3.5 w-3.5"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M3 8.5l3.2 3.2L13 5"
                      stroke="#8fe6f4"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <h4 className="mt-5 text-[1.125rem] font-normal text-bone">
                  Enquiry received
                </h4>
                <p className="mt-2 max-w-[40ch] text-[0.875rem] leading-relaxed text-slate">
                  Thank you, {values.name.split(" ")[0]}. We have your details
                  and will reply to {values.email} within one business day.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setStatus("idle");
                    setValues({
                      name: "",
                      email: "",
                      company: "",
                      interest: INTERESTS[0],
                      message: "",
                    });
                  }}
                  className="mt-7 font-mono text-[0.625rem] uppercase tracking-[0.16em] text-ash transition-colors duration-300 hover:text-silver"
                >
                  Send another enquiry
                </button>
              </motion.div>
            ) : (
              <form onSubmit={onSubmit} noValidate className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="field-name"
                      className="mb-2 block font-mono text-[0.5625rem] uppercase tracking-[0.16em] text-ash"
                    >
                      Name
                    </label>
                    <input
                      id="field-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      value={values.name}
                      onChange={set("name")}
                      aria-invalid={!!errors.name}
                      aria-describedby={errors.name ? "err-name" : undefined}
                      className={fieldClass(!!errors.name)}
                      placeholder="Your name"
                    />
                    {errors.name && (
                      <p
                        id="err-name"
                        className="mt-1.5 text-[0.6875rem] text-red-400/90"
                      >
                        {errors.name}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="field-email"
                      className="mb-2 block font-mono text-[0.5625rem] uppercase tracking-[0.16em] text-ash"
                    >
                      Email
                    </label>
                    <input
                      id="field-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={values.email}
                      onChange={set("email")}
                      aria-invalid={!!errors.email}
                      aria-describedby={errors.email ? "err-email" : undefined}
                      className={fieldClass(!!errors.email)}
                      placeholder="you@company.com"
                    />
                    {errors.email && (
                      <p
                        id="err-email"
                        className="mt-1.5 text-[0.6875rem] text-red-400/90"
                      >
                        {errors.email}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="field-company"
                      className="mb-2 block font-mono text-[0.5625rem] uppercase tracking-[0.16em] text-ash"
                    >
                      Company{" "}
                      <span className="text-ash/60">(optional)</span>
                    </label>
                    <input
                      id="field-company"
                      name="company"
                      type="text"
                      autoComplete="organization"
                      value={values.company}
                      onChange={set("company")}
                      className={fieldClass()}
                      placeholder="Company"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="field-interest"
                      className="mb-2 block font-mono text-[0.5625rem] uppercase tracking-[0.16em] text-ash"
                    >
                      Interest
                    </label>
                    <select
                      id="field-interest"
                      name="interest"
                      value={values.interest}
                      onChange={set("interest")}
                      className={`${fieldClass()} appearance-none bg-[length:12px] bg-[right_0.9rem_center] bg-no-repeat`}
                      style={{
                        backgroundImage:
                          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2.5 4.5L6 8l3.5-3.5' stroke='%237d8691' fill='none' stroke-width='1.2'/%3E%3C/svg%3E\")",
                      }}
                    >
                      {INTERESTS.map((i) => (
                        <option key={i} value={i} className="bg-ground-2">
                          {i}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="field-message"
                    className="mb-2 block font-mono text-[0.5625rem] uppercase tracking-[0.16em] text-ash"
                  >
                    Requirement
                  </label>
                  <textarea
                    id="field-message"
                    name="message"
                    rows={4}
                    value={values.message}
                    onChange={set("message")}
                    aria-invalid={!!errors.message}
                    aria-describedby={
                      errors.message ? "err-message" : undefined
                    }
                    className={`${fieldClass(!!errors.message)} resize-y`}
                    placeholder="What do you need the aircraft to do?"
                  />
                  {errors.message && (
                    <p
                      id="err-message"
                      className="mt-1.5 text-[0.6875rem] text-red-400/90"
                    >
                      {errors.message}
                    </p>
                  )}
                </div>

                {serverError && (
                  <p
                    className="rounded-md border border-red-400/30 bg-red-400/[0.06] px-3.5 py-2.5 text-[0.75rem] text-red-300/90"
                    role="alert"
                  >
                    {serverError}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <button
                    type="submit"
                    disabled={status === "sending"}
                    className="group inline-flex items-center justify-center gap-2.5 rounded-full bg-bone px-7 py-3.5 text-[0.8125rem] font-medium text-ground transition-colors duration-500 hover:bg-white disabled:opacity-50"
                  >
                    {status === "sending" ? "Sending…" : "Send enquiry"}
                    {status !== "sending" && <Arrow />}
                  </button>
                  <p className="font-mono text-[0.5625rem] leading-relaxed tracking-[0.06em] text-ash">
                    We use your details only to respond to this enquiry.
                  </p>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
