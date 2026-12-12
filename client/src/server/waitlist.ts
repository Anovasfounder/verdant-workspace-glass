import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db/client";

export type WaitlistSpot = { place: number; existing: boolean };

/**
 * Joins the waitlist through app.join_waitlist (drizzle/0005_waitlist_security.sql). The same
 * email twice returns the same spot. The function also supports invite codes and agency/freelancer;
 * the page doesn't use them for now.
 */
export async function joinWaitlist(email: string): Promise<WaitlistSpot> {
  const r = await db().execute(sql`select place, existing from app.join_waitlist(${email}, ${"freelancer"}, ${null})`);
  const row = r.rows[0] as { place: number; existing: boolean };
  return { place: Number(row.place), existing: !!row.existing };
}
