import type { Metadata } from "next";
import { Footer } from "@/components/landing/Footer";
import { Nav } from "@/components/landing/Hero";
import { LandingJsonLd } from "@/components/landing/Landing";
import { Compare, Faq, Pricing } from "@/components/landing/More";
import { SITE_URL } from "@/lib/site";
import "@/components/landing/landing.css";

const title = "Pricing · Quicklee";
const description = "Starter is free for 3 clients. Pro ₹799 a month, Agency ₹2,499 a month for up to 10 teammates. Flat prices in rupees, plus GST.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  alternates: { canonical: "/pricing" },
  openGraph: { title, description, url: "/pricing", siteName: "Quicklee", type: "website", locale: "en_IN" },
};

/** The plans on their own page: the same cards as the landing, the full comparison and the FAQ. */
export default function Page() {
  return (
    <main className="ql">
      <Nav />
      <section className="ql-sheet relative z-[6] bg-[var(--l-bg)] pt-12"><Pricing compareLink={false} /></section>
      <section className="ql-sheet ql-under z-[5] bg-[var(--l-sheet)]"><Compare /></section>
      <section className="ql-sheet ql-under z-[4] bg-[var(--l-bg)]"><Faq /></section>
      <Footer />
      <LandingJsonLd />
    </main>
  );
}
