// Streaks and revenue badges for workspace users (never clients).
// - Streak: days in a row the person opened their workspace. Shown as a flame that grows and
//   changes colour at each milestone.
// - Badge: a medal for last month's revenue (what clients paid), pinned to the avatar.
// Pure functions only; the store lives in lib/streak.ts. Tested in src/test/rewards.test.ts.

/** Browser storage key for the visit log (lib/streak.ts). */
export const streakKey = "verdant-streak:v1";

/** A local calendar day as "YYYY-MM-DD". */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

/** Adds today to the visit log (sorted, unique, the last 400 days kept). */
export function recordDay(days: readonly string[], today: Date): string[] {
  const k = dayKey(today);
  if (days.includes(k)) return [...days];
  return [...days, k].sort().slice(-400);
}

/** Days in a row up to today. A streak that ended yesterday is still alive until today ends. */
export function currentStreak(days: readonly string[], today: Date): number {
  const set = new Set(days);
  let d = set.has(dayKey(today)) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(dayKey(d))) { n++; d = addDays(d, -1); }
  return n;
}

/** The longest run of consecutive days in the log. */
export function bestStreak(days: readonly string[]): number {
  const sorted = [...new Set(days)].sort();
  let best = 0, run = 0, prev = "";
  for (const k of sorted) {
    const [y = 0, m = 1, d = 1] = k.split("-").map(Number);
    run = prev && dayKey(addDays(new Date(y, m - 1, d), -1)) === prev ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}

/** The last 7 days ending today, oldest first: which ones you showed up. */
export function lastWeek(days: readonly string[], today: Date): { key: string; label: string; on: boolean; today: boolean }[] {
  const set = new Set(days);
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i - 6);
    return { key: dayKey(d), label: d.toLocaleDateString("en-IN", { weekday: "narrow" }), on: set.has(dayKey(d)), today: i === 6 };
  });
}

/** A log of `n` consecutive days ending today (sample data). */
export function sampleDays(n: number, today = new Date()): string[] {
  return Array.from({ length: n }, (_, i) => dayKey(addDays(today, i - n + 1)));
}

/* ---------- Flames ---------- */

export type FlameStage = 0 | 1 | 2 | 3 | 4 | 5;
export interface FlameLook {
  stage: FlameStage;
  /** Streak length where this look starts. */
  min: number;
  name: string;
  /** Outer flame: base, middle, tip. Inner flame: light, deep. */
  outer: [string, string, string];
  inner: [string, string];
}
export const flames: FlameLook[] = [
  { stage: 0, min: 1, name: "Spark", outer: ["#FFE45C", "#FF8A3B", "#FF4FA3"], inner: ["#FFFBE0", "#FFC93C"] },
  { stage: 1, min: 3, name: "Kindle", outer: ["#FFDD4F", "#FF6F45", "#FF3FB0"], inner: ["#FFF8D2", "#FFB52E"] },
  { stage: 2, min: 7, name: "Blaze", outer: ["#FFD84A", "#FF5A55", "#F533B8"], inner: ["#FFF6C8", "#FFB22B"] },
  { stage: 3, min: 14, name: "Wildfire", outer: ["#FFCF45", "#FF4A62", "#E02CC4"], inner: ["#FFF2BD", "#FF9F2E"] },
  { stage: 4, min: 30, name: "Blue flame", outer: ["#9FF0FF", "#6A6CFF", "#B347F5"], inner: ["#F1FCFF", "#87D4FF"] },
  { stage: 5, min: 100, name: "Aurora", outer: ["#C6FFE6", "#26D9B2", "#14A9C8"], inner: ["#F2FFF9", "#86F7D3"] },
];
export const flameFor = (streak: number): FlameLook => [...flames].reverse().find((f) => streak >= f.min) ?? flames[0]!;
/** The next flame to reach, or null at the top. */
export const nextFlame = (streak: number): FlameLook | null => flames.find((f) => f.min > streak) ?? null;
/** Days that earn a celebration when you reach them. */
export const streakMilestones = [3, 7, 14, 30, 50, 100, 200, 365];

/* ---------- Revenue badges ---------- */

export type TierId = "silver" | "jade" | "gold" | "sapphire" | "amethyst" | "sunfire";
export interface Tier {
  id: TierId;
  name: string;
  /** Monthly revenue (₹) where it starts. */
  min: number;
  /** Rim (light, deep), face (light, deep), centre (light, deep), ribbon (light, deep). */
  rim: [string, string]; face: [string, string]; core: [string, string]; ribbon?: [string, string];
  /** Glow and rays behind, sparkles around, two ribbon tails. */
  glow?: string; sparkles?: boolean; tails?: 1 | 2;
}
export const tiers: Tier[] = [
  { id: "silver", name: "Silver", min: 1, rim: ["#E4E6F2", "#9FA4C2"], face: ["#B9BDD6", "#7F84A6"], core: ["#A3A8C6", "#6B7092"] },
  { id: "jade", name: "Jade", min: 25_000, rim: ["#9CF5C9", "#1FB487"], face: ["#3FDDA0", "#13A27F"], core: ["#2FCB91", "#0E8C6E"] },
  { id: "gold", name: "Gold", min: 50_000, rim: ["#FFE27A", "#F5A524"], face: ["#FFC94D", "#F58A2A"], core: ["#FF9F43", "#F0602E"], ribbon: ["#FFF1B8", "#FFC23D"], tails: 1 },
  { id: "sapphire", name: "Sapphire", min: 100_000, rim: ["#7FE3FF", "#2B63F0"], face: ["#3E9BFF", "#2140D8"], core: ["#2E7BFF", "#1B33C4"], ribbon: ["#D8F6FF", "#7FD3F5"], glow: "#3C7BFF", tails: 1 },
  { id: "amethyst", name: "Amethyst", min: 250_000, rim: ["#C49BFF", "#7A2FF0"], face: ["#A061FF", "#6A1FE0"], core: ["#A03DF5", "#5B17C9"], ribbon: ["#EBDDFF", "#B48CFF"], glow: "#8B4DFF", sparkles: true, tails: 1 },
  { id: "sunfire", name: "Sunfire", min: 500_000, rim: ["#FFD36B", "#FF7A1A"], face: ["#FF5CA8", "#B23CFF"], core: ["#FF8A2B", "#E0249A"], ribbon: ["#FF7FC4", "#9A3DFF"], glow: "#FF5A9E", sparkles: true, tails: 2 },
];
/** The badge for a month's revenue, or null before the first payment. */
export const tierFor = (mrr: number): Tier | null => [...tiers].reverse().find((t) => mrr >= t.min) ?? null;
/** The next badge up, or null at the top. */
export const nextTier = (mrr: number): Tier | null => tiers.find((t) => t.min > mrr) ?? null;
/** 0…1 along the way from this badge to the next. */
export function tierProgress(mrr: number): number {
  const cur = tierFor(mrr), next = nextTier(mrr);
  if (!next) return 1;
  const from = cur?.min ?? 0;
  return Math.max(0, Math.min(1, (mrr - from) / (next.min - from)));
}
/** Last month's revenue from the Money series (the most recent full month). */
export const monthlyRevenue = (series: readonly number[]): number => series.at(-1) ?? 0;
/** "₹50k", "₹1L", "₹2.5L" for tier thresholds. */
export function tierAmount(n: number): string {
  if (n >= 100_000) return `₹${+(n / 100_000).toFixed(1)}L`;
  if (n >= 1000) return `₹${Math.round(n / 1000)}k`;
  return `₹${n}`;
}
