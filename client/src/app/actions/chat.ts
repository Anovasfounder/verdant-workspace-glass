"use server";
import { chatAccess } from "@/server/chat-access";
import {
  pendingFile,
  storage,
  storageConfigured,
  uploadPath,
  verifyUpload,
} from "@/server/chat-storage";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { asUser } from "@/db/client";
import { requireDbActor } from "@/server/auth";
import { planLimitError } from "@/server/plan-access";

import { hit } from "@/lib/rate-limit";
import { id } from "@/server/schemas";

// Sealed (end-to-end encrypted) text: 4000 characters of text can be up to ~21,400 sealed.
const text = z.string().trim().min(1).max(24000),
  uuid = z.uuid();
const command = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("read"),
    version: z.int().nonnegative().optional(),
    before: z.int().positive().optional(),
  }),
  z.object({
    op: z.literal("send"),
    id: uuid,
    text,
    upload: pendingFile.optional(),
    kind: z.enum(["normal", "revision", "payment", "update"]),
  }),
  z.object({ op: z.literal("edit"), id, text }),
  z.object({ op: z.literal("delete"), id }),
  z.object({ op: z.literal("resolve"), id, done: z.boolean() }),
]);
export type Command = z.infer<typeof command>;
export type Message = {
  attachment?: import("@/lib/attachments").Attachment | null;
  id: string;
  seq: number;
  round?: number | null;
  name?: string;
  mine: boolean;
  sent: string;
  client: boolean;
  kind: import("@/data/chats").ChatKind;
  text: string;
  done: boolean;
};
export type Page = { topic: string; version: number; messages?: Message[] };

export async function inboxAction(
  input: { id?: string; pin?: boolean; seen?: number } = {},
) {
  try {
    const { userId } = await requireDbActor();
    const data = z
      .object({
        id: id.optional(),
        pin: z.boolean().optional(),
        seen: z.int().nonnegative().optional(),
      })
      .parse(input);
    const [result] = await asUser(userId, (d) => [
      d.execute(
        sql`select app.inbox(${data.id ?? null},${data.pin ?? null},${data.seen ?? null}) as inbox`,
      ),
    ]);
    return result.rows[0]?.["inbox"] as Record<
      string,
      { last: Message | null; pinned: boolean; unread: number }
    >;
  } catch {
    return null;
  }
}

export async function chatAction(
  clientId: string,
  portal: boolean,
  input: Command,
): Promise<Page | null> {
  try {
    const cid = id.parse(clientId),
      cmd = command.parse(input);
    const access = await chatAccess(cid, portal);
    if (
      cmd.op !== "read" &&
      !hit("chat:" + access.identity, { limit: 60, windowMs: 60000 }).ok
    )
      return null;
    const inputCommand =
      cmd.op === "send" && cmd.upload
        ? {
            ...cmd,
            kind: "normal",
            attachment: await verifyUpload(access, cmd.id, cmd.upload),
          }
        : cmd;
    const { removed, ...page } = await access.query<
      Page & { removed?: string }
    >(inputCommand);
    if (removed && /^[a-f0-9]{64}$/.test(removed))
      await storage()
        .then((b) => b.remove([removed]))
        .catch(() => null);
    return page;
  } catch {
    return null;
  }
}

export async function prepareUpload(
  clientId: string,
  portal: boolean,
  input: unknown,
) {
  try {
    const file = pendingFile.parse(input);
    const access = await chatAccess(clientId, portal);
    if (!hit("upload:" + access.identity, { limit: 20, windowMs: 60000 }).ok)
      return { error: "Too many uploads. Try again in a minute." };
    if (!storageConfigured())
      return { error: "Chat storage has not been configured yet." };
    const id = crypto.randomUUID();
    try {
      await access.room(file.size);
    } catch (e) {
      // A client is never told about the studio's plan.
      const over = planLimitError(e);
      if (!over) throw e;
      return { error: portal ? "Your studio can't receive this file here right now. Send it to them another way, or let them know." : over.message };
    }
    const path = await uploadPath(access, id, file);
    const { data } = await (
      await storage()
    ).createSignedUploadUrl(path, { upsert: false });
    if (data) return { id, url: data.signedUrl };
  } catch {
    /* Return a safe error to the composer. */
  }
  return {
    error: "Could not start upload. Check chat access and storage settings.",
  };
}

/**
 * The live channel of every client's conversation, for the studio's notifications: the portal
 * pings a conversation's channel when the client sends, so the studio hears it at once.
 * Empty for roles without chat (app.chat refuses them).
 */
export async function chatTopicsAction(): Promise<string[]> {
  try {
    const { userId } = await requireDbActor();
    const [result] = await asUser(userId, (d) => [
      d.execute(
        sql`select app.chat(c.id, null, '{"op":"prepare"}'::jsonb)->>'topic' as topic from public.clients c where c.workspace_id = app.workspace_id() order by c.created_at desc limit 300`,
      ),
    ]);
    return (result.rows as { topic: string | null }[]).map((r) => r.topic).filter((t): t is string => !!t);
  } catch {
    return [];
  }
}
