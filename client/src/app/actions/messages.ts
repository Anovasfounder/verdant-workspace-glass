"use server";

// The studio's side of messages (Chats, Clients → Chat). Same pattern as ./data.ts:
// session check → input check → one transaction under RLS → safe result.
import { z } from "zod";
import { dbConfigured } from "@/db/client";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { MAX_MESSAGE } from "@/lib/messages";
import { ActionAuthError, requireDbActor } from "@/server/auth";
import { Forbidden } from "@/server/data";
import * as msgs from "@/server/messages";
import { id } from "@/server/schemas";

async function run<T>(work: (userId: string) => Promise<T>): Promise<ActionResult<T>> {
  if (!dbConfigured) return fail("offline", "Messages need the database to be connected.");
  try {
    const { userId } = await requireDbActor();
    return ok(await work(userId));
  } catch (e) {
    if (e instanceof ActionAuthError) return e.kind === "unauthorized" ? fail("unauthorized", "Your session ended. Sign in again.") : fail("forbidden", "You can't do this.");
    if (e instanceof Forbidden) return fail("forbidden", "This conversation isn't shared with you.");
    const code = (e as { code?: unknown } | null)?.code;
    if (code === "42501") return fail("forbidden", "Your role doesn't include Chats.");
    if (code === "23503") return fail("not_found", "That client was deleted.");
    if (code === "23505") return fail("conflict", "That message was already sent.");
    console.error("[messages] failed", typeof code === "string" ? code : (e as Error)?.name);
    return fail("failed", "Couldn't send. Check your connection and try again.");
  }
}
const bad = fail("invalid", "Some details aren't valid.");

const outgoing = z.strictObject({
  id,
  kind: z.enum(["text", "revision", "update"]),
  body: z.string().trim().min(1).max(MAX_MESSAGE),
});

export async function listThreadsAction() {
  return run((u) => msgs.listThreads(u));
}
export async function threadAction(clientId: unknown) {
  const c = id.safeParse(clientId);
  if (!c.success) return bad;
  return run((u) => msgs.getThread(u, c.data));
}
export async function sendMessageAction(clientId: unknown, message: unknown) {
  const c = id.safeParse(clientId), m = outgoing.safeParse(message);
  if (!c.success || !m.success) return bad;
  return run((u) => msgs.sendMessage(u, c.data, m.data));
}
export async function setRevisionAction(messageId: unknown, status: unknown) {
  const mid = id.safeParse(messageId);
  if (!mid.success || (status !== "open" && status !== "done")) return bad;
  return run((u) => msgs.setRevisionStatus(u, mid.data, status));
}
export async function markThreadReadAction(clientId: unknown) {
  const c = id.safeParse(clientId);
  if (!c.success) return bad;
  return run((u) => msgs.markThreadRead(u, c.data));
}
