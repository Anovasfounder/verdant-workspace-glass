import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db/client";

export type WaitlistSpot = { code: string; place: number; referrals: number; total: number; existing: boolean };

/** Joins the waitlist through app.join_waitlist (drizzle/0005_waitlist_security.sql). Same email twice returns the same spot. */
export async function joinWaitlist(email: string, kind: "freelancer" | "agency", ref: string | null): Promise<WaitlistSpot> {
  const r = await db().execute(sql`select code, place, referrals, total, existing from app.join_waitlist(${email}, ${kind}, ${ref})`);
  const row = r.rows[0] as { code: string; place: number; referrals: number; total: number; existing: boolean };
  return { code: row.code, place: Number(row.place), referrals: Number(row.referrals), total: Number(row.total), existing: !!row.existing };
}

/** How many people are on the list. */
export async function waitlistTotal(): Promise<number> {
  const r = await db().execute(sql`select app.waitlist_total() as total`);
  return Number((r.rows[0] as { total: number }).total);
}
