const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/**
 * Whole days from `from` until a "12 Dec"-style date. The sample data has no year, so the
 * nearest occurrence is used (a date ~6+ months back counts as next year's). Negative = past.
 * Returns null when the text isn't a "day month" date.
 */
export function daysUntil(dayMonth: string, from: Date = new Date()): number | null {
  const m = /^(\d{1,2})\s+([a-z]{3})/i.exec(dayMonth.trim());
  if (!m) return null;
  const month = MONTHS.indexOf(m[2]!.toLowerCase());
  if (month < 0) return null;
  const day = Number(m[1]);
  const start = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  let best: number | null = null;
  for (const y of [from.getFullYear() - 1, from.getFullYear(), from.getFullYear() + 1]) {
    const d = Math.round((Date.UTC(y, month, day) - start) / 86_400_000);
    if (best === null || Math.abs(d) < Math.abs(best)) best = d;
  }
  return best;
}

const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})/;

/** "2026-12-12" → "12 Dec" (the display format the portal uses). Empty for anything else. */
export function dayMonth(iso: string | null | undefined): string {
  const m = ISO_DAY.exec(iso ?? "");
  return m ? `${Number(m[3])} ${SHORT[Number(m[2]) - 1] ?? ""}`.trim() : "";
}

/** "2026-12-12" → "Dec 2026". */
export function monthYear(iso: string | null | undefined): string {
  const m = ISO_DAY.exec(iso ?? "");
  return m ? `${SHORT[Number(m[2]) - 1] ?? ""} ${m[1]}`.trim() : "";
}

/** A timestamp as "Just now", "5 min ago", "3 h ago", "Yesterday" or "12 Dec". */
export function timeAgo(when: string | Date, now: Date = new Date()): string {
  const t = typeof when === "string" ? new Date(when) : when;
  if (Number.isNaN(t.getTime())) return "";
  const mins = Math.floor((now.getTime() - t.getTime()) / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  if (mins < 24 * 60) return `${Math.floor(mins / 60)} h ago`;
  if (mins < 48 * 60) return "Yesterday";
  return dayMonth(t.toISOString());
}

/** Today's date as "2026-12-07" in local time. */
export const todayIso = (now: Date = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
