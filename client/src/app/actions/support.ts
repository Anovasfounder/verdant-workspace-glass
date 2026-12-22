"use server";

// The sender's side of support: our replies to their requests (Settings → Support).
import { sql } from "drizzle-orm";
import { z } from "zod";
import type { Ticket } from "@/data/settings";
import type { SupportMessage, TicketStatus } from "@/data/admin";
import { asUser, dbConfigured } from "@/db/client";
import { requireDbActor } from "@/server/auth";

export type SupportThreads = Record<
  string,
  { ticket: Ticket; status: TicketStatus; messages: SupportMessage[] }
>;

export async function mySupport(): Promise<SupportThreads | null> {
  if (!dbConfigured) return null;
  try {
    const { userId } = await requireDbActor({ evenIfEnded: true });
    const [r] = await asUser(userId, (d) => [
      d.execute(sql`select app.my_support() as data`),
    ]);
    return r.rows[0]!["data"] as SupportThreads;
  } catch {
    return null;
  }
}

export async function replySupport(
  ticket: string,
  text: string,
): Promise<boolean> {
  try {
    const { userId } = await requireDbActor({ evenIfEnded: true });
    const id = z.string().min(1).max(128).parse(ticket);
    const body = z.string().trim().min(1).max(4000).parse(text);
    await asUser(userId, (d) => [
      d.execute(sql`select app.my_support_reply(${id}, ${body})`),
    ]);
    return true;
  } catch {
    return false;
  }
}

export async function finishSupport(ticket: string, discard: boolean) {
  try {
    const { userId } = await requireDbActor({ evenIfEnded: true });
    const id = z.string().min(1).max(128).parse(ticket);
    await asUser(userId, (d) => [
      d.execute(
        sql`select app.finish_support(${id}, ${z.boolean().parse(discard)})`,
      ),
    ]);
    return true;
  } catch {
    return false;
  }
}
