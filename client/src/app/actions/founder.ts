"use server";

import { sql } from "drizzle-orm";
import { z } from "zod";
import { asUser } from "@/db/client";
import { requireDbActor } from "@/server/auth";

const input = z.strictObject({
  workspace: z.uuid(),
  audience: z.string().min(1).max(128),
  id: z.string().min(1).max(128),
  body: z.string().trim().min(1).max(4000).optional(),
  note: z.boolean().optional(),
  status: z.enum(["open", "waiting", "resolved"]).optional(),
  stage: z.enum(["review", "planned", "building", "shipped"]).optional(),
});

/** Reply to, annotate or move a support request. The database refuses anyone but a founder. */
export async function updateTicket(
  data: z.input<typeof input>,
): Promise<boolean> {
  try {
    const { userId } = await requireDbActor({ evenIfEnded: true });
    const t = input.parse(data);
    await asUser(userId, (d) => [
      d.execute(
        sql`select app.founder_ticket(${t.workspace}::uuid, ${t.audience}, ${t.id}, ${t.body ?? null}, ${t.note ?? false}, ${t.status ?? null}, ${t.stage ?? null})`,
      ),
    ]);
    return true;
  } catch {
    return false;
  }
}
