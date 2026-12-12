"use server";
import { sql } from "drizzle-orm";
import { asUser } from "@/db/client";
import { requireDbActor } from "@/server/auth";
import { writes } from "@/server/records";

export async function saveRecords(workspace: string, input: unknown) {
  try {
    const { userId } = await requireDbActor();
    const parsed = writes.safeParse(input);
    if (!parsed.success) return false;
    const [result] = await asUser(userId, (d) => [
      d.execute(
        sql`select app.write_records(${JSON.stringify(parsed.data)}::jsonb) where app.workspace_id()=${workspace}::uuid`,
      ),
    ]);
    return result.rows.length === 1;
  } catch {
    return false;
  }
}
