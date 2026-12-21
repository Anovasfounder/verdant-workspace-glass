"use server";
import { cookies } from "next/headers";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { DEVICE_COOKIE, sha256 } from "@/server/client-access";
import { chatAccess } from "@/server/chat-access";
import type { PayMethod } from "@/data/money";
import type { PDoc } from "@/data/pipeline";
import { hit } from "@/lib/rate-limit";

export type DocOp = "view" | "sign" | "changes" | "decline" | "paid";

const claim = z.strictObject({
  via: z.enum(["upi", "bank", "netbanking", "cash"]),
  method: z.string().trim().max(80).optional(),
  ref: z.string().trim().max(100).optional(),
  proof: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).optional(),
});
export type ClaimInput = z.infer<typeof claim>;

async function deviceHash() {
  const key = (await cookies()).get(DEVICE_COOKIE)?.value;
  return key ? sha256(key) : null;
}

/** A client's answer to a document in their portal (device link). Returns their documents. */
export async function respondToDocument(id: string, op: DocOp, note: string | ClaimInput = "") {
  try {
    const hash = await deviceHash();
    if (!hash || typeof id !== "string" || !id) return null;
    const text = op === "paid" ? JSON.stringify(claim.parse(note)) : note;
    if (typeof text !== "string" || text.length > 3000) return null;
    if (!hit("documents:" + hash, { limit: 40, windowMs: 60000 }).ok) return null;
    const result = await db().execute(sql`select app.portal_documents(${hash},${id},${op},${text}) as docs`);
    return result.rows[0]?.["docs"] as PDoc[];
  } catch {
    return null;
  }
}

/** The client's documents as they are now (the studio may have sent or confirmed something). */
export async function portalDocs() {
  try {
    const hash = await deviceHash();
    if (!hash || !hit("documents-read:" + hash, { limit: 30, windowMs: 60000 }).ok) return null;
    const result = await db().execute(sql`select app.portal_documents(${hash}) as docs, app.portal_methods(${hash}) as methods`);
    const row = result.rows[0];
    if (!Array.isArray(row?.["docs"])) return null;
    return { docs: row["docs"] as PDoc[], methods: (row["methods"] ?? []) as PayMethod[] };
  } catch {
    return null;
  }
}

/** The client's conversation channel, so the studio hears about a response at once. Null without "messages". */
export async function portalTopic(clientId: string) {
  try {
    const access = await chatAccess(clientId, true);
    return (await access.query<{ topic: string }>({ op: "prepare" })).topic ?? null;
  } catch {
    return null;
  }
}
