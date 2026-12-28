import Link from "next/link";
import type { ReactNode } from "react";
import { Footer } from "./Footer";
import { Nav } from "./Hero";
import { LegalContents } from "./LegalContents";
import "./landing.css";

const PAGES = {
  privacy: ["Privacy", "/privacy", "/landing/green-hills.webp"],
  terms: ["Terms", "/terms", "/landing/meadow-clouds.webp"],
  refunds: ["Refunds", "/refunds", "/landing/green-hills.webp"],
  contact: ["Contact", "/contact", "/landing/meadow-clouds.webp"],
} as const;
export type LegalId = keyof typeof PAGES;

/**
 * The frame for /privacy, /terms, /refunds and /contact, laid out like an editorial page: a full-width landscape
 * (toned to pastel and woven with a fine texture of tiny letters, .ql-legal-art), then the title on
 * the left and the short version + page switch on the right, a strip that jumps to each section,
 * and the text in one readable column. Sections go in as plain h2 / p / ul (styled by .ql-legal).
 */
export function LegalPage({
  page,
  art = "/landing/meadow-clouds.webp",
  title,
  updated,
  intro,
  children,
}: {
  /** Which legal page this is; leave out for a help page (all four then show as links). */
  page?: LegalId;
  /** The landscape, when there's no `page`. */
  art?: string;
  title: string;
  updated: string;
  intro: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="ql">
      <Nav />
      <section className="ql-sheet relative z-[5] bg-[var(--l-sheet)] pt-[clamp(92px,9vw,108px)]">
        <figure aria-hidden className="ql-legal-art">
          <img
            src={page ? PAGES[page][2] : art}
            alt=""
            decoding="async"
            fetchPriority="high"
          />
        </figure>

        <div className="ql-wrap">
          <header className="grid gap-8 pb-[clamp(36px,5vw,64px)] pt-[clamp(36px,5vw,60px)] md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:items-start">
            <h1 className="ql-legal-title">{title}</h1>
            <div className="md:max-w-[360px] md:justify-self-end">
              <p className="text-[15px] leading-[1.55] text-[var(--l-mute)]">
                {intro}
              </p>
              <p className="mt-2 text-[13px] text-[var(--l-soft)]">
                Last updated {updated}
              </p>
              <nav aria-label="Legal pages" className="mt-5 flex flex-wrap gap-2">
                {Object.entries(PAGES).map(([id, [label, href]]) =>
                  id === page ? (
                    <span key={id} aria-current="page" className="ql-legal-on">
                      {label}
                    </span>
                  ) : (
                    <Link
                      key={id}
                      href={href}
                      className="ql-ghost ql-ghost-light !h-10 !px-4 !text-[14px]"
                    >
                      {label}
                    </Link>
                  ),
                )}
              </nav>
            </div>
          </header>
        </div>

        <LegalContents />

        <div className="ql-wrap pb-[clamp(72px,9vw,120px)]">
          <article
            id="legal-text"
            className="ql-legal mx-auto max-w-[720px] pt-2"
          >
            {children}
          </article>
        </div>
      </section>
      <Footer cta={false} />
    </main>
  );
}
