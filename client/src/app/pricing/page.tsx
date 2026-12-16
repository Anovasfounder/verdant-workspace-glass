import type { Metadata } from "next";
import { Footer } from "@/components/landing/Footer";
import { Nav } from "@/components/landing/Hero";
import { LandingJsonLd } from "@/components/landing/Landing";
import { Faq } from "@/components/landing/More";
import { PricingPage } from "@/components/landing/Plans";
import { SITE_URL } from "@/lib/site";
import "@/components/landing/landing.css";

const title = "Pricing · Quicklee";
const description = "Plans for freelancers and agencies. Starter is free; Pro ₹799 a month; agency plans from ₹2,499 a month. Pay yearly and get two months free. In rupees, plus GST.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  alternates: { canonical: "/pricing" },
  openGraph: { title, description, url: "/pricing", siteName: "Quicklee", type: "website", locale: "en_IN" },
};

/** Plans (freelancer / agency, monthly / yearly), the full comparison, the FAQ and the footer. */
export default function Page() {
  return (
    <main className="ql">
      <Nav />
      <PricingPage />
      <section className="ql-sheet ql-under z-[4] bg-[var(--l-bg)]"><Faq /></section>
      <Footer />
      <LandingJsonLd />
    </main>
  );
}
