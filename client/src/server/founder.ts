import "server-only";
import { sql } from "drizzle-orm";
import { asUser, dbConfigured } from "@/db/client";
import { verifiedUser } from "@/lib/auth-server";
import type { Overview, Ticket } from "@/data/admin";

/**
 * Founder access is decided by the database (app.founders, drizzle/0022_founder.sql), and every
 * founder function checks it again. False when signed out, not listed, or on any error.
 */
export async function isFounder(userId: string): Promise<boolean> {
  if (!dbConfigured) return false;
  try {
    const [r] = await asUser(userId, (d) => [
      d.execute(sql`select app.is_founder() as ok`),
    ]);
    return r.rows[0]?.["ok"] === true;
  } catch {
    return false;
  }
}

export async function founderData(
  userId: string,
): Promise<{ overview: Overview; tickets: Ticket[] }> {
  const [o, t] = await asUser(userId, (d) => [
    d.execute(sql`select app.founder_overview() as data`),
    d.execute(sql`select app.founder_tickets() as data`),
  ]);
  return {
    overview: o.rows[0]!["data"] as Overview,
    tickets: t.rows[0]!["data"] as Ticket[],
  };
}

/** The signed-in Supabase user, checked with Supabase (not just the cookie). */
export const founderUser = () => verifiedUser();
