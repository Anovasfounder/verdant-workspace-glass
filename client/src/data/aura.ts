/**
 * Aura reads a document's sections into the parts of its pages: scope cards, a dated timeline and the
 * payment split. Pure functions (tested in src/test/aura-style.test.ts); drawn by AuraPaper.tsx.
 */
import type { PSection } from "./pipeline";

export type SectionRole = "timeline" | "payments" | "scope";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DATE = /\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\b(?:\s+(\d{4}))?/i;

/** Where a section goes: a payment split, a timeline, or a card under "What's included". */
export function sectionRole(s: PSection): SectionRole {
  const h = s.heading.toLowerCase();
  if (/pay|instal|billing|deposit|advance/.test(h)) return "payments";
  if (/timeline|schedule|milestone|dates|when/.test(h)) return "timeline";
  return "scope";
}

/** "Design · 30% · due 15 Oct" → { date: "15 Oct", label: "Design · 30%" }. No date → date "". */
export function timelineStep(item: string): { date: string; label: string } {
  const m = item.match(DATE);
  if (!m) return { date: "", label: item.trim() };
  const date = `${Number(m[1])} ${m[2]!.slice(0, 3)}`;
  const label = item.replace(m[0], "")
    .replace(/\b(due|by|on|from)\s*$/i, "").replace(/\b(due|by|on|from)\s*(·|$)/i, "$2")
    .split("·").map((x) => x.trim()).filter(Boolean).join(" · ")
    .replace(/\s+(due|by|on)$/i, "").trim();
  return { date, label: label || "Milestone" };
}

/** Day of the year for "15 Oct" (no year: only used to measure a span). */
function dayOf(date: string): number | null {
  const m = date.match(/^(\d{1,2}) (\w{3})/);
  if (!m) return null;
  const month = MONTHS.indexOf(m[2]!.toLowerCase());
  return month < 0 ? null : month * 30.44 + Number(m[1]);
}

/** Dated steps in date order (stable), undated ones after them. */
export function inOrder<T extends { date: string }>(steps: T[]): T[] {
  return steps.map((s, i) => ({ s, i, d: s.date ? dayOf(s.date) : null }))
    .sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9) || a.i - b.i).map((x) => x.s);
}

/** Weeks from the first to the last date ("6" in "6 WEEKS TO DELIVERY"), or null when it can't be told. */
export function spanWeeks(dates: string[]): number | null {
  const days = dates.map(dayOf).filter((x): x is number => x !== null);
  if (days.length < 2) return null;
  const span = Math.max(...days) - Math.min(...days);
  if (span < 7 || span > 300) return null;
  return Math.round(span / 7);
}

export interface SplitPart { name: string; amount: number | null; share: number | null; due: string }

/** "Design · 30% · ₹15,254 · due 15 Oct" → name, amount, share, due. The amount is worked out from the share when missing. */
export function splitPart(item: string, total: number): SplitPart | null {
  const parts = item.split(/·|—|-(?=\s)|:/).map((x) => x.trim()).filter(Boolean);
  if (!parts.length) return null;
  const money = item.match(/(?:₹|rs\.?\s*|inr\s*)([\d,]+(?:\.\d+)?)/i);
  const pct = item.match(/(\d{1,3}(?:\.\d+)?)\s*%/);
  const share = pct ? Number(pct[1]) : null;
  const amount = money ? Number(money[1]!.replace(/,/g, "")) : share !== null && total > 0 ? Math.round((total * share) / 100) : null;
  if (amount === null && share === null) return null;
  const due = item.match(DATE);
  const strip = (p: string) => p.replace(DATE, "").replace(/(?:₹|rs\.?\s*|inr\s*)[\d,]+(?:\.\d+)?/gi, "").replace(/\d{1,3}(?:\.\d+)?\s*%/g, "").replace(/\b(due|by)\s*$/i, "").trim();
  const bare = parts.map(strip).find(Boolean) ?? "Payment";
  const name = bare.charAt(0).toUpperCase() + bare.slice(1);
  return { name, amount, share, due: due ? `${Number(due[1])} ${due[2]!.slice(0, 3)}` : "" };
}

/** Days between two ISO dates ("14 days" under Valid until). */
export function daysBetween(from: string, to: string): number {
  return Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000));
}

/**
 * About how many lines page 2 would hold. A short story (no timeline, little text) goes on the price
 * page instead, so a one-point proposal isn't a mostly empty sheet.
 */
export function storyLines(intro: string, cards: { items: string[] }[]): number {
  const introLines = intro.trim() ? 3 + Math.ceil(intro.trim().length / 85) : 0;
  const cardLines = cards.length ? 3 + cards.reduce((n, c) => n + 2 + c.items.length, 0) : 0;
  return introLines + cardLines;
}

/** About how many lines the price page holds already (price, split, terms, "Ready to start?", signatures). */
export function priceLines(o: { lines: number; gst: boolean; split: number; terms: string; cta: boolean; signs: boolean }): number {
  return (o.lines || o.split ? 5 + o.lines + (o.gst ? 1 : 0) + 4 + (o.split ? 4 : 0) : 0)
    + (o.terms.trim() ? 2 + Math.ceil(o.terms.length / 110) : 0) + (o.cta ? 4 : 0) + (o.signs ? 4 : 0);
}

/** One A4 sheet holds about this many of those lines when the story shares the price page (tighter spacing). */
export const SHEET_LINES = 40; // a first guess only: AuraPaper measures the sheet and splits it if it runs over
