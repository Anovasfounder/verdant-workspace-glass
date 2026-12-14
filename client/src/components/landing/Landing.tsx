import { Audience } from "./Audience";
import { Bento } from "./Bento";
import { Dock } from "./Dock";
import { Footer } from "./Footer";
import { Hero, Nav } from "./Hero";
import { LeeSection } from "./LeeSection";
import { Faq, Pricing, Trust } from "./More";
import { Showcase } from "./Showcase";
import { Stack } from "./Stack";
import "./landing.css";

/*
 * The marketing page (/landing). Light, bold and quiet: one idea per section, big type,
 * real product moments instead of illustrations.
 *
 * Sections are sheets that round off at their end and tuck over the next one (.ql-sheet +
 * .ql-under, z-index falling down the page). The hero is pinned and the first sheet slides
 * over it.
 *
 * Photos in public/landing are from Unsplash (free under the Unsplash License):
 * hero Vladimir Anikeev · pink-clouds Rodion Kutsaiev · green-hills Spencer DeMera ·
 * cloud-sea Mitsuo Komoriya · dusk-sea Paxson Woelber · lilac-sky Niklas Liniger ·
 * field Taiga Miyamoto. The "Who it's for" cards are CSS gradients (.ql-aura), not photos.
 */
export function Landing() {
  return (
    <main className="ql">
      <Nav />
      <Dock />
      <div id="top" className="relative">
        <Hero />
        <section className="ql-sheet relative z-[11] rounded-t-[clamp(36px,4vw,64px)] bg-[var(--l-sheet)] shadow-[0_-30px_60px_-30px_rgb(0_0_0/0.35)]"><Bento /></section>
      </div>
      <section className="ql-sheet ql-under ql-dark z-[10] bg-[var(--l-forest)]"><Showcase /></section>
      <section className="ql-sheet ql-under z-[9] bg-[var(--l-bg)]"><Stack /></section>
      <section className="ql-sheet ql-under ql-dark z-[8] bg-[var(--l-night)]"><LeeSection /></section>
      <section className="ql-sheet ql-under z-[7] bg-[var(--l-sheet)]"><Audience /></section>
      <section className="ql-sheet ql-under z-[6] bg-[var(--l-bg)]"><Trust /></section>
      <section className="ql-sheet ql-under z-[5] bg-[var(--l-sheet)]"><Pricing /></section>
      <section className="ql-sheet ql-under z-[4] bg-[var(--l-bg)]"><Faq /></section>
      <Footer />
    </main>
  );
}
