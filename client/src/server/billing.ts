import "server-only";
import { sql } from "drizzle-orm";
import { asUser, db } from "@/db/client";
import { planOf, type BillingState } from "@/data/billing";
import { chargeOf, type Cycle } from "@/data/pricing";
import { isFounder } from "./founder";
import { autopayOn, razorpay, rzp } from "./razorpay";
import { sendThanks } from "./brand-mail";
import { couponError, discounted, type CouponTerms } from "@/data/coupons";
import { livePricing } from "./pricing";
import { purchaseOfVariant, readPayment, variantOfPurchase, whop, whopApi } from "./whop";
import { SITE_URL } from "@/lib/site";

/**
 * Quicklee plans. Razorpay is the source of truth: after a checkout or a webhook, `syncPurchase`
 * reads the purchase back from Razorpay and stores that, so repeated, late or out-of-order
 * notifications all end in the same place.
 *
 * Yearly plans are one payment for twelve months (autopay needs the customer's approval every time
 * above ₹15,000). Monthly plans are Razorpay Subscriptions when RAZORPAY_AUTOPAY=1, otherwise one
 * payment for a month.
 */

interface Sub { id: string; status: string; current_end: number | null; short_url?: string }
interface Invoice { status: string; payment_id: string | null; amount_paid: number; paid_at: number | null; billing_end: number | null; short_url: string | null }
interface Payment { id: string; status: string; amount: number; currency?: string; created_at: number }
interface RzpPlan { id: string; notes?: Record<string, string> | [] }

/**
 * On the live site, test keys work for founders only: anyone else could "pay" with a test card.
 * RAZORPAY_TEST_OPEN=1 lets every account test-buy (for testers). Test purchases are stored apart
 * from live ones, so none of them carry over once live keys are in.
 */
async function openFor(userId: string) {
  const keys = razorpay();
  if (!keys) return false;
  return !keys.test || process.env["VERCEL_ENV"] !== "production"
    || process.env["RAZORPAY_TEST_OPEN"]?.trim() === "1" || isFounder(userId);
}

export async function billingState(userId: string): Promise<BillingState> {
  const test = razorpay()?.test ?? false;
  const [[r], open] = await Promise.all([
    asUser(userId, (d) => [d.execute(sql`select app.billing_state(${test}) as data`)]),
    openFor(userId),
  ]);
  const s = r.rows[0]!["data"] as Pick<BillingState, "owner" | "current" | "payments">;
  return { ...s, open, autopay: autopayOn(), test, whop: open && whopReady() };
}

/** The Razorpay plan for this price, made the first time it's needed. Razorpay plans can't be edited, so a new price gets a new one. */
const planIds = new Map<string, string>();
async function razorpayPlan(plan: string, amount: number) {
  const key = `${plan}-monthly-${amount}`;
  const cacheKey = `${razorpay()!.id}:${key}`;
  let id = planIds.get(cacheKey);
  if (!id) {
    const { items } = await rzp<{ items: RzpPlan[] }>("/plans?count=100");
    id = items.find((p) => !Array.isArray(p.notes) && p.notes?.["quicklee"] === key)?.id
      ?? (await rzp<RzpPlan>("/plans", {
        period: "monthly", interval: 1, notes: { quicklee: key },
        item: { name: `Quicklee ${planOf(plan).name}`, amount, currency: "INR" },
      })).id;
    planIds.set(cacheKey, id);
  }
  return id;
}

/** A coupon the owner typed, checked by the database (drizzle/0045). Throws with words to show. */
export async function checkCoupon(userId: string, code: string, plan: string, cycle: Cycle) {
  await livePricing({ fresh: true });
  let terms: CouponTerms;
  try {
    const [r] = await asUser(userId, (d) => [d.execute(sql`select app.coupon_check(${code}, ${plan}) as v`)]);
    terms = r.rows[0]!["v"] as CouponTerms;
  } catch (e) {
    throw new CouponError(couponError(String((e as Error)?.message ?? "")));
  }
  if (cycle === "monthly" && autopayOn()) throw new CouponError("Codes work on one-time payments only.");
  const list = chargeOf(planOf(plan), cycle);
  if (!list) throw new CouponError("This plan is free right now. No code needed.");
  return { ...terms, list, amount: discounted(list, terms) };
}
export class CouponError extends Error {}

/** Creates the purchase at Razorpay and notes it here. Nothing is paid yet. */
export async function startPurchase(userId: string, plan: string, cycle: Cycle, coupon?: string) {
  const keys = razorpay()!;
  await livePricing({ fresh: true }); // the price saved in Admin → Pricing right now, never a cached one
  // ₹0 (Admin → Pricing): Razorpay can't take nothing, so the database switches the plan on itself,
  // after reading the price from app.pricing (drizzle/0048_free_prices.sql). Any code is ignored.
  if (!chargeOf(planOf(plan), cycle)) {
    const [r] = await asUser(userId, (d) => [d.execute(sql`select app.billing_free(${plan}, ${cycle}, ${keys.test}) as v`)]);
    return { id: String(r.rows[0]!["v"]), amount: 0, key: keys.id, free: true };
  }
  const c = coupon ? await checkCoupon(userId, coupon, plan, cycle) : null;
  const amount = c ? c.amount : chargeOf(planOf(plan), cycle);
  let id: string, link: string | null = null;
  if (c) {
    id = (await rzp<{ id: string }>("/orders", { amount, currency: "INR", notes: { app: "quicklee", plan, cycle, coupon: c.code } })).id;
    await asUser(userId, (d) => [d.execute(sql`select app.billing_start_coupon(${id}, ${plan}, ${cycle}, ${amount}, ${keys.test}, ${null}, ${c.code}, ${c.list})`)]);
    return { id, amount, key: keys.id };
  }
  if (cycle === "monthly" && autopayOn()) {
    const sub = await rzp<Sub>("/subscriptions", {
      plan_id: await razorpayPlan(plan, amount), total_count: 120, customer_notify: true,
      expire_by: Math.floor(Date.now() / 1000) + 86_400,
      notes: { app: "quicklee", plan, cycle },
    });
    id = sub.id; link = sub.short_url ?? null;
  } else {
    id = (await rzp<{ id: string }>("/orders", { amount, currency: "INR", notes: { app: "quicklee", plan, cycle } })).id;
  }
  await asUser(userId, (d) => [d.execute(sql`select app.billing_start(${id}, ${plan}, ${cycle}, ${amount}, ${keys.test}, ${link})`)]);
  return { id, amount, key: keys.id };
}

/** Whop is set up and on the same side as Razorpay (sandbox with test keys, live with live), so its rows fit. */
export function whopReady() {
  const w = whop(), keys = razorpay();
  return !!w && !!keys && w.sandbox === keys.test;
}

/**
 * Starts a Whop checkout (src/server/whop.ts): a one-time Whop variant at the price worked out here
 * (coupon included), noted like a Razorpay order. Returns Whop's page to send the buyer to.
 */
export async function startWhopPurchase(userId: string, plan: string, cycle: Cycle, coupon?: string) {
  const w = whop()!, keys = razorpay()!;
  await livePricing({ fresh: true });
  const c = coupon ? await checkCoupon(userId, coupon, plan, cycle) : null;
  const amount = c ? c.amount : chargeOf(planOf(plan), cycle);
  if (amount < 100) throw new Error("whop: below ₹1"); // ₹0 plans start without any checkout
  const made = await whopApi<{ id: string; purchase_url?: string | null; variant?: { id?: string } | null }>("/checkout_configurations", {
    account_id: w.company,
    metadata: { app: "quicklee", plan, cycle, paise: amount, ...(c ? { coupon: c.code } : {}) },
    redirect_url: `${process.env["QUICKLEE_SITE_URL"]?.replace(/\/$/, "") || SITE_URL}/?sheet=settings&whop=1`,
    variant: {
      account_id: w.company, billing_type: "one_time", currency: "inr", initial_price: amount / 100,
      title: `Quicklee ${planOf(plan).name} · ${cycle === "yearly" ? "1 year" : "1 month"}`,
      force_create_new_plan: true, visibility: "hidden", unlimited_stock: true,
      metadata: { app: "quicklee", plan, cycle, paise: amount },
      ...(w.product ? { product_id: w.product } : {}),
    },
  });
  const id = made.variant?.id ? purchaseOfVariant(made.variant.id) : null;
  if (!id || !made.purchase_url?.startsWith("https://")) throw new Error("whop: checkout came back without a variant or link");
  await asUser(userId, (d) => [d.execute(sql`select app.billing_start_coupon(${id}, ${plan}, ${cycle}, ${amount}, ${keys.test}, ${made.purchase_url}, ${c?.code ?? null}, ${c?.list ?? null})`)]);
  return { id, url: made.purchase_url };
}

/** Whop's payments for one purchase, as Razorpay's are read: only paid ones, never refunded at the time. */
async function readWhop(id: string) {
  const variant = variantOfPurchase(id);
  if (!variant) throw new Error("whop: bad purchase id");
  const w = whop()!;
  const r = await whopApi<{ data?: unknown[] }>(`/payments?account_id=${encodeURIComponent(w.company)}&variant_id=${encodeURIComponent(variant)}&first=25`);
  const asked = (r.data ?? []).map((x) => {
    const meta = x && typeof x === "object" ? (x as Record<string, unknown>)["metadata"] : null;
    const paise = meta && typeof meta === "object" ? Number((meta as Record<string, unknown>)["paise"]) : NaN;
    return { p: readPayment(x), paise: Number.isInteger(paise) && paise > 0 ? paise : null };
  });
  const paid = asked.filter(({ p }) => p && p.variant === variant && p.status === "paid" && !p.refunded);
  return {
    status: paid.length ? "paid" : "created", ends: null,
    payments: paid.map(({ p, paise }) => ({ id: p!.id, amount: p!.paise ?? paise ?? 0, at: p!.at, receipt: null })).filter((x) => x.amount > 0),
  };
}

/** The purchase a Whop payment belongs to, read back from Whop (never from the webhook body). */
export async function whopPurchaseOf(paymentId: string) {
  if (!/^pay_[A-Za-z0-9]{1,60}$/.test(paymentId)) return null;
  // Whop's dashboard test events name payments that don't exist (404): nothing to do, not a failure.
  const raw = await whopApi<unknown>(`/payments/${paymentId}`).catch((e: Error) => { if (/^whop 404 /.test(e.message)) return null; throw e; });
  // Only Quicklee's own checkouts carry metadata.app = "quicklee"; any other sale on the Whop account is left alone.
  const meta = raw && typeof raw === "object" ? (raw as Record<string, unknown>)["metadata"] : null;
  if (!meta || typeof meta !== "object" || (meta as Record<string, unknown>)["app"] !== "quicklee") return null;
  const p = readPayment(raw);
  return p?.variant ? purchaseOfVariant(p.variant) : null;
}

async function readPurchase(id: string) {
  if (id.startsWith("whop_")) return readWhop(id);
  if (id.startsWith("order_")) {
    const [order, pays] = await Promise.all([
      rzp<{ status: string; amount: number }>(`/orders/${id}`),
      rzp<{ items: Payment[] }>(`/orders/${id}/payments`),
    ]);
    // An account set to capture by hand leaves payments "authorized": the money is held but never
    // taken, and Razorpay refunds it after a few days while the plan never starts. Take it here
    // (only the full order amount, once; a repeat answers "already captured").
    for (const p of pays.items) {
      if (p.status !== "authorized" || p.amount !== order.amount) continue;
      try {
        const done = await rzp<Payment>(`/payments/${p.id}/capture`, { amount: p.amount, currency: p.currency ?? "INR" });
        p.status = done.status;
      } catch (e) {
        console.error("billing: capture", (e as Error)?.message?.slice(0, 160));
      }
    }
    return {
      status: order.status, ends: null,
      payments: pays.items.filter((p) => p.status === "captured").map((p) => ({ id: p.id, amount: p.amount, at: p.created_at, receipt: null })),
    };
  }
  const [sub, inv] = await Promise.all([
    rzp<Sub>(`/subscriptions/${id}`),
    rzp<{ items: Invoice[] }>(`/invoices?subscription_id=${id}&count=100`),
  ]);
  const paid = inv.items.filter((i) => i.status === "paid" && i.payment_id);
  // Only money received moves the end date: while a charge is failing, the cycle may already have moved on.
  const ends = Math.max(0, ...paid.map((i) => i.billing_end ?? 0), sub.status === "active" ? sub.current_end ?? 0 : 0);
  return {
    status: sub.status, ends: ends || null,
    payments: paid.map((i) => ({ id: i.payment_id!, amount: i.amount_paid, at: i.paid_at ?? Math.floor(Date.now() / 1000), receipt: i.short_url })),
  };
}

/** Brings one purchase in line with Razorpay, and stops the older subscriptions it replaces. */
export async function syncPurchase(id: string): Promise<void> {
  const p = await readPurchase(id);
  const r = await db().execute(sql`select to_jsonb(app.billing_apply(${id}, ${p.status}, ${p.ends}::bigint, ${JSON.stringify(p.payments)}::jsonb)) as old`);
  const old = (r.rows[0]?.["old"] ?? []) as string[];
  // A thank-you for each new payment, once (app.thanks_mail). Never holds up or fails the purchase.
  await sendThanks(p.payments.map((x) => x.id));
  // Counts the coupon and pays the affiliate's commission (drizzle/0045), once per payment.
  // Never holds up or fails the purchase: the next sync (webhook, checkout) tries again.
  if (p.payments.length) await db().execute(sql`select app.purchase_settle(${id})`).catch((e: unknown) => console.error("billing: settle", (e as Error)?.message?.slice(0, 200)));
  for (const o of old) {
    if (o === id) continue;
    await stop(o, false);
    await syncPurchase(o);
  }
}

async function stop(id: string, atCycleEnd: boolean) {
  try {
    await rzp(`/subscriptions/${id}/cancel`, { cancel_at_cycle_end: atCycleEnd });
  } catch (e) {
    // Already over at Razorpay (a repeat of the same request): that's what we wanted.
    const { status } = await rzp<Sub>(`/subscriptions/${id}`);
    if (!["cancelled", "completed", "expired"].includes(status)) throw e;
  }
}

/** Turns off renewal. The plan stays until the end of the period already paid for. */
export async function stopRenewal(userId: string) {
  const before = await billingState(userId);
  if (!before.owner || !before.current?.id.startsWith("sub_")) throw new Error("Nothing to cancel");
  await syncPurchase(before.current.id); // the stored status may be behind Razorpay's
  const { current } = await billingState(userId);
  if (current?.id !== before.current.id) throw new Error("The plan just changed");
  await stop(current.id, current.status === "active");
  await asUser(userId, (d) => [d.execute(sql`select app.billing_cancelled(${current.id})`)]);
  await syncPurchase(current.id);
}
