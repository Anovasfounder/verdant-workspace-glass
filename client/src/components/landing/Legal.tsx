import Link from "next/link";
import type { ReactNode } from "react";
import { Footer } from "./Footer";
import { Nav } from "./Hero";
import "./landing.css";

/**
 * The frame for /privacy and /terms: the landing's nav and footer around one readable column,
 * in the same type as everything else. Sections go in as plain h2 / p / ul (styled by .ql-legal).
 */
export function LegalPage({ title, updated, intro, children }: { title: string; updated: string; intro: ReactNode; children: ReactNode }) {
  return (
    <main className="ql">
      <Nav />
      <section className="ql-sheet relative z-[5] bg-[var(--l-sheet)]">
        <div className="ql-wrap pb-[clamp(72px,9vw,120px)] pt-[clamp(128px,14vw,180px)]">
          <div className="mx-auto max-w-[720px]">
            <p className="ql-eyebrow"><i />Legal</p>
            <h1 className="ql-h2 mt-5">{title}</h1>
            <p className="mt-3 text-[14px] text-[var(--l-soft)]">Last updated {updated}</p>
            <p className="ql-lead mt-6">{intro}</p>
            <nav aria-label="Legal pages" className="mt-8 flex gap-2">
              {([["Privacy", "/privacy"], ["Terms", "/terms"]] as const).map(([label, href]) => (
                <Link key={href} href={href} className="ql-ghost ql-ghost-light h-10 px-4 text-[14px]">{label}</Link>
              ))}
            </nav>
            <article className="ql-legal mt-6 border-t border-[var(--l-hair)] pt-2">{children}</article>
          </div>
        </div>
      </section>
      <Footer cta={false} />
    </main>
  );
}
