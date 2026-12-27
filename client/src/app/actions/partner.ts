"use server";

// The affiliate's own browser (/a/<token> → /partner). No Supabase account: like a client portal
// device, the browser asks in, a founder allows it in Admin → Affiliates, and from then on an
// httpOnly cookie holds its secret. Every call goes through the app.partner_* functions.
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbConfigured } from "@/db/client";
import { deviceLabel, placeFrom } from "@/lib/device-label";
import { limit } from "@/server/rate-limit-shared";
import { MIN_PAYOUT, PARTNER_COOKIE, payoutError, payoutMethod } from "@/data/coupons";
import { partnerPayout, partnerRequest, partnerSecret, partnerState, partnerView, type PartnerStatus, type PartnerView } from "@/server/affiliates";

const NINETY_DAYS = 90 * 24 * 60 * 60;
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

async function ip() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/** Asks Quicklee to let this browser in. Returns the code to show while waiting. */
export async function partnerAskAction(token: unknown): Promise<{ ok: true; code: string } | { ok: false; message: string }> {
  if (!dbConfigured || typeof token !== "string" || !TOKEN_RE.test(token)) return { ok: false, message: "This link isn't valid." };
  if (!(await limit(`partner-ask:${await ip()}`, { limit: 10, windowMs: 60 * 60 * 1000 })).ok) return { ok: false, message: "Too many requests from this network. Try again in an hour." };
  try {
    const h = await headers();
    const { secret, code } = await partnerRequest(token, deviceLabel(h.get("user-agent") ?? ""), placeFrom(h.get("x-vercel-ip-city"), h.get("x-vercel-ip-country")));
    (await cookies()).set(PARTNER_COOKIE, secret, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: NINETY_DAYS });
    return { ok: true, code };
  } catch (e) {
    const msg = String((e as Error)?.message ?? "");
    if (msg.includes("partner:busy")) return { ok: false, message: "This link has a few requests waiting already. Try again in 15 minutes." };
    if (msg.includes("partner:link")) return { ok: false, message: "This link isn't active any more. Ask Quicklee for a new one." };
    console.error("[partner] ask failed", (e as Error)?.name);
    return { ok: false, message: "Couldn't send the request. Check your connection and try again." };
  }
}

/** Where this browser's request stands. Polled by the waiting screen. */
export async function partnerStatusAction(): Promise<{ status: PartnerStatus; code: string | null }> {
  const secret = await partnerSecret();
  if (!secret || !dbConfigured) return { status: "unknown", code: null };
  try {
    const s = await partnerState(secret);
    return { status: s.status, code: s.code };
  } catch {
    return { status: "pending", code: null }; // a network blip: keep waiting
  }
}

export async function partnerViewAction(): Promise<PartnerView | null> {
  const secret = await partnerSecret();
  if (!secret || !dbConfigured) return null;
  return partnerView(secret).catch(() => null);
}

const payoutInput = z.strictObject({
  amount: z.number().int().min(MIN_PAYOUT).max(100_000_000), // paise
  method: z.strictObject({ method: z.enum(["upi", "bank"]), upi: z.string().max(130).optional(), name: z.string().max(80).optional(), account: z.string().max(30).optional(), ifsc: z.string().max(11).optional() }),
});

/** Asks to be paid. The database checks the balance, the minimum and that nothing else is waiting. */
export async function partnerPayoutAction(data: z.input<typeof payoutInput>): Promise<{ ok: true; view: PartnerView | null } | { ok: false; message: string }> {
  const secret = await partnerSecret();
  if (!secret || !dbConfigured) return { ok: false, message: "This browser isn't signed in any more." };
  const parsed = payoutInput.safeParse(data);
  if (!parsed.success) return { ok: false, message: parsed.error.issues.some((i) => i.path[0] === "amount") ? "The smallest withdrawal is ₹500." : "Check your payout details." };
  const method = payoutMethod(parsed.data.method);
  if (!method) return { ok: false, message: parsed.data.method.method === "upi" ? "Check your UPI ID (like name@okaxis)." : "Check the account holder's name, account number and IFSC." };
  if (!(await limit(`partner-payout:${await ip()}`, { limit: 10, windowMs: 60 * 60 * 1000 })).ok) return { ok: false, message: "Too many tries. Try again in an hour." };
  try {
    await partnerPayout(secret, parsed.data.amount, method);
    return { ok: true, view: await partnerView(secret).catch(() => null) };
  } catch (e) {
    return { ok: false, message: payoutError(String((e as Error)?.message ?? "")) };
  }
}

/** Signs this browser out of the partner portal. */
export async function partnerLeaveAction() {
  (await cookies()).delete(PARTNER_COOKIE);
  redirect("/partner");
}
