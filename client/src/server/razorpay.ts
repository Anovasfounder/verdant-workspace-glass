import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Razorpay, for Quicklee's own plans only (a studio's client payments never come through here).
 * Server-only: the key secret and the webhook secret must never reach the browser.
 */
const env = (k: string) => process.env[k]?.trim() || undefined;

export const razorpay = () => {
  const id = env("RAZORPAY_KEY_ID"), secret = env("RAZORPAY_KEY_SECRET");
  return id && secret ? { id, secret, test: !id.startsWith("rzp_live_") } : null;
};
/** Monthly plans renew by themselves only once Razorpay has turned Subscriptions on for the account. */
export const autopayOn = () => env("RAZORPAY_AUTOPAY") === "1";

export async function rzp<T>(path: string, body?: unknown): Promise<T> {
  const keys = razorpay();
  if (!keys) throw new Error("Razorpay keys are not set");
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Basic ${Buffer.from(`${keys.id}:${keys.secret}`).toString("base64")}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const data = (await res.json().catch(() => null)) as (T & { error?: { description?: string } }) | null;
  if (!res.ok || !data) throw new Error(`Razorpay ${path.split("?")[0]}: ${res.status} ${data?.error?.description ?? ""}`);
  return data;
}

function signed(text: string, signature: string, secret: string) {
  const want = Buffer.from(createHmac("sha256", secret).update(text).digest("hex"));
  const got = Buffer.from(signature);
  return want.length === got.length && timingSafeEqual(want, got);
}

/** The signature Checkout hands back. The order of the two ids differs for orders and subscriptions. */
export function checkoutSigned(purchase: string, payment: string, signature: string) {
  const keys = razorpay();
  return !!keys && signed(purchase.startsWith("sub_") ? `${payment}|${purchase}` : `${purchase}|${payment}`, signature, keys.secret);
}

/** `raw` must be the request body exactly as it arrived. */
export function webhookSigned(raw: string, signature: string | null) {
  const secret = env("RAZORPAY_WEBHOOK_SECRET");
  return !!secret && !!signature && signed(raw, signature, secret);
}
