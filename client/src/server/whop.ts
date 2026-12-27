import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Whop: a second checkout beside Razorpay, for buyers paying from outside India (international
 * cards, Apple Pay and the rest Whop offers). Same plans, same prices, worked out on the server.
 *
 * Each checkout is a Whop checkout configuration with its own one-time variant (`plan_…`) at the
 * price charged, so the purchase is stored as `whop_<variant id without "plan_">` and its payments
 * are found by that variant. Whop is the source of truth, like Razorpay: the return page and the
 * webhook (`/api/whop/webhook`, event payment.succeeded) both read the payment back from Whop.
 *
 * Env: WHOP_API_KEY (company API key with checkout_configuration:create, plan:create,
 * access_pass:create, payment:basic:read), WHOP_COMPANY_ID (`biz_…`), WHOP_WEBHOOK_SECRET (`ws_…`),
 * optional WHOP_PRODUCT_ID (`prod_…`, the product the variants sit under), WHOP_SANDBOX=1 for
 * Whop's sandbox. Sandbox purchases are test rows, so Whop is offered only while it matches the
 * Razorpay keys (test with test, live with live).
 */

export interface WhopKeys { key: string; company: string; product: string | null; sandbox: boolean }

export function whop(): WhopKeys | null {
  const key = process.env["WHOP_API_KEY"]?.trim(), company = process.env["WHOP_COMPANY_ID"]?.trim();
  if (!key || !company || !/^biz_[A-Za-z0-9]+$/.test(company)) return null;
  const product = process.env["WHOP_PRODUCT_ID"]?.trim();
  return { key, company, product: product && /^prod_[A-Za-z0-9]+$/.test(product) ? product : null, sandbox: process.env["WHOP_SANDBOX"]?.trim() === "1" };
}

const base = (k: WhopKeys) => process.env["WHOP_BASE_URL"] || (k.sandbox ? "https://sandbox-api.whop.com/api/v1" : "https://api.whop.com/api/v1");

export async function whopApi<T>(path: string, body?: unknown): Promise<T> {
  const k = whop();
  if (!k) throw new Error("Whop isn't set up");
  const r = await fetch(`${base(k)}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { Authorization: `Bearer ${k.key}`, Accept: "application/json", ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`whop ${r.status} ${path.split("?")[0]}: ${text.slice(0, 160)}`);
  return JSON.parse(text) as T;
}

/* ---------------- purchase ids ---------------- */

const VARIANT = /^plan_[A-Za-z0-9]{1,60}$/;
export const purchaseOfVariant = (variant: string) => (VARIANT.test(variant) ? `whop_${variant.slice(5)}` : null);
export const variantOfPurchase = (id: string) => (/^whop_[A-Za-z0-9]{1,60}$/.test(id) ? `plan_${id.slice(5)}` : null);

/* ---------------- money ---------------- */

// Whop's API has two shapes for a payment: money as {amount: "799.00", currency} objects with
// `variant_id` (current), or plain numbers in major units with `currency` and `plan: {id}` (older).
// `readPayment` accepts both and keeps only what Quicklee needs.
export interface WhopPaid { id: string; status: string; at: number; variant: string | null; paise: number | null; refunded: boolean }

const majorToPaise = (v: unknown, currency: unknown): number | null => {
  if (String(currency ?? "").toLowerCase() !== "inr") return null;
  const s = typeof v === "number" ? v.toFixed(2) : typeof v === "string" ? v : null;
  if (!s || !/^\d+(\.\d{1,4})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  return Number(whole) * 100 + Number((frac + "00").slice(0, 2));
};
/** Paise for an INR amount, from a Money object or a number with its currency; null otherwise. */
export function paiseOf(v: unknown, currency?: unknown): number | null {
  if (v && typeof v === "object") { const m = v as Record<string, unknown>; return majorToPaise(m["amount"], m["currency"]); }
  return majorToPaise(v, currency);
}

export function readPayment(raw: unknown): WhopPaid | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  const id = typeof p["id"] === "string" && /^pay_[A-Za-z0-9]{1,60}$/.test(p["id"]) ? p["id"] : null;
  if (!id) return null;
  const plan = p["plan"] && typeof p["plan"] === "object" ? (p["plan"] as Record<string, unknown>)["id"] : null;
  // Current API: the variant sits on each line item (line_items[].variant_id); older shapes had it on top.
  const items = Array.isArray(p["line_items"]) ? (p["line_items"] as unknown[]) : [];
  const fromItem = items.map((i) => (i && typeof i === "object" ? (i as Record<string, unknown>)["variant_id"] : null)).find((v): v is string => typeof v === "string");
  const variant = typeof p["variant_id"] === "string" ? p["variant_id"] : fromItem ?? (typeof plan === "string" ? plan : null);
  const cur = p["currency"];
  const paise = paiseOf(p["presentment_total"]) ?? paiseOf(p["total"], cur) ?? paiseOf(p["final_amount"], cur) ?? paiseOf(p["subtotal"], cur);
  const when = Date.parse(String(p["paid_at"] ?? p["created_at"] ?? ""));
  const refundedAmount = p["refunded_amount"];
  const refunded = !!p["refunded_at"] || (typeof refundedAmount === "number" ? refundedAmount > 0 : !!refundedAmount && Number((refundedAmount as Record<string, unknown>)["amount"] ?? 0) > 0);
  return { id, status: String(p["status"] ?? ""), at: Number.isFinite(when) ? Math.floor(when / 1000) : Math.floor(Date.now() / 1000), variant: variant && VARIANT.test(variant) ? variant : null, paise, refunded };
}

/* ---------------- webhook ---------------- */

/**
 * Standard Webhooks, as Whop signs them: HMAC-SHA256 of `<webhook-id>.<webhook-timestamp>.<body>`
 * keyed with the literal bytes of the `ws_…` secret (not base64-decoded, unlike Svix/Resend),
 * base64 in `webhook-signature` as `v1,<sig>` (space separated when there are several). 5 minutes.
 */
export function verifyWhop(body: string, h: { id: string | null; timestamp: string | null; signature: string | null }, secret: string, now = Date.now()): boolean {
  if (!h.id || !h.timestamp || !h.signature || !secret) return false;
  const ts = Number(h.timestamp);
  if (!Number.isFinite(ts) || Math.abs(now / 1000 - ts) > 300) return false;
  const expected = createHmac("sha256", Buffer.from(secret, "utf8")).update(`${h.id}.${h.timestamp}.${body}`).digest();
  return h.signature.split(" ").some((part) => {
    const [version, sig] = part.split(",");
    if (version !== "v1" || !sig) return false;
    const got = Buffer.from(sig, "base64");
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}
