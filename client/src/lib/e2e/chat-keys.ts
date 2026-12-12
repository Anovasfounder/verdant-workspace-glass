// The browser side of end-to-end encrypted chats: holds each conversation's chat keys, hands them to
// participants who are waiting for one, makes a new key when needed, and seals / opens message bodies.
// The protocol is described in drizzle/0017_chat_e2e.sql; the crypto is in ./crypto.ts.
import { useEffect, useState } from "react";
import {
  chatKeyRingAction,
  chatKeysAction,
  type KeyState,
  type Participant,
  type WrappedKey,
} from "@/app/actions/e2e";
import * as c from "./crypto";
import { deviceKey } from "./keystore";

interface Conv {
  chat: string;
  portal: boolean;
  me: c.DeviceKey;
  keys: Map<string, Uint8Array<ArrayBuffer>>;
  /** Null until the conversation's own state has been read (the studio's key ring fills keys only). */
  state: KeyState | null;
  syncedAt: number;
}

const convs = new Map<string, Conv>();
const inflight = new Map<string, Promise<Conv | null>>();
const opened = new Map<string, Opened>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());
const slot = (chat: string, portal: boolean) => `${portal ? "p" : "s"}:${chat}`;
const scope = (chat: string, portal: boolean) =>
  portal ? `portal:${chat}` : "studio";
export const e2eSupported = () =>
  typeof globalThis.crypto?.subtle !== "undefined" &&
  typeof indexedDB !== "undefined";

async function absorb(conv: Conv, wrapped: WrappedKey[]) {
  for (const w of wrapped) {
    if (conv.keys.has(w.keyId)) continue;
    try {
      conv.keys.set(
        w.keyId,
        await c.unwrapChatKey(
          w.wrapped,
          conv.me,
          w.senderKey,
          conv.chat,
          w.keyId,
        ),
      );
    } catch {
      /* not for us, or tampered with */
    }
  }
}

async function conversation(chat: string, portal: boolean): Promise<Conv> {
  const k = slot(chat, portal);
  let conv = convs.get(k);
  if (!conv) {
    conv = {
      chat,
      portal,
      me: await deviceKey(scope(chat, portal)),
      keys: new Map(),
      state: null,
      syncedAt: 0,
    };
    convs.set(k, convs.get(k) ?? conv);
  }
  return convs.get(k)!;
}

/**
 * Registers this browser in the conversation, takes the keys wrapped for it, and wraps the keys it
 * holds for anyone still waiting (a new teammate's browser, a newly allowed client device).
 */
export function syncChatKeys(
  chat: string,
  portal: boolean,
): Promise<Conv | null> {
  const k = slot(chat, portal);
  const running = inflight.get(k);
  if (running) return running;
  const p = (async () => {
    const conv = await conversation(chat, portal);
    let s = await chatKeysAction(chat, portal, {
      op: "state",
      publicKey: conv.me.publicKey,
    });
    if (!s) return null;
    await absorb(conv, s.keys);
    const pubs = new Map(s.participants.map((x) => [x.id, x.publicKey]));
    const give = [];
    for (const m of s.missing) {
      const raw = conv.keys.get(m.keyId),
        to = pubs.get(m.to);
      if (raw && to)
        give.push({
          keyId: m.keyId,
          to: m.to,
          wrapped: await c.wrapChatKey(raw, conv.me, to, chat, m.keyId),
        });
    }
    if (give.length)
      s =
        (await chatKeysAction(chat, portal, {
          op: "share",
          publicKey: conv.me.publicKey,
          keys: give,
        })) ?? s;
    conv.state = s;
    conv.syncedAt = Date.now();
    notify();
    return conv;
  })()
    .catch(() => null)
    .finally(() => inflight.delete(k));
  inflight.set(k, p);
  return p;
}

/**
 * The key new messages use. Makes a new one, wrapped for every current participant, when there is
 * none yet, when this browser doesn't hold the current one, or when someone who held it has left
 * (a removed teammate, a signed-out client device) so they can't read what comes next.
 */
async function sendKey(
  chat: string,
  portal: boolean,
): Promise<{ keyId: string; key: Uint8Array<ArrayBuffer> }> {
  // Refresh membership before sealing, even if the chat is already open.
  const conv = await syncChatKeys(chat, portal);
  const s = conv?.state;
  if (!conv || !s)
    throw Error(
      "Couldn't set up encryption for this chat. Check your connection and try again.",
    );
  const held = s.current ? conv.keys.get(s.current) : undefined;
  if (s.current && held && !s.stale) return { keyId: s.current, key: held };
  const keyId = crypto.randomUUID(),
    key = c.newChatKey();
  const keys = await Promise.all(
    s.participants
      .slice(0, 200)
      .map(async (p: Participant) => ({
        keyId,
        to: p.id,
        wrapped: await c.wrapChatKey(key, conv!.me, p.publicKey, chat, keyId),
      })),
  );
  const next = await chatKeysAction(chat, portal, {
    op: "share",
    publicKey: conv.me.publicKey,
    create: keyId,
    keys,
  });
  if (!next)
    throw Error(
      "Couldn't set up encryption for this chat. Check your connection and try again.",
    );
  conv.keys.set(keyId, key);
  conv.state = next;
  conv.syncedAt = Date.now();
  notify();
  return { keyId, key };
}

/** Seals what a message says (and its file's key) for the conversation. */
export async function sealMessage(
  chat: string,
  portal: boolean,
  id: string,
  payload: c.Payload,
): Promise<string> {
  const { keyId, key } = await sendKey(chat, portal);
  const body = await c.seal(payload, key, keyId, chat, id);
  opened.set(`${chat}|${id}|${body}`, { sealed: true, payload });
  return body;
}

/** A message body as shown: plain (sent before encryption), opened, or still waiting for its key. */
export type Opened = {
  sealed: boolean;
  payload: c.Payload | null;
  problem?: "waiting" | "broken";
};

export async function openMessage(
  chat: string,
  portal: boolean,
  id: string,
  body: string,
  { fetchKeys = true } = {},
): Promise<Opened> {
  if (!c.isSealed(body)) return { sealed: false, payload: { t: body } };
  const cacheKey = `${chat}|${id}|${body}`;
  const done = opened.get(cacheKey);
  if (done) return done;
  const keyId = c.sealedKeyId(body)!;
  let conv = convs.get(slot(chat, portal));
  if (
    !conv?.keys.has(keyId) &&
    fetchKeys &&
    Date.now() - (conv?.syncedAt ?? 0) > 4000
  )
    conv = (await syncChatKeys(chat, portal)) ?? conv;
  const key = conv?.keys.get(keyId);
  if (!key) return { sealed: true, payload: null, problem: "waiting" };
  let out: Opened;
  try {
    out = { sealed: true, payload: await c.open(body, key, chat, id) };
  } catch {
    out = { sealed: true, payload: null, problem: "broken" };
  }
  opened.set(cacheKey, out);
  return out;
}

/**
 * The studio's key ring: every key this browser holds (so the chat list can show last messages)
 * and, for conversations where someone is waiting, a sync that hands them the key. Runs on the
 * dashboard at most once a minute (`force` to run now).
 */
let ringAt = 0,
  ringRun: Promise<void> | null = null;
export function keepChatKeys(force = false): Promise<void> {
  if (!e2eSupported() || (!force && Date.now() - ringAt < 60_000))
    return ringRun ?? Promise.resolve();
  ringAt = Date.now();
  ringRun = (async () => {
    const me = await deviceKey("studio");
    const ring = await chatKeyRingAction(me.publicKey);
    if (!ring) return;
    const byChat = new Map<string, WrappedKey[]>();
    for (const k of ring.keys)
      byChat.set(k.clientId, [...(byChat.get(k.clientId) ?? []), k]);
    for (const [chat, keys] of byChat)
      await absorb(await conversation(chat, false), keys);
    for (const chat of ring.waiting) await syncChatKeys(chat, false);
    notify();
  })().catch(() => {});
  return ringRun;
}

export interface ChatSecurity {
  ready: boolean;
  code: string[] | null;
  studio: number;
  client: number;
  locked: boolean;
}

/** For the encryption notice: the security code and how many devices are in the conversation. */
export function useChatSecurity(
  chat: string | null,
  portal: boolean,
): ChatSecurity {
  const [out, set] = useState<ChatSecurity>({
    ready: false,
    code: null,
    studio: 0,
    client: 0,
    locked: false,
  });
  useEffect(() => {
    if (!chat) return;
    let alive = true;
    const read = async () => {
      const conv = convs.get(slot(chat, portal));
      const s = conv?.state;
      if (!s) return;
      const code = await c.securityCode(
        chat,
        s.participants.map((p) => p.publicKey),
      );
      if (alive)
        set({
          ready: true,
          code,
          studio: s.participants.filter((p) => p.side === "studio").length,
          client: s.participants.filter((p) => p.side === "client").length,
          locked: !!s.current && !conv.keys.has(s.current),
        });
    };
    listeners.add(read);
    void read();
    return () => {
      alive = false;
      listeners.delete(read);
    };
  }, [chat, portal]);
  return out;
}

/** Re-renders when keys arrive (so "waiting for this message" bubbles can open). */
export function useKeysVersion(): number {
  const [n, set] = useState(0);
  useEffect(() => {
    const f = () => set((x) => x + 1);
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, []);
  return n;
}
