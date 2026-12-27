import type { ReactNode } from "react";
import { headers } from "next/headers";
import { ComingSoon } from "@/components/ComingSoon";
import { Lee } from "@/components/brand/Brand";
import { MenuLens } from "@/components/MenuLens";
import { MotionRoot } from "@/components/MotionRoot";
import { NewVersion } from "@/components/NewVersion";
import { ThemeToggle } from "@/components/portal/ThemeToggle";
import { ConfirmHost } from "@/components/portal/ConfirmDialog";
import { UndoToastHost } from "@/components/portal/UndoToast";
import { TrustedTypesBoot } from "@/components/TrustedTypesBoot";
import { siteLocked } from "@/lib/site";
import { PricingSync } from "@/components/PricingSync";
import { livePricing } from "@/server/pricing";
import { THEME_BOOT } from "@/lib/theme-boot";
import { TRUSTED_TYPES_BOOT } from "@/lib/trusted-types-boot";
import "../styles.css";

export const metadata = {
  title: "Quicklee",
  description: "Run every client from first hello to final payment.",
  icons: { icon: "/brand/quicklee-icon-app.svg", apple: "/brand/quicklee-icon-app.png" },
  robots: siteLocked ? { index: false, follow: false } : undefined,
};

// maximumScale 1: iOS Safari zooms into any field under 16px when it gets focus and leaves the
// page zoomed. This stops that auto-zoom (iOS still allows pinch zoom for accessibility).
export const viewport = { themeColor: "#0B1A12", width: "device-width", initialScale: 1, maximumScale: 1 };

// Every page is rendered per request: the CSP nonce (src/proxy.ts) changes each time, and reading
// it here is what makes the pages dynamic.
export default async function Layout({ children }: { children: ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  // Prices changed in Admin → Pricing, handed to the browser so every card shows the same numbers.
  const pricing = siteLocked ? {} : await livePricing();
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        {/* First: the Trusted Types policy has to exist before any Next.js file runs (see trusted-types-boot.ts). */}
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: TRUSTED_TYPES_BOOT }} />
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&display=swap" crossOrigin="anonymous" />
      </head>
      <body>
        <TrustedTypesBoot />
        <PricingSync edits={pricing} />
        {siteLocked ? <ComingSoon /> : <>
          <div aria-hidden className="boot-loader"><span className="boot-lee"><Lee mood="dash" size={72} /><span className="boot-track" /></span></div>
          <ThemeToggle />
          <MenuLens />
          <MotionRoot>{children}</MotionRoot>
          <ConfirmHost />
          <UndoToastHost />
          <NewVersion />
        </>}
      </body>
    </html>
  );
}
