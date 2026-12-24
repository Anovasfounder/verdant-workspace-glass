import "server-only";
import { cookies } from "next/headers";
import { sql } from "drizzle-orm";
import { asDevice, asUser, db } from "@/db/client";
import { requireDbActor } from "./auth";
import { DEVICE_COOKIE, sha256 } from "./client-access";
import { id } from "./schemas";

export async function chatAccess(clientId: string, portal: boolean) {
  const cid = id.parse(clientId);
  const userId = portal ? null : (await requireDbActor()).userId;
  const secret = portal ? (await cookies()).get(DEVICE_COOKIE)?.value : null;
  if (!userId && !secret) throw Error("Unauthorized");
  const hash = secret ? await sha256(secret) : null;
  return {
    identity: userId ?? hash!,
    /** Throws (QL402) when a file of this size doesn't fit in the studio's plan. */
    async room(size: number) {
      await (userId
        ? asUser(userId, (d) => [d.execute(sql`select app.storage_check(${size}::bigint)`)])
        : asDevice((d) => [d.execute(sql`select app.storage_check(${size}::bigint, ${hash})`)]));
    },
    async query<T>(command: unknown): Promise<T> {
      const query = sql`select app.chat(${cid},${hash},${JSON.stringify(command)}::jsonb) as page`;
      const result = userId
        ? (await asUser(userId, (d) => [d.execute(query)]))[0]
        : await db().execute(query);
      return result.rows[0]?.["page"] as T;
    },
  };
}
export type ChatAccess = Awaited<ReturnType<typeof chatAccess>>;
