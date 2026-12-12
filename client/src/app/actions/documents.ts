"use server";
import { cookies } from "next/headers";
import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import { DEVICE_COOKIE, sha256 } from "@/server/client-access";
import type { PDoc } from "@/data/pipeline";
import { hit } from "@/lib/rate-limit";

export async function respondToDocument(
  id: string,
  op: "view" | "sign" | "changes" | "decline",
  note = "",
) {
  try {
    const key = (await cookies()).get(DEVICE_COOKIE)?.value;
    if (
      !key ||
      typeof id !== "string" ||
      !id ||
      typeof note !== "string" ||
      note.length > 3000
    )
      return null;
    const hash = await sha256(key);
    if (!hit("documents:" + hash, { limit: 40, windowMs: 60000 }).ok)
      return null;
    const result = await db().execute(
      sql`select app.portal_documents(${hash},${id},${op},${note}) as docs`,
    );
    return result.rows[0]?.["docs"] as PDoc[];
  } catch {
    return null;
  }
}
