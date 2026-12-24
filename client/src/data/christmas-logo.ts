// The Christmas logo: 25 and 26 December, India time, every year. Outside these days the logo is the normal one.
// To change the days, edit FROM and UNTIL. Drawing: components/brand/Santa.tsx.
const FROM = "12-25T00:00:00+05:30";
const UNTIL = "12-27T00:00:00+05:30"; // the first moment it is off again

const span = (now: number) => {
  const year = new Date(now).getUTCFullYear();
  return [
    Date.parse(`${year}-${FROM}`),
    Date.parse(`${year}-${UNTIL}`),
  ] as const;
};

export function christmasLogo(now = Date.now()) {
  const [from, until] = span(now);
  return now >= from && now < until;
}

/** Milliseconds until the logo next changes this year, or null when it won't. */
export function nextLogoChange(now = Date.now()) {
  const next = span(now).find((t) => t > now);
  return next === undefined ? null : next - now;
}
