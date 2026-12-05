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
