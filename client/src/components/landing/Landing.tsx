import { SITE_PLANS } from "@/data/pricing";
import { SITE_URL } from "@/lib/site";
import { Dock } from "./Dock";
import { Footer } from "./Footer";
import { Hero, Nav } from "./Hero";
import { HeroFilm } from "./HeroFilm";
import { Anywhere } from "./Anywhere";
import { Hours } from "./Hours";
import { LeeSection } from "./LeeSection";
import { ClientSide } from "./ClientSide";
import { FAQ } from "./faq";
import { Faq, Trust } from "./More";
import { Showcase } from "./Showcase";
import { LoopPause } from "./LoopPause";
import "./landing.css";

/*
 * The marketing page: `/` for anyone signed out. Each section shows one real thing the product does, drawn the way
 * it works, with one short line of words:
 *   Hero (a rendered meadow; the headline sinks behind the hill) · The film (HeroFilm, first on the sheet that slides over the hero) · Time back (coverflow of weekly chores) ·
 *   Less desk, more grass (four rendered scenes: what you can do away from the desk) · Watch it work (scripted demo of
 *   the real invoice flow over a rendered dusk meadow) ·
 *   Client portal (labelled walkthrough) · Lee (scan line + the real panel) · Security (lens over
 *   sealed text) · FAQ. Plans live on their own page (/pricing).
 *
 * Sections are sheets that round off at their end and tuck over the next one (.ql-sheet +
 * .ql-under, z-index falling down the page). The hero is pinned and the first sheet slides over it.
 * The brand's Spark → Mint gradient is used only on the main button (CtaButton).
 *
 * Photos in public/landing are from Unsplash (free under the Unsplash License):
 * hero Vladimir Anikeev · pink-clouds Rodion Kutsaiev · green-hills Spencer DeMera ·
 * cloud-sea Mitsuo Komoriya · dusk-sea Paxson Woelber · lilac-sky Niklas Liniger ·
 * field Taiga Miyamoto. public/landing/meadow (hero layers, the four scene cards and the dusk behind Watch it work) was rendered in
 * Three.js for Quicklee; sky-type.webp is cut from cloud-sea.
 */

/** Structured data for search: the product with its real plan prices, and the FAQ. */
export function LandingJsonLd({ faq = true }: { faq?: boolean }) {
  const data = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "Quicklee",
      url: `${SITE_URL}/`,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description:
        "Leads, projects, a client portal, GST documents and payments in one workspace for freelancers and studios.",
      offers: [...SITE_PLANS.freelancer, ...SITE_PLANS.agency].map((p) => ({
        "@type": "Offer",
        name: p.name,
        price: p.monthly,
        priceCurrency: "INR",
        description: p.tag,
      })),
    },
    ...(faq
      ? [
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: FAQ.map(([q, a]) => ({
              "@type": "Question",
              name: q,
              acceptedAnswer: { "@type": "Answer", text: a },
            })),
          },
        ]
      : []),
  ];
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}

export function Landing() {
  return (
    <main className="ql">
      <Nav />
      <Dock />
      <div id="top" className="relative">
        <Hero />
        <section className="ql-sheet relative z-[11] rounded-t-[clamp(36px,4vw,64px)] bg-[var(--l-bg)] shadow-[0_-30px_60px_-30px_rgb(0_0_0/0.35)]">
          <HeroFilm />
          <Hours />
        </section>
      </div>
      <section className="ql-sheet ql-under z-[10] bg-[var(--l-sheet)]">
        <Anywhere />
      </section>
      <section className="ql-sheet ql-under ql-dark z-[9] bg-[var(--l-dusk)]">
        <Showcase />
      </section>
      <section className="ql-sheet ql-under z-[8] bg-[var(--l-bg)]">
        <ClientSide />
      </section>
      <section className="ql-sheet ql-under ql-dark z-[7] bg-[var(--l-night)]">
        <LeeSection />
      </section>
      <section className="ql-sheet ql-under z-[6] bg-[var(--l-sheet)]">
        <Trust />
      </section>
      <section className="ql-sheet ql-under z-[5] bg-[var(--l-bg)]">
        <Faq />
      </section>
      <Footer ocean />
      <LandingJsonLd />
      <LoopPause />
    </main>
  );
}
