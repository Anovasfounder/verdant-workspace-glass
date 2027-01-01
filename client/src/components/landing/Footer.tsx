"use client";

import { ArrowUpRight } from "lucide-react";
import { Ocean } from "./Ocean";
import Link from "next/link";
import { Lee, Wordmark } from "@/components/brand/Brand";
import { CtaButton, Reveal } from "./kit";

/** A torn paper edge: jagged, seeded so server and browser draw the same line. */
const TEAR = (() => {
  let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pts: string[] = [];
  let y = 40;
  for (let x = 0; x <= 1440; x += 9 + r() * 14) {
    y = Math.max(
      14,
      Math.min(70, y + (r() - 0.5) * 16 + Math.sin(x / 140) * 2.2),
    );
    pts.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return `M0 0 H1440 V${pts.at(-1)!.split(" ")[1]} L${pts.reverse().join(" L")} V0 Z`;
})();

const COLS = [
  {
    title: "Product",
    links: [
      ["Features", "/#anywhere"],
      ["Time back", "/#hours"],
      ["Watch it work", "/#watch"],
      ["Lee", "/#lee"],
      ["Pricing", "/pricing"],
    ],
  },
  {
    title: "Get started",
    links: [
      ["Start free", "/signup"],
      ["Sign in", "/login"],
      ["Live demo", "/demo"],
    ],
  },
  {
    title: "Legal",
    links: [
      ["Privacy", "/privacy"],
      ["Terms", "/terms"],
      ["Refunds", "/refunds"],
      ["Contact", "/contact"],
      ["Security", "/#security"],
      ["FAQ", "/#faq"],
    ],
  },
] as const;

export function Footer({
  cta = true,
  ocean = false,
}: {
  cta?: boolean;
  ocean?: boolean;
}) {
  return (
    <footer className="ql-under relative z-[3] overflow-hidden bg-[var(--l-foot)]">
      {/* The last word, on paper. */}
      <div className="ql-paper ql-grain relative z-[1]">
        {cta ? (
          <div className="ql-wrap flex flex-col items-center pb-[clamp(88px,10vw,150px)] pt-[clamp(88px,10vw,150px)] text-center">
            <Reveal>
              <Lee mood="hello" size={64} />
            </Reveal>
            <Reveal delay={0.05}>
              <h2 className="ql-h2 mt-7 max-w-[13ch]">
                Start with your <span className="sky-type">next client.</span>
              </h2>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="ql-lead mt-4">
                Free for your first three clients. Set up in minutes.
              </p>
            </Reveal>
            <Reveal
              delay={0.15}
              className="mt-9 flex w-full flex-col items-center gap-3 sm:w-auto sm:flex-row"
            >
              <CtaButton className="w-full max-w-[280px] justify-between sm:w-auto">
                Start free
              </CtaButton>
              <Link
                href="/demo"
                className="ql-ghost ql-ghost-light w-full max-w-[280px] justify-center sm:w-auto"
              >
                Try the live demo
              </Link>
            </Reveal>
          </div>
        ) : (
          <div className="h-[clamp(40px,5vw,72px)]" />
        )}
      </div>
      {/* The field, under a torn edge of the paper. */}
      <div className={ocean ? "ql-shore relative" : "relative"}>
        {!ocean && (
          <>
            <img
              src="/landing/field.webp"
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover object-[50%_100%] night:brightness-[0.45] night:saturate-[0.8]"
            />
            <div className="ql-foot-scrim absolute inset-0" />
            <svg
              aria-hidden
              viewBox="0 0 1440 72"
              preserveAspectRatio="none"
              className="ql-tear relative -mt-px block h-[clamp(36px,5vw,72px)] w-full"
            >
              <path d={TEAR} fill="var(--l-foot)" />
            </svg>
          </>
        )}

        <div
          className={`ql-wrap relative flex flex-col justify-end gap-12 pb-7 ${ocean ? "border-t border-[var(--l-hair)] pt-12" : "min-h-[clamp(440px,42vw,600px)] pt-[clamp(140px,16vw,240px)] text-white"}`}
        >
          <div className="flex flex-col justify-between gap-10 md:flex-row md:items-end">
            <div className="max-w-[32ch]">
              <Link
                href="/"
                aria-label="Quicklee home"
                className="inline-block [filter:drop-shadow(0_2px_14px_rgb(0_0_0/0.3))]"
              >
                <Wordmark
                  height={34}
                  className={ocean ? "" : "ql-word-belly"}
                />
              </Link>
              <p className="mt-3 text-[14px] leading-snug text-white/85 [text-shadow:0_1px_12px_rgb(0_0_0/0.3)]">
                Run every client, from the first hello to the final payment.
              </p>
              <a
                href="https://neuro.pizza/"
                target="_blank"
                rel="noopener"
                className="group mt-5 flex w-fit items-center gap-2.5 rounded-2xl border border-black/10 bg-white py-2 pr-3 pl-2 shadow-sm transition-shadow hover:shadow-md"
              >
                <span className="grid size-9 place-items-center rounded-xl bg-[#fff1eb]">
                  <img
                    src="/landing/neuro-pizza.svg"
                    alt=""
                    width={24}
                    height={24}
                    loading="lazy"
                  />
                </span>
                <span className="flex flex-col leading-tight text-[#222624]">
                  <span className="text-[11px] font-medium text-[#626965]">
                    Featured on
                  </span>
                  <span className="text-[15px] font-semibold tracking-tight">
                    neuro.pizza
                  </span>
                </span>
                <ArrowUpRight
                  aria-hidden
                  className="ml-2 size-4 text-[#626965] group-hover:text-[#e53935]"
                />
              </a>
            </div>
            {/* Mobile: link groups as frosted bento tiles, two across. */}
            <nav
              aria-label="Footer"
              className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:flex md:gap-14"
            >
              {COLS.map((c, i) => (
                <div
                  key={c.title}
                  className={`ql-foot-tile ${i === 2 ? "col-span-2 sm:col-span-1" : ""}`}
                >
                  <p className="text-[13px] font-semibold text-white">
                    {c.title}
                  </p>
                  <ul
                    className={`mt-2.5 grid gap-x-4 gap-y-2 ${i === 2 ? "grid-cols-2 sm:grid-cols-1" : ""}`}
                  >
                    {c.links.map(([label, href]) => (
                      <li key={href}>
                        <Link
                          href={href}
                          className="text-[14px] text-white/80 transition-colors hover:text-white [text-shadow:0_1px_10px_rgb(0_0_0/0.3)]"
                        >
                          {label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>
          <div className="flex flex-col items-center justify-between gap-2 border-t border-white/20 pt-5 text-[13px] text-white/75 sm:flex-row">
            <p>
              © {new Date().getFullYear()} Quicklee. Made in India for people
              who make things.
            </p>
            <p className="flex gap-4">
              <Link href="/privacy" className="hover:text-white">
                Privacy
              </Link>
              <Link href="/terms" className="hover:text-white">
                Terms
              </Link>
            </p>
          </div>
        </div>
      </div>
      {ocean && <Ocean />}
    </footer>
  );
}
