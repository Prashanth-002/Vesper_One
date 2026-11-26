import type { Metadata } from "next";
import Link from "next/link";
import { brand, contact } from "@/lib/product";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `How ${brand.name} handles the information you submit through this site.`,
  robots: { index: false, follow: true },
};

/**
 * Privacy page.
 *
 * Kept deliberately short and factual. It describes only what this site
 * actually does - a single enquiry form and no third-party analytics - so it
 * does not make promises the implementation cannot keep. Have counsel review
 * before launch.
 */
export default function Privacy() {
  return (
    <div className="relative z-10 mx-auto min-h-[70svh] w-full max-w-[820px] px-5 pb-32 pt-32 sm:px-8 sm:pt-40">
      <Link
        href="/"
        className="font-mono text-[0.625rem] uppercase tracking-[0.18em] text-ash transition-colors duration-300 hover:text-silver"
      >
        ← Back to {brand.product}
      </Link>

      <h1 className="mt-8 text-[clamp(2rem,4.5vw,3rem)] font-normal leading-[1.05] tracking-[-0.03em] text-bone">
        Privacy Policy
      </h1>
      <p className="mt-4 font-mono text-[0.625rem] uppercase tracking-[0.16em] text-ash">
        Last updated: {new Date().toLocaleDateString("en-GB", {
          year: "numeric",
          month: "long",
          day: "numeric",
        })}
      </p>

      <div className="mt-12 space-y-10 text-[0.9375rem] leading-relaxed text-slate">
        <section>
          <h2 className="text-[1.0625rem] font-normal text-bone">
            What we collect
          </h2>
          <p className="mt-3">
            If you submit the enquiry form, we receive the name, email address,
            optional company, interest category and requirement text you enter.
            Nothing else is collected. This site sets no advertising or
            analytics cookies.
          </p>
        </section>

        <section>
          <h2 className="text-[1.0625rem] font-normal text-bone">
            How we use it
          </h2>
          <p className="mt-3">
            Solely to respond to your enquiry and, if you become a customer, to
            administer that relationship. We do not sell or rent your details,
            and we do not add you to a marketing list without a separate,
            explicit opt-in.
          </p>
        </section>

        <section>
          <h2 className="text-[1.0625rem] font-normal text-bone">
            How long we keep it
          </h2>
          <p className="mt-3">
            Enquiries are retained for up to 24 months from last contact, then
            deleted. You can ask us to delete your enquiry sooner.
          </p>
        </section>

        <section>
          <h2 className="text-[1.0625rem] font-normal text-bone">
            Your rights
          </h2>
          <p className="mt-3">
            You can request a copy of the information we hold about you, ask for
            corrections, or ask us to delete it. Write to{" "}
            <a
              href={`mailto:${contact.email}`}
              className="text-bone underline decoration-white/20 underline-offset-4 transition-colors hover:decoration-white/50"
            >
              {contact.email}
            </a>
            .
          </p>
        </section>

        <section>
          <h2 className="text-[1.0625rem] font-normal text-bone">
            Hosting
          </h2>
          <p className="mt-3">
            The site is served by a hosting provider that processes standard
            request logs (IP address, user agent, timestamp) for security and
            reliability. Those logs are outside our direct control and are
            governed by the provider&apos;s own policy.
          </p>
        </section>

        <section>
          <h2 className="text-[1.0625rem] font-normal text-bone">Contact</h2>
          <p className="mt-3">
            Questions about this policy:{" "}
            <a
              href={`mailto:${contact.email}`}
              className="text-bone underline decoration-white/20 underline-offset-4 transition-colors hover:decoration-white/50"
            >
              {contact.email}
            </a>
            {contact.address ? `, ${contact.address}` : ""}.
          </p>
        </section>
      </div>
    </div>
  );
}
