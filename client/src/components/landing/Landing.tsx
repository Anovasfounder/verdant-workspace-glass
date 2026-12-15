import { plans } from "@/data/settings";
import { SITE_URL } from "@/lib/site";
import { Dock } from "./Dock";
import { Footer } from "./Footer";
import { Hero, Nav } from "./Hero";
import { Hours } from "./Hours";
import { LeeSection } from "./LeeSection";
import { Money } from "./Money";
import { FAQ } from "./faq";
import { Faq, Pricing, Trust } from "./More";
import { Showcase } from "./Showcase";
import { Tabs } from "./Tabs";
import "./landing.css";

/*
 * The marketing page (/landing). Each section shows one real thing the product does, drawn the way
 * it works, with one short line of words:
 *   Hero (a chromatic beam pouring out of Lee) · Time back (coverflow of weekly chores) ·
 *   Five tabs or one (tool tabs fold into one Quicklee card) · Watch it work (scripted demo) ·
 *   Money (eclipse discs) · Lee (scan line + the real panel) · Security (lens over sealed text) ·
 *   Pricing · FAQ.
 *
 * Sections are sheets that round off at their end and tuck over the next one (.ql-sheet +
 * .ql-under, z-index falling down the page). The hero is pinned and the first sheet slides over it.
 * The brand's Spark → Mint gradient is used only on the main button (CtaButton).
 *
 * Photos in public/landing are from Unsplash (free under the Unsplash License):
 * hero Vladimir Anikeev · pink-clouds Rodion Kutsaiev · green-hills Spencer DeMera ·
 * cloud-sea Mitsuo Komoriya · dusk-sea Paxson Woelber · lilac-sky Niklas Liniger ·
 * field Taiga Miyamoto.
 */

/** Structured data for search: the product with its real plan prices, and the FAQ. */
export function LandingJsonLd({ faq = true }: { faq?: boolean }) {
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "Quicklee",
      url: `${SITE_URL}/landing`,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description: "Leads, projects, a client portal, GST documents and payments in one workspace for freelancers and studios.",
      offers: plans.map((p) => ({ "@type": "Offer", name: p.name, price: p.monthly, priceCurrency: "INR", description: p.tag })),
    },
    ...(faq ? [{
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    }] : []),
  ];
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export function Landing() {
  return (
    <main className="ql">
      <Nav overHero />
      <Dock />
      <div id="top" className="relative">
        <Hero />
        <section className="ql-sheet relative z-[11] rounded-t-[clamp(36px,4vw,64px)] bg-[var(--l-bg)] shadow-[0_-30px_60px_-30px_rgb(0_0_0/0.35)]"><Hours /></section>
      </div>
      <section className="ql-sheet ql-under z-[10] bg-[var(--l-sheet)]"><Tabs /></section>
      <section className="ql-sheet ql-under ql-dark z-[9] bg-[var(--l-forest)]"><Showcase /></section>
      <section className="ql-sheet ql-under z-[8] bg-[var(--l-bg)]"><Money /></section>
      <section className="ql-sheet ql-under ql-dark z-[7] bg-[var(--l-night)]"><LeeSection /></section>
      <section className="ql-sheet ql-under z-[6] bg-[var(--l-sheet)]"><Trust /></section>
      <section className="ql-sheet ql-under z-[5] bg-[var(--l-bg)]"><Pricing /></section>
      <section className="ql-sheet ql-under z-[4] bg-[var(--l-sheet)]"><Faq /></section>
      <Footer />
      <LandingJsonLd />
    </main>
  );
}
