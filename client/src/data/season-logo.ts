// The logo's seasonal clothes, by India time, every year. Outside these days the logo is the normal one.
// To change the days, edit SPANS. Drawing: components/brand/SeasonLogo.tsx.
export type LogoSeason = "christmas" | "newyear";

// First moment on, first moment off again. A span that ends on an earlier date runs into the next year.
const SPANS: readonly [LogoSeason, string, string][] = [
  ["christmas", "12-25", "12-27"],
  ["newyear", "12-27", "01-03"],
];

const start = (year: number, day: string) =>
  Date.parse(`${year}-${day}T00:00:00+05:30`);

const spans = (now: number) => {
  const y = new Date(now).getUTCFullYear();
  return [y - 1, y, y + 1].flatMap((year) =>
    SPANS.map(([season, from, until]) => ({
      season,
      from: start(year, from),
      until: start(until < from ? year + 1 : year, until),
    })),
  );
};

export function logoSeason(now = Date.now()): LogoSeason | null {
  return spans(now).find((s) => now >= s.from && now < s.until)?.season ?? null;
}

/** Milliseconds until the logo next changes. */
export function nextLogoChange(now = Date.now()) {
  const times = spans(now).flatMap((s) => [s.from, s.until]);
  return Math.min(...times.filter((t) => t > now)) - now;
}
