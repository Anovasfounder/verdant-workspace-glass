// Coupon and affiliate rules shared by the server, the screens and the tests
// (drizzle/0046_coupons_affiliates.sql keeps the same limits).

export type CouponKind = "percent" | "amount";
export interface CouponTerms { code: string; kind: CouponKind; value: number }

/** Codes are 3–24 letters or digits, stored in capitals. */
export const COUPON_RE = /^[A-Z0-9]{3,24}$/;
export const cleanCoupon = (s: string) => s.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 24);

/** Razorpay won't take an order under ₹1, so a coupon never brings a price below that. */
export const MIN_CHARGE = 100;

/** The price after the coupon, in paise. */
export function discounted(amount: number, c: Pick<CouponTerms, "kind" | "value">) {
  const off = c.kind === "percent" ? Math.round((amount * Math.min(90, Math.max(0, c.value))) / 100) : Math.max(0, c.value);
  return Math.max(Math.min(MIN_CHARGE, amount), amount - off);
}

export const couponLabel = (c: Pick<CouponTerms, "kind" | "value">) =>
  c.kind === "percent" ? `${c.value}% off` : `₹${(c.value / 100).toLocaleString("en-IN")} off`;

/** What a refusal from app.coupon_check means, in plain words. */
export function couponError(message: string) {
  const why = /coupon:([a-z]+)/.exec(message)?.[1];
  return ({
    missing: "That code doesn't exist. Check the spelling.",
    off: "That code has been switched off.",
    expired: "That code has expired.",
    used: "That code has been fully used.",
    plan: "That code doesn't work for this plan.",
    again: "You've already used that code.",
    owner: "Only the workspace owner can use a code.",
  } as Record<string, string>)[why ?? ""] ?? "Couldn't check that code. Try again.";
}

/* ---------------- affiliates ---------------- */

/** Referral codes in /go/<code>: lower-case letters, digits and dashes. */
export const REF_RE = /^[a-z0-9][a-z0-9-]{2,31}$/;
export const cleanRef = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 32);
/** The cookie a /go/<code> visit leaves for 30 days (first link wins). */
export const REF_COOKIE = "ql_ref";
export const REF_DAYS = 30;
/** An affiliate's signed-in browser (httpOnly; the database keeps its SHA-256). */
export const PARTNER_COOKIE = "ql_partner";
/** Smallest withdrawal, in paise. Commission can be withdrawn 7 days after the payment. */
export const MIN_PAYOUT = 50_000;
export const HOLD_DAYS = 7;

export type PayoutMethod = { method: "upi"; upi: string } | { method: "bank"; name: string; account: string; ifsc: string };
export const UPI_RE = /^[A-Za-z0-9._-]{2,64}@[A-Za-z0-9.-]{2,64}$/;
export const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const ACCOUNT_RE = /^[0-9]{6,20}$/;

/** A payout method as the partner typed it, cleaned and checked; null if it isn't usable. */
export function payoutMethod(m: { method: string; upi?: string | undefined; name?: string | undefined; account?: string | undefined; ifsc?: string | undefined }): PayoutMethod | null {
  if (m.method === "upi") {
    const upi = (m.upi ?? "").trim();
    return UPI_RE.test(upi) ? { method: "upi", upi } : null;
  }
  if (m.method === "bank") {
    const name = (m.name ?? "").trim().replace(/\s+/g, " ");
    const account = (m.account ?? "").replace(/\s/g, "");
    const ifsc = (m.ifsc ?? "").trim().toUpperCase();
    return name.length >= 2 && name.length <= 80 && ACCOUNT_RE.test(account) && IFSC_RE.test(ifsc) ? { method: "bank", name, account, ifsc } : null;
  }
  return null;
}

/** "UPI riya@okaxis" or "Bank ••••1234 · HDFC0001234 · Riya K". */
export function methodLabel(m: PayoutMethod, full = false) {
  if (m.method === "upi") return `UPI ${m.upi}`;
  return `Bank ${full ? m.account : `••••${m.account.slice(-4)}`} · ${m.ifsc} · ${m.name}`;
}

export function payoutError(message: string) {
  const why = /(payout|partner):([a-z]+)/.exec(message)?.[2];
  return ({
    open: "You already have a request waiting. You can ask again once it's paid.",
    min: "The smallest withdrawal is ₹500.",
    balance: "That's more than you can withdraw right now.",
    method: "Check your payout details.",
    signin: "This browser isn't signed in any more.",
  } as Record<string, string>)[why ?? ""] ?? "Couldn't send the request. Try again.";
}

export const rupeesOf = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
