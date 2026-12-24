import "server-only";
import { sql } from "drizzle-orm";
import { asDevice, asUser, dbConfigured } from "@/db/client";
import { fail } from "@/lib/action-result";
import { limitMessage, readPlanLimit, type PlanStatus } from "@/data/billing";
import { razorpay } from "./razorpay";

/**
 * The plan the caller's workspace has, or had. Null when it never paid (Starter). If the check itself
 * fails the workspace stays open: a fault on our side must not lock out someone who has paid.
 */
export async function planStatus(userId: string): Promise<PlanStatus | null> {
  if (!dbConfigured) return null;
  try {
    const [r] = await asUser(userId, (d) => [d.execute(sql`select app.plan_status(${razorpay()?.test ?? false}) as s`)]);
    return (r.rows[0]?.["s"] as PlanStatus | null) ?? null;
  } catch (e) {
    console.error("billing: plan check", e);
    return null;
  }
}

/** Has the paid time run out? "No" is remembered for a minute; "yes" never is, so paying opens the workspace at once. */
const openUntil = new Map<string, number>();
export async function planEnded(userId: string): Promise<boolean> {
  const now = Date.now();
  if ((openUntil.get(userId) ?? 0) > now) return false;
  const s = await planStatus(userId);
  if (s?.ended) { openUntil.delete(userId); return true; }
  if (openUntil.size > 5000) openUntil.clear();
  openUntil.set(userId, now + 60_000);
  return false;
}

/** The limit a failed query ran into (SQLSTATE QL402, drizzle/0030_plan_limits.sql), or null for any other error. */
export function planLimit(e: unknown) {
  for (let x = e as { code?: unknown; message?: unknown; cause?: unknown } | null | undefined; x; x = x.cause as typeof x)
    if (x.code === "QL402") return readPlanLimit(String(x.message));
  return null;
}
/** The same as an action's answer, in words for the studio. */
export function planLimitError(e: unknown) {
  const l = planLimit(e);
  return l && fail("plan", limitMessage(l.what, l.plan));
}

type Taken = { ok: boolean; used: number; limit: number; plan: string };
/**
 * Takes one of the workspace's Lee answers for this month: for a member, or for a client device (its
 * hash). If the count itself fails Lee still answers, as the per-person and daily limits go on.
 */
export async function takeLee(who: { user: string } | { device: string }): Promise<Taken | null> {
  if (!dbConfigured) return null;
  try {
    const [r] = "user" in who
      ? await asUser(who.user, (d) => [d.execute(sql`select app.lee_take() as v`)])
      : await asDevice((d) => [d.execute(sql`select app.lee_take(${who.device}) as v`)]);
    return r.rows[0]?.["v"] as Taken;
  } catch (e) {
    console.error("[lee] monthly count failed", (e as { code?: string })?.code ?? (e as Error)?.name);
    return null;
  }
}
/** Gives the answer back when the AI couldn't. */
export async function returnLee(who: { user: string } | { device: string }) {
  if (!dbConfigured) return;
  await ("user" in who
    ? asUser(who.user, (d) => [d.execute(sql`select app.lee_return()`)])
    : asDevice((d) => [d.execute(sql`select app.lee_return(${who.device})`)])
  ).catch(() => null);
}
