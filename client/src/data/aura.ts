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

/** How Aura speaks for each kind of paper: cover words, headings, how sections are drawn and the closing ask. */
export interface AuraVoice {
  cover: [string, string];
  /** Kicker and heading over the intro. */
  intro: [string, string];
  /** Kicker and heading over the sections; `clauses` draws them as a numbered agreement, `cards` as boxes. */
  scope: [string, string];
  layout: "cards" | "clauses";
  /** Kicker and heading over the price. */
  price: [string, string];
  /** The closing ask while it still waits for the client: [thin, bold, line under it]. */
  close: [string, string, string] | null;
  /** The cover's first fact. */
  party: string;
}

const base: AuraVoice = {
  cover: ["Project", "Proposal"], intro: ["Overview", "The goal"], scope: ["Scope", "What's included"], layout: "cards",
  price: ["Investment", "The price"], close: ["Ready to", "start?", "Accept online to get started."], party: "Prepared for",
};

const voices: Record<string, Partial<AuraVoice>> = {
  proposal: {},
  quote: { cover: ["Price", "Quotation"], intro: ["Overview", "The brief"], price: ["Estimate", "The quote"] },
  contract: { cover: ["Service", "Agreement"], intro: ["Overview", "The agreement"], scope: ["Clauses", "What we agree"], layout: "clauses", price: ["Fees", "The fee"], close: ["Ready to", "sign?", "Sign online to make it official."] },
  sow: { layout: "cards", cover: ["Scope", "of work"], intro: ["Overview", "The project"], scope: ["Scope", "What's in scope"], price: ["Fees", "The fee"], close: ["Ready to", "sign?", "Sign online to lock the scope."] },
  nda: { cover: ["Non-disclosure", "Agreement"], intro: ["Purpose", "What stays private"], scope: ["Clauses", "What we agree"], layout: "clauses", close: ["Ready to", "sign?", "Sign online; both sides keep a copy."] },
  change: { layout: "cards", cover: ["Change", "Request"], intro: ["Overview", "The change"], scope: ["Scope", "What changes"], price: ["Cost", "The extra cost"], close: ["Ready to", "approve?", "Sign online to add it to the project."] },
  retainer: { cover: ["Retainer", "Agreement"], intro: ["Overview", "The arrangement"], scope: ["Scope", "What's covered"], layout: "clauses", price: ["Fees", "Every month"], close: ["Ready to", "sign?", "Sign online to start the retainer."] },
  brief: { layout: "cards", cover: ["Onboarding", "Brief"], intro: ["Overview", "Getting started"], scope: ["Checklist", "What we need"], close: null },
  handover: { layout: "cards", cover: ["Handover", "Note"], intro: ["Overview", "Delivered"], scope: ["Handover", "What you get"], close: ["Happy with", "everything?", "Sign off online to close the project."] },
  invoice: { cover: ["", "Invoice"], intro: ["Note", "About this invoice"], scope: ["Details", "What it covers"], price: ["Amount", "Amount due"], close: ["Ready to", "pay?", ""], party: "Billed to" },
  receipt: { cover: ["Payment", "Receipt"], intro: ["Note", "About this payment"], scope: ["Details", "What it covers"], price: ["Payment", "Received"], close: null, party: "Received from" },
};

/** The voice for a paper: its tool first ("sow"), else its kind ("contract"). */
export function auraVoice(kind: string, tool?: string): AuraVoice {
  return { ...base, ...(voices[kind] ?? {}), ...(tool ? voices[tool] ?? {} : {}) };
}

/** The poster styles (Horizon, Mono, Kite) share Aura's pages; only the cover, type and art differ. */
export type PosterLook = "aura" | "horizon" | "mono" | "kite";
export const POSTER_LOOKS: readonly PosterLook[] = ["aura", "horizon", "mono", "kite"];
export function posterLook(t: string | undefined): PosterLook | null {
  return POSTER_LOOKS.includes(t as PosterLook) ? (t as PosterLook) : null;
}

/**
 * Cover statements for each paper. `horizon`: "From an *idea*" over "To a *launch*" (thin, accent,
 * thin, accent). `kite`: "Ready to" over "*take off.*" (plain, accent). Mono uses the paper's own title.
 */
export interface PosterWords { horizon: [string, string, string, string]; kite: [string, string] }
const posterBase: PosterWords = { horizon: ["From an", "idea", "To a", "launch"], kite: ["Ready to", "take off."] };
const posters: Record<string, Partial<PosterWords>> = {
  proposal: {},
  quote: { horizon: ["From a", "brief", "To a", "price"], kite: ["Clear numbers,", "ready to fly."] },
  contract: { horizon: ["From a", "handshake", "To an", "agreement"], kite: ["An agreement", "built to fly."] },
  sow: { horizon: ["From the", "plan", "To the", "work"], kite: ["Every step,", "mapped out."] },
  nda: { horizon: ["From an", "idea", "To a", "secret kept"], kite: ["Kept between", "us two."] },
  change: { horizon: ["From a", "change", "To a", "new plan"], kite: ["A new heading,", "same sky."] },
  retainer: { horizon: ["From one", "month", "To many", "more"], kite: ["Steady winds,", "every month."] },
  brief: { horizon: ["From a", "thought", "To a", "brief"], kite: ["Where we're", "headed."] },
  handover: { horizon: ["From the", "work", "To your", "hands"], kite: ["Yours to", "fly now."] },
  invoice: { horizon: ["From the", "work", "To the", "invoice"], kite: ["Thank you for", "flying with us."] },
  receipt: { horizon: ["From", "payment", "To", "thanks"], kite: ["Paid in full.", "Thank you."] },
};
export function posterWords(kind: string, tool?: string): PosterWords {
  return { ...posterBase, ...(posters[kind] ?? {}), ...(tool ? posters[tool] ?? {} : {}) };
}
