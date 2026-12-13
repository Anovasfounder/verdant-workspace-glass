"use client";

import Link from "next/link";
import { Lee } from "@/components/brand/Brand";
import { CtaButton, Reveal } from "./kit";

/** A torn paper edge: jagged, seeded so server and browser draw the same line. */
const TEAR = (() => {
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const pts: string[] = [];
  let y = 40;
  for (let x = 0; x <= 1440; x += 9 + r() * 14) {
    y = Math.max(14, Math.min(70, y + (r() - 0.5) * 16 + Math.sin(x / 140) * 2.2));
    pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return `M0 0 H1440 V${pts.at(-1)!.split(" ")[1]} L${pts.reverse().join(" L")} V0 Z`;
})();

const COLS = [
  { title: "Product", links: [["Features", "#product"], ["Watch it work", "#watch"], ["How it works", "#flow"], ["Lee", "#lee"], ["Pricing", "#pricing"]] },
  { title: "Get started", links: [["Start free", "/signup"], ["Sign in", "/login"], ["Live demo", "/demo"], ["Waitlist", "/waitlist"]] },
] as const;

export function Footer() {
  return (
    <footer className="ql-under relative z-[3] overflow-hidden bg-[#fbfbf8]">

      {/* The last word, on paper. */}
      <div className="ql-paper ql-grain relative z-[1]">
        <div className="ql-wrap flex flex-col items-center pb-16 pt-[clamp(96px,12vw,180px)] text-center">
          <Reveal><Lee mood="hello" size={72} /></Reveal>
          <Reveal delay={0.05}><h2 className="ql-h2 mt-8 max-w-[14ch]">Start with your <span className="ql-serif">next client.</span></h2></Reveal>
          <Reveal delay={0.1}><p className="ql-lead mt-5">Free for your first three clients. Set up in minutes.</p></Reveal>
          <Reveal delay={0.15} className="mt-10 flex flex-wrap justify-center gap-3">
            <CtaButton>Start free</CtaButton>
            <Link href="/demo" className="ql-ghost ql-ghost-light">Try the live demo</Link>
          </Reveal>
        </div>
      </div>
      {/* The field, under a torn edge of the paper. */}
      <div className="relative">
      <img src="/landing/field.webp" alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover object-[50%_100%]" />
      <div className="ql-foot-scrim absolute inset-0" />
      <svg aria-hidden viewBox="0 0 1440 72" preserveAspectRatio="none" className="ql-tear relative -mt-px block h-[clamp(36px,5vw,72px)] w-full"><path d={TEAR} fill="#fbfbf8" /></svg>

      <div className="ql-wrap relative flex min-h-[clamp(380px,38vw,540px)] flex-col justify-end gap-14 pb-8 pt-[clamp(96px,12vw,180px)] text-white">
        <div className="flex flex-col justify-between gap-12 md:flex-row md:items-end">
          <div className="max-w-[30ch]">
            <p className="text-[26px] font-semibold tracking-[-0.04em] [text-shadow:0_1px_16px_rgb(0_0_0/0.25)]">Quicklee</p>
            <p className="mt-2 text-[15px] leading-snug text-white/85 [text-shadow:0_1px_12px_rgb(0_0_0/0.3)]">Run every client, from the first hello to the final payment.</p>
          </div>
          <nav aria-label="Footer" className="flex gap-16">
            {COLS.map((c) => (
              <div key={c.title}>
                <p className="text-[13px] font-semibold text-white">{c.title}</p>
                <ul className="mt-3 flex flex-col gap-2">
                  {c.links.map(([label, href]) => (
                    <li key={href}><a href={href} className="text-[14px] text-white/80 transition-colors hover:text-white [text-shadow:0_1px_10px_rgb(0_0_0/0.3)]">{label}</a></li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <p className="text-center text-[13px] text-white/75">© {new Date().getFullYear()} Quicklee. Made in India for people who make things.</p>
      </div>
      </div>
    </footer>
  );
}
