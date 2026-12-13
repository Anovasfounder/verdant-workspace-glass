// The quick-dock GST calculator: add GST to a price, or take it out of a price that includes it,
// and split it the way the invoice will (CGST + SGST inside a state, IGST across states).

export const gstRates = [0.05, 0.12, 0.18, 0.28] as const;
export type GstDirection = "add" | "remove";
export type GstSupply = "intra" | "inter";

const paise = (n: number) => Math.round(n * 100) / 100;

/** Before-GST price, the GST on it and the total, from the amount typed in either direction. */
export function gstCalc(amount: number, rate: number, direction: GstDirection) {
  const a = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const base = direction === "add" ? paise(a) : paise(a / (1 + rate));
  const total = direction === "add" ? paise(a * (1 + rate)) : paise(a);
  return { base, gst: paise(total - base), total };
}

/** How the GST shows on the invoice: two equal halves inside a state, one IGST line across states. */
export function gstLines(gst: number, rate: number, supply: GstSupply): { label: string; amount: number }[] {
  const pct = (r: number) => `${+(r * 100).toFixed(1)}%`;
  if (supply === "inter") return [{ label: `IGST ${pct(rate)}`, amount: gst }];
  const half = paise(gst / 2);
  return [{ label: `CGST ${pct(rate / 2)}`, amount: half }, { label: `SGST ${pct(rate / 2)}`, amount: paise(gst - half) }];
}

/** Digits and one decimal point, two decimals at most: what the amount field accepts. */
export const cleanAmount = (s: string) => {
  const [whole = "", ...rest] = s.replace(/[^\d.]/g, "").split(".");
  return rest.length ? `${whole}.${rest.join("").slice(0, 2)}` : whole;
};
