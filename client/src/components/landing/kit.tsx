"use client";

import { motion, type MotionStyle } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Lee, Wordmark } from "@/components/brand/Brand";

export const EASE = [0.22, 1, 0.36, 1] as const;

/** The signature button: frosted glass, grain and a light Spark → Mint wash, a glossy rim with a flare that travels round it, and a glass arrow chip. */
export function CtaButton({ href = "/signup", children = "Start free", small = false, className = "" }: { href?: string; children?: ReactNode; small?: boolean; className?: string }) {
  return (
    <Link href={href} className={`ql-cta ${small ? "ql-cta-sm" : ""} ${className}`}>
      <span className="ql-cta-glass" aria-hidden />
      <span className="ql-cta-flare" aria-hidden><b><i /></b></span>
      <span className="ql-cta-rim" aria-hidden><i /></span>
      <span>{children}</span>
      <span className="ql-cta-dot" aria-hidden><ArrowUpRight className={small ? "h-4 w-4" : "h-[18px] w-[18px]"} /></span>
    </Link>
  );
}

/**
 * Lee and the pixel wordmark set side by side on one optical centre line. The wordmark's box
 * includes the q's descender, so it is nudged up until the x-height sits level with Lee's body.
 */
export function Brand({ size = 30, tone = "light", still = false }: { size?: number; tone?: "light" | "dark"; still?: boolean }) {
  return (
    <span className="inline-flex items-center gap-[0.28em]" style={{ fontSize: size }}>
      <Lee mood="idle" size={size} flat still={still} />
      <Wordmark height={Math.round(size * 0.62)} tone={tone} className="relative top-[0.025em]" />
    </span>
  );
}

export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`ql-eyebrow ${className}`}><i aria-hidden />{children}</span>;
}

/** Fades and rises once when it scrolls into view. */
export function Reveal({ children, delay = 0, y = 20, className = "", style, as = "div" }: { children: ReactNode; delay?: number; y?: number; className?: string; style?: CSSProperties; as?: "div" | "li" | "section" }) {
  const C = motion[as];
  return (
    <C className={className} style={(style ?? {}) as MotionStyle} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 0.85, ease: EASE, delay }}>
      {children}
    </C>
  );
}

/** Eyebrow, a title whose accent phrase is in sky type (script filled with clouds) and one line under it. */
export function SectionHead({ eyebrow, title, accent, lead, center = false, className = "" }:
  { eyebrow?: string; title: ReactNode; accent?: ReactNode; lead?: ReactNode; center?: boolean; className?: string }) {
  return (
    <div className={`flex flex-col gap-5 ${center ? "items-center text-center" : "items-start"} ${className}`}>
      {eyebrow && <Reveal><Eyebrow>{eyebrow}</Eyebrow></Reveal>}
      <Reveal delay={0.05}>
        <h2 className="ql-h2 max-w-[18ch]">
          {title}{accent && <> <span className="sky-type">{accent}</span></>}
        </h2>
      </Reveal>
      {lead && <Reveal delay={0.1}><p className={`ql-lead max-w-[46ch] ${center ? "mx-auto" : ""}`}>{lead}</p></Reveal>}
    </div>
  );
}
