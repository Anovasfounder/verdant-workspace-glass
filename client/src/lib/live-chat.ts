import { messageReceived, playSound } from "@/lib/chime";
import { dayLabel, MAX_MESSAGE } from "./messages";
import { useEffect, useMemo, useRef, useState } from "react";
import { realtimeClient } from "./realtime";
import { fileUrl, MAX_BYTES, mediaMimes, type DisplayAttachment } from "./attachments";
import { encryptFile, type FileSecret } from "./e2e/crypto";
import { openMessage, sealMessage, syncChatKeys, useKeysVersion } from "./e2e/chat-keys";
import {
  chatAction,
  prepareUpload,
  type Command,
  type Message,
} from "@/app/actions/chat";
import type { ChatMsg } from "@/data/chats";
import { useDemoChat } from "./demo-live";
import { isDemo } from "./store";

export function asChat(
  m: LiveMessage,
  portal = false,
  clientId?: string | null,
): ChatMsg {
  return {
    ...(m.attachment && clientId
      ? { attachment: shownFile(m, m.url ?? fileUrl(clientId, portal, m.id)) }
      : {}),
    id: m.id,
    text: m.locked ? lockedText(m.locked, portal) : m.text,
    ...(m.locked ? { locked: m.locked } : {}),
    ...(m.sealed ? { sealed: true } : {}),
    day: dayLabel(m.sent),
    ...(m.name ? {author:m.name} : {}),
    ...(m.round ? {round:m.round} : {}),
    ...(m.amount !== undefined ? {amount:m.amount} : {}),
    kind: m.kind,
    from: m.client === portal ? "me" : "them",
    time: new Date(m.sent).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    }),
    ...(m.kind === "revision" ? { status: m.done ? "done" : "open" } : {}),
    ...(m.pending ? { pending: true } : {}),
  };
}

/** An encrypted file shows under its real name and type, which only the sealed message knows. */
function shownFile(m: LiveMessage, url: string): DisplayAttachment {
  const f = m.secret;
  if (!f) return { ...m.attachment!, url };
  return { name: f.n, size: f.s, type: mediaMimes.includes(f.m) ? (f.m.startsWith("video/") ? "video" : "image") : "file", url, secret: f };
}

/** What a sealed message this browser can't open yet says instead. */
export function lockedText(problem: "waiting" | "broken", portal: boolean) {
  if (problem === "broken") return "This message couldn't be decrypted on this device.";
  return portal
    ? "Waiting for this message. It appears once your studio is next online."
    : "Waiting for this message. It appears once someone who has it opens this chat.";
}

/**
 * A message as shown: `pending` while it is still on its way to the server; `sealed` when it is
 * end-to-end encrypted (its text is already opened here), `locked` when this browser can't open it
 * yet, `secret` for an encrypted file's key.
 */
export type LiveMessage = Message & { pending?: boolean; sealed?: boolean; locked?: "waiting" | "broken"; secret?: FileSecret; /** Sample chats on /demo: where the file is, and a payment's amount. */ url?: string; amount?: number };
/** A change as the screen asks for it: plain text (and a file's key), sealed just before it is sent. */
export type ChatCommand = Command & { file?: FileSecret };
type Change = { chat: string; at: string; cmd: Exclude<ChatCommand, { op: "read" }> };

/** Opens every sealed message of a page that this browser has the key for. */
async function decode(chat: string, portal: boolean, rows: Message[]): Promise<LiveMessage[]> {
  return Promise.all(rows.map(async (m) => {
    const o = await openMessage(chat, portal, m.id, m.text);
    if (!o.sealed) return m;
    if (!o.payload) return { ...m, sealed: true, locked: o.problem ?? "waiting", text: "" };
    return { ...m, sealed: true, text: o.payload.t, ...(o.payload.f ? { secret: o.payload.f } : {}) };
  }));
}

/**
 * Lays the changes still waiting for the server over the last page it sent, so a send, edit,
 * delete or "done" shows at once. Each change drops off when its request settles: by then the
 * page already holds the server's version (or, if it failed, the original comes back).
 */
export function withChanges(
  ms: Message[],
  changes: Change[],
  chat: string,
  portal: boolean,
): LiveMessage[] {
  let out: LiveMessage[] = ms;
  for (const { chat: c, at, cmd } of changes) {
    if (c !== chat) continue;
    if (cmd.op === "send") {
      if (!out.some((m) => m.id === cmd.id))
        out = [...out, { id: cmd.id, seq: Number.MAX_SAFE_INTEGER, mine: true, client: portal, sent: at, kind: cmd.kind, text: cmd.text, done: false, pending: true, sealed: true }];
    } else if (cmd.op === "edit") out = out.map((m) => (m.id === cmd.id ? { ...m, text: cmd.text } : m));
    else if (cmd.op === "delete") out = out.filter((m) => m.id !== cmd.id);
    else out = out.map((m) => (m.id === cmd.id ? { ...m, done: cmd.done } : m));
  }
  return out;
}

const empty: LiveMessage[] = [];
/** A conversation: from the server, or the sample one kept in this browser on /demo. */
export function useLiveChat(id: string | null, portal = false): ReturnType<typeof useServerChat> {
  const demo = isDemo();
  const live = useServerChat(demo ? null : id, portal);
  const sample = useDemoChat(demo ? id : null, portal);
  return demo ? sample : live;
}

function useServerChat(id: string | null, portal: boolean) {
  const uploaded = useRef(
    new WeakMap<File, { client: string; message: string; upload: { name: string; size: number }; secret: FileSecret }>(),
  );
  const [failed, retry] = useState<{ id: string; cmd: ChatCommand } | null>(null);
  // Files' keys by message id, so an edited caption keeps its file readable.
  const secrets = useRef(new Map<string, FileSecret>());
  const [state, set] = useState<{
    id: string;
    messages: Message[];
    error: string;
    more: boolean;
  }>({ id: "", messages: [], error: "", more: false });
  const [api, bind] = useState<{
    id: string;
    run: (cmd: ChatCommand) => Promise<void>;
  }>();
  useEffect(() => {
    if (!id) return;
    const client = realtimeClient("chat");
    let channel: ReturnType<NonNullable<typeof client>["channel"]> | undefined;
    let newest: number | undefined;
    let pending = false;
    let version = -1,
      closed = false,
      reading = false,
      connected = false;
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!closed && !document.hidden) void run({ op: "read" });
      }, 150);
    }
    async function run(cmd: ChatCommand) {
      const read = cmd.op === "read",
        older = read && cmd.before !== undefined;
      if (closed && !(cmd.op === "send" && cmd.upload)) return;
      if (read && reading) {
        pending = true;
        return;
      }
      const previousVersion = version;
      if (read) reading = true;
      // Text leaves this browser only sealed with the conversation's key.
      let wire: Command | null = cmd;
      if (cmd.op === "send" || cmd.op === "edit") {
        const { file, ...rest } = cmd;
        const secret = file ?? secrets.current.get(cmd.id);
        wire = cmd.text.length > MAX_MESSAGE ? null : await sealMessage(id!, portal, cmd.id, { t: cmd.text, ...(secret ? { f: secret } : {}) })
          .then((text) => ({ ...rest, text }) as Command)
          .catch(() => null);
      }
      const page = wire
        ? await chatAction(
            id!,
            portal,
            read && !older && version >= 0 ? { op: "read", version } : wire,
          ).catch(() => null)
        : null;
      if (read) {
        reading = false;
        if (pending) {
          pending = false;
          refresh();
        }
      }
      if (page && cmd.op === "send") playSound("message-sent");
      if (page && cmd.op === "delete") playSound("delete");
      if (!page && cmd.op === "send" && cmd.upload)
        throw Error(
          "File uploaded, but the message was not saved. Retry send.",
        );
      if (closed) return;
      if (!page) {
        if (read && version !== previousVersion) return;
        if (read) version = -1;
        else retry({ id: id!, cmd });
        set((prev) => ({
          id: id!,
          messages: read || prev.id !== id ? [] : prev.messages,
          more: false,
          error: read
            ? "Chat unavailable. Check your access."
            : "Message change failed. Please try again.",
        }));
        return;
      }
      if (!read) retry(null);
      if (!channel && client) {
        channel = client
          .channel("chat-" + page.topic)
          .on("broadcast", { event: "refresh" }, refresh)
          .subscribe((status) => {
            connected = status === "SUBSCRIBED";
            if (connected) refresh();
          });
      }
      if (!read)
        void channel
          ?.send({ type: "broadcast", event: "refresh", payload: {} })
          .catch(() => {});
      if (page.version < version || !page.messages) return;
      if (older && version !== page.version) {
        refresh();
        return;
      }
      version = page.version;
      const rows = page.messages;
      // The first page establishes the baseline. Edits, retries and older pages stay quiet.
      if (!older) {
        const previous = newest;
        newest = Math.max(previous ?? 0, ...rows.map((m) => m.seq));
        if (previous !== undefined) {
          for (const m of rows) {
            if (m.seq > previous && !m.mine && m.client !== portal) {
              messageReceived(portal ? `portal-${id}-${m.id}` : `chat-${id}-${m.sent}`);
            }
          }
        }
      }
      set((prev) => ({
        id: id!,
        messages: older ? [...rows, ...prev.messages] : rows,
        more: rows.length === 50,
        error: "",
      }));
    }
    bind({ id, run });
    // Join the conversation's encryption (and hand keys to anyone waiting) while the page loads.
    void syncChatKeys(id, portal);
    void run({ op: "read" });
    let ticks = 0;
    const interval = setInterval(() => {
      if (!connected || ++ticks % 10 === 0) refresh();
    }, 3000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      closed = true;
      clearInterval(interval);
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      if (channel) void client?.removeChannel(channel);
    };
  }, [id, portal]);
  const [changes, setChanges] = useState<Change[]>([]);
  // Pages arrive sealed; open them here (again when new keys arrive for messages still waiting).
  const keys = useKeysVersion();
  const [opened, setOpened] = useState<{ id: string; rows: Message[]; messages: LiveMessage[] }>({ id: "", rows: [], messages: [] });
  useEffect(() => {
    if (!id || state.id !== id) return;
    let alive = true;
    void decode(id, portal, state.messages).then((messages) => {
      if (!alive) return;
      for (const m of messages) if (m.secret) secrets.current.set(m.id, m.secret);
      setOpened({ id, rows: state.messages, messages });
    });
    return () => { alive = false; };
  }, [id, portal, state.id, state.messages, keys]);
  const waiting = opened.messages.some((m) => m.locked === "waiting");
  useEffect(() => {
    if (!id || !waiting) return;
    const t = setInterval(() => void syncChatKeys(id, portal), 20000);
    return () => clearInterval(t);
  }, [id, portal, waiting]);
  const active = state.id === id && opened.id === id;
  const shown = useMemo(
    () => (active ? withChanges(opened.messages, changes, id!, portal) : empty),
    [active, opened.messages, changes, id, portal],
  );
  const raw = api?.id === id ? api?.run : undefined;
  // Every change but a read (and a file send, which shows its own progress) shows at once.
  const run =
    raw && id
      ? async (cmd: ChatCommand) => {
          if (cmd.op === "read" || (cmd.op === "send" && cmd.upload)) return raw(cmd);
          const change: Change = { chat: id, at: new Date().toISOString(), cmd };
          setChanges((l) => [...l, change]);
          try {
            await raw(cmd);
          } finally {
            setChanges((l) => l.filter((x) => x !== change));
          }
        }
      : undefined;
  return {
    upload:
      id && run
        ? async (file: File, progress: (percent: number) => void) => {
            const previous = uploaded.current.get(file);
            if (previous?.client === id) {
              await run({ op: "send", id: previous.message, text: file.name, kind: "normal", upload: previous.upload, file: previous.secret });
              uploaded.current.delete(file);
              return;
            }
            // The file is encrypted here with its own key; the server stores only ciphertext.
            const { blob, secret } = await encryptFile(await file.arrayBuffer(), file.type, file.name);
            if (blob.size > MAX_BYTES) throw Error("That file is over 25 MB.");
            const upload = { name: "encrypted-file", size: blob.size };
            const grant = await prepareUpload(id, portal, upload);
            if (!grant.url) throw Error(grant.error);
            await new Promise<void>((resolve, reject) => {
              const req = new XMLHttpRequest();
              req.open("PUT", grant.url);
              req.setRequestHeader("Content-Type", "application/octet-stream");
              req.setRequestHeader("Cache-Control", "max-age=0");
              req.timeout = 300000;
              req.upload.onprogress = (e) => {
                if (e.lengthComputable)
                  progress(Math.round((e.loaded * 100) / e.total));
              };
              const fail = () =>
                reject(Error("Upload failed. Try sending again."));
              req.onerror = req.ontimeout = req.onabort = fail;
              req.onload = () =>
                req.status >= 200 && req.status < 300 ? resolve() : fail();
              req.send(blob);
            });
            uploaded.current.set(file, { client: id, message: grant.id, upload, secret });
            await run({ op: "send", id: grant.id, text: file.name, kind: "normal", upload, file: secret });
            uploaded.current.delete(file);
          }
        : undefined,
    retry: failed?.id === id && failed ? () => run?.(failed.cmd) : null,
    messages: shown,
    /** True until the first page of this conversation arrives (or fails). */
    loading: !!id && !active,
    error: active ? state.error : "",
    run,
    older:
      active && state.more
        ? () => run?.({ op: "read", before: state.messages[0]!.seq })
        : null,
    send: (text: string, kind: ChatMsg["kind"] = "normal") =>
      run?.({ op: "send", text, kind, id: crypto.randomUUID() }),
  };
}

/** Tells whoever has this conversation open (and the studio's notifications) that it changed. */
export function pingChat(topic: string) {
  const client = realtimeClient("chat");
  void client?.channel("chat-" + topic).send({ type: "broadcast", event: "refresh", payload: {} }).catch(() => {});
}
