"use server";
import { sql } from "drizzle-orm";
import { asUser } from "@/db/client";
import { requireDbActor } from "@/server/auth";
import { writes } from "@/server/records";

export async function saveRecords(workspace: string, input: unknown) {
  try {
    const { userId } = await requireDbActor();
    const parsed = writes.safeParse(input);
    if (!parsed.success || parsed.data.some((row) => row.bucket === "tickets")) return false;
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

/** The workspace's documents, leads and reviews as saved now, to pick up what clients and page visitors did. */
export async function latestDocs() {
  try {
    const { userId } = await requireDbActor();
    const [result] = await asUser(userId, (d) => [
      d.execute(
        sql`select bucket,id,revision,payload from app.read_records() where bucket in ('docs','leads','reviews','payments','counters','methods')`,
      ),
    ]);
    return result.rows as {
      bucket: string;
      id: string;
      revision: string;
      payload: unknown;
    }[];
  } catch {
    return null;
  }
}
