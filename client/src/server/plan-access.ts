import "server-only";
import { sql } from "drizzle-orm";
import { asUser, dbConfigured } from "@/db/client";
import type { PlanStatus } from "@/data/billing";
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
