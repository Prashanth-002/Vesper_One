"use client";

import Link from "next/link";
import { brand, contact, navLinks } from "@/lib/product";

/**
 * Footer.
 *
 * Deliberately quiet: one hairline, four columns of small type, and the
 * product name set large but low-contrast so it reads as a watermark rather
 * than a headline. Nothing here competes with the final CTA above it.
 */
export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer
      id="footer"
      className="relative z-10 border-t border-hair bg-ground/60 backdrop-blur-sm"
    >
      <div className="mx-auto max-w-[1600px] px-5 py-14 sm:px-8 sm:py-16 lg:px-12">
        <div className="grid gap-12 md:grid-cols-12 md:gap-8">
          <div className="md:col-span-4">
            <Link href="#top" className="inline-flex items-center gap-3">
              <svg
                width="24"
                height="24"
                viewBox="0 0 26 26"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="13" cy="13" r="12" stroke="rgba(255,255,255,0.2)" />
                <path
                  d="M13 6.5 L15.2 10.8 L19.5 13 L15.2 15.2 L13 19.5 L10.8 15.2 L6.5 13 L10.8 10.8 Z"
                  fill="#f4f5f7"
                />
              </svg>
              <span className="text-[0.8125rem] font-medium tracking-[0.22em] text-bone">
                {brand.name}
              </span>
            </Link>
            <p className="mt-5 max-w-[26ch] text-[0.8125rem] leading-relaxed text-slate">
              {brand.product} — {brand.tagline.toLowerCase()}.
            </p>
          </div>

          <nav
            aria-label="Footer"
            className="md:col-span-3 md:col-start-6"
          >
            <h2 className="font-mono text-[0.625rem] uppercase tracking-[0.2em] text-ash">
              Navigate
            </h2>
            <ul className="mt-5 space-y-3">
              {navLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-[0.8125rem] text-silver transition-colors duration-300 hover:text-bone"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="md:col-span-3">
            <h2 className="font-mono text-[0.625rem] uppercase tracking-[0.2em] text-ash">
              Contact
            </h2>
            <ul className="mt-5 space-y-3 text-[0.8125rem] text-silver">
              <li>
                <a
                  href={`mailto:${contact.email}`}
                  className="transition-colors duration-300 hover:text-bone"
                >
                  {contact.email}
                </a>
              </li>
              <li>
                <a
                  href={`tel:${contact.phone.replace(/[^+\d]/g, "")}`}
                  className="transition-colors duration-300 hover:text-bone"
                >
                  {contact.phone}
                </a>
              </li>
              {contact.address && (
                <li className="text-slate">{contact.address}</li>
              )}
              <li className="text-slate">{contact.hours}</li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-hair pt-7 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-mono text-[0.625rem] tracking-[0.08em] text-ash">
            © {year} {brand.name}. All rights reserved.
          </p>
          <div className="flex items-center gap-6">
            <Link
              href="/privacy"
              className="font-mono text-[0.625rem] tracking-[0.08em] text-ash transition-colors duration-300 hover:text-silver"
            >
              Privacy Policy
            </Link>
            <span className="font-mono text-[0.625rem] tracking-[0.08em] text-ash">
              {brand.domain}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
