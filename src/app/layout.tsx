import type { Metadata, Viewport } from "next";
import { Inter_Tight, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { ScrollProgressProvider } from "@/lib/scroll/progress";
import { ScrollEngine } from "@/components/scroll/ScrollEngine";
import { Scene } from "@/components/three/Scene";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { LoadingVeil } from "@/components/site/LoadingVeil";
import { brand, contact } from "@/lib/product";

/**
 * Inter Tight is the display face: a tight, high-contrast grotesque that holds
 * up at 8rem headline sizes without the generic look of Inter proper. Plex Mono
 * carries the technical voice - eyebrows, indices, spec labels.
 */
const interTight = Inter_Tight({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter-tight",
  weight: ["300", "400", "500", "600"],
  adjustFontFallback: true,
});

const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-plex-mono",
  weight: ["400", "500"],
});

const siteUrl = "https://vesper.aero";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${brand.product} — ${brand.tagline}`,
    template: `%s — ${brand.name}`,
  },
  description:
    "A precision aerial imaging platform. Three-axis stabilised camera, carbon-twill airframe and an intelligent flight system, presented in an interactive exploded view.",
  keywords: [
    "aerial imaging drone",
    "cinematic drone",
    "three-axis gimbal",
    "professional drone",
    "aerial cinematography",
  ],
  authors: [{ name: brand.name }],
  creator: brand.name,
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: brand.name,
    title: `${brand.product} — ${brand.tagline}`,
    description:
      "Precision engineering. Intelligent flight. Extraordinary vision.",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: `${brand.product} — ${brand.tagline}`,
    description:
      "Precision engineering. Intelligent flight. Extraordinary vision.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  themeColor: "#060708",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  // The 3D canvas is fixed and non-interactive, so zoom stays available.
  maximumScale: 5,
};

const productSchema = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: brand.product,
  brand: { "@type": "Brand", name: brand.name },
  description:
    "A precision aerial imaging platform with a three-axis stabilised camera, carbon-twill airframe and intelligent flight system.",
  category: "Aerial imaging drone",
  url: siteUrl,
  manufacturer: {
    "@type": "Organization",
    name: brand.name,
    email: contact.email,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${interTight.variable} ${plexMono.variable}`}
      suppressHydrationWarning
    >
      {/*
        suppressHydrationWarning covers attributes injected into <body> before
        hydration (browser extensions add things like `location="localhost"`).
        Without it React reports a mismatch it can never patch up.
      */}
      <body
        className="min-h-dvh bg-ground text-bone antialiased"
        suppressHydrationWarning
      >
        <script
          type="application/ld+json"
          // Serialised server-side from a literal - no user input reaches it.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
        />

        <a
          href="#explore"
          className="sr-only focus:not-sr-only focus:fixed focus:left-6 focus:top-6 focus:z-[200] focus:rounded-full focus:bg-bone focus:px-5 focus:py-2.5 focus:text-sm focus:font-medium focus:text-ground"
        >
          Skip to content
        </a>

        <ScrollProgressProvider>
          {/* Fixed atmosphere layers sit behind the canvas. */}
          <div className="atmosphere" aria-hidden="true" />
          <div className="grain" aria-hidden="true" />
          <div className="vignette" aria-hidden="true" />

          <Scene />
          <LoadingVeil />

          <SiteHeader />

          <main id="top" className="relative z-10">
            {children}
          </main>

          <SiteFooter />
          <ScrollEngine />
        </ScrollProgressProvider>
      </body>
    </html>
  );
}
