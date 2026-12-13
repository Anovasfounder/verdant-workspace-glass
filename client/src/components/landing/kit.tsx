"use client";

import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export const EASE = [0.22, 1, 0.36, 1] as const;

/** The signature button: frosted glass, grain and the Spark → Mint green, with a glass arrow chip. */
export function CtaButton({ href = "/signup", children = "Start free", small = false, className = "" }: { href?: string; children?: ReactNode; small?: boolean; className?: string }) {
  return (
    <Link href={href} className={`ql-cta ${small ? "ql-cta-sm" : ""} ${className}`}>
      <span>{children}</span>
      <span className="ql-cta-dot" aria-hidden><ArrowUpRight className={small ? "h-4 w-4" : "h-[18px] w-[18px]"} /></span>
    </Link>
  );
}

export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`ql-eyebrow ${className}`}><i aria-hidden />{children}</span>;
}

/** Fades and rises once when it scrolls into view. */
export function Reveal({ children, delay = 0, y = 24, className = "", as = "div" }: { children: ReactNode; delay?: number; y?: number; className?: string; as?: "div" | "li" | "section" }) {
  const C = motion[as];
  return (
    <C className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 0.9, ease: EASE, delay }}>
      {children}
    </C>
  );
}

/** Eyebrow, a bold two-part title (second part in the serif italic) and one line under it. */
export function SectionHead({ eyebrow, title, accent, lead, center = false, dark = false, className = "" }:
  { eyebrow?: string; title: ReactNode; accent?: ReactNode; lead?: ReactNode; center?: boolean; dark?: boolean; className?: string }) {
  return (
    <div className={`flex flex-col gap-6 ${center ? "items-center text-center" : "items-start"} ${className}`}>
      {eyebrow && <Reveal><Eyebrow className={dark ? "!bg-white/10 !text-white ![box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.14)]" : ""}>{eyebrow}</Eyebrow></Reveal>}
      <Reveal delay={0.05}>
        <h2 className={`ql-h2 max-w-[16ch] ${dark ? "text-white" : ""}`}>
          {title}{accent && <> <span className="ql-serif">{accent}</span></>}
        </h2>
      </Reveal>
      {lead && <Reveal delay={0.1}><p className={`ql-lead max-w-[44ch] ${dark ? "!text-white/60" : ""}`}>{lead}</p></Reveal>}
    </div>
  );
}
