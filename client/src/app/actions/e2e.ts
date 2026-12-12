"use server";

// Key exchange for end-to-end encrypted chats (drizzle/0017_chat_e2e.sql). The server only relays
// public keys and wrapped keys: it never sees a chat key or a message's text.
import { sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { z } from "zod";
import { asUser, db } from "@/db/client";
import { hit } from "@/lib/rate-limit";
import { requireDbActor } from "@/server/auth";
import { DEVICE_COOKIE, sha256 } from "@/server/client-access";
import { id } from "@/server/schemas";

const publicKey = z.string().regex(/^[A-Za-z0-9_-]{87}$/);
const uuid = z.uuid();
const command = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("state"), publicKey }),
  z.strictObject({
    op: z.literal("share"),
    publicKey,
    create: uuid.optional(),
    keys: z
      .array(
        z.strictObject({
          keyId: uuid,
          to: uuid,
          wrapped: z.string().regex(/^[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{64}$/),
        }),
      )
      .max(200),
  }),
]);
export type KeyCommand = z.infer<typeof command>;

export interface WrappedKey {
  keyId: string;
  senderKey: string;
  wrapped: string;
}
export interface Participant {
  id: string;
  publicKey: string;
  side: "studio" | "client";
}
export interface KeyState {
  me: string;
  current: string | null;
  stale: boolean;
  participants: Participant[];
  keys: WrappedKey[];
  missing: { keyId: string; to: string }[];
}
export interface KeyRing {
  me: string;
  keys: (WrappedKey & { clientId: string })[];
  waiting: string[];
}

/** One conversation's keys for this browser (a teammate's, or the client's device with `portal`). */
export async function chatKeysAction(
  clientId: string,
  portal: boolean,
  input: KeyCommand,
): Promise<KeyState | null> {
  try {
    const cid = id.parse(clientId),
      cmd = command.parse(input);
    const query = (hash: string | null) =>
      sql`select app.chat_e2e(${cid}, ${hash}, ${JSON.stringify(cmd)}::jsonb) as v`;
    if (portal) {
      const secret = (await cookies()).get(DEVICE_COOKIE)?.value;
      if (!secret) return null;
      const hash = await sha256(secret);
      if (!hit("e2e:" + hash, { limit: 60, windowMs: 60000 }).ok) return null;
      return (
        (
          (await db().execute(query(hash))).rows[0] as
            { v: KeyState } | undefined
        )?.v ?? null
      );
    }
    const { userId } = await requireDbActor();
    if (!hit("e2e:" + userId, { limit: 120, windowMs: 60000 }).ok) return null;
    const [r] = await asUser(userId, (d) => [d.execute(query(null))] as const);
    return (r.rows[0] as { v: KeyState } | undefined)?.v ?? null;
  } catch {
    return null;
  }
}

/** The studio's keys for every conversation (chat list previews) and who is waiting for one. */
export async function chatKeyRingAction(key: string): Promise<KeyRing | null> {
  try {
    const pub = publicKey.parse(key);
    const { userId } = await requireDbActor();
    const [r] = await asUser(
      userId,
      (d) => [d.execute(sql`select app.chat_e2e_ring(${pub}) as v`)] as const,
    );
    return (r.rows[0] as { v: KeyRing } | undefined)?.v ?? null;
  } catch {
    return null;
  }
}
