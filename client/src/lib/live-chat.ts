import { dayLabel } from "./messages";
import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { fileUrl, mediaMimes } from "./attachments";
import {
  chatAction,
  prepareUpload,
  type Command,
  type Message,
} from "@/app/actions/chat";
import type { ChatMsg } from "@/data/chats";

function transport() {
  const url = process.env["NEXT_PUBLIC_SUPABASE_URL"],
    key = process.env["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"];
  return url && key
    ? createClient(url, key, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      })
    : null;
}
let socket: ReturnType<typeof transport>;
export function asChat(
  m: LiveMessage,
  portal = false,
  clientId?: string | null,
): ChatMsg {
  return {
    ...(m.attachment && clientId
      ? {
          attachment: { ...m.attachment, url: fileUrl(clientId, portal, m.id) },
        }
      : {}),
    id: m.id,
    text: m.text,
    day: dayLabel(m.sent),
    ...(m.name ? {author:m.name} : {}),
    ...(m.round ? {round:m.round} : {}),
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

/** A message as shown: `pending` while it is still on its way to the server. */
export type LiveMessage = Message & { pending?: boolean };
type Change = { chat: string; at: string; cmd: Exclude<Command, { op: "read" }> };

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
        out = [...out, { id: cmd.id, seq: Number.MAX_SAFE_INTEGER, mine: true, client: portal, sent: at, kind: cmd.kind, text: cmd.text, done: false, pending: true }];
    } else if (cmd.op === "edit") out = out.map((m) => (m.id === cmd.id ? { ...m, text: cmd.text } : m));
    else if (cmd.op === "delete") out = out.filter((m) => m.id !== cmd.id);
    else out = out.map((m) => (m.id === cmd.id ? { ...m, done: cmd.done } : m));
  }
  return out;
}

const empty: LiveMessage[] = [];
export function useLiveChat(id: string | null, portal = false) {
  const uploaded = useRef(
    new WeakMap<File, { client: string; message: string }>(),
  );
  const [failed, retry] = useState<{ id: string; cmd: Command } | null>(null);
  const [state, set] = useState<{
    id: string;
    messages: Message[];
    error: string;
    more: boolean;
  }>({ id: "", messages: [], error: "", more: false });
  const [api, bind] = useState<{
    id: string;
    run: (cmd: Command) => Promise<void>;
  }>();
  useEffect(() => {
    if (!id) return;
    const client = (socket ??= transport());
    let channel: ReturnType<NonNullable<typeof client>["channel"]> | undefined;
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
    async function run(cmd: Command) {
      const read = cmd.op === "read",
        older = read && cmd.before !== undefined;
      if (closed && !(cmd.op === "send" && cmd.upload)) return;
      if (read && reading) {
        pending = true;
        return;
      }
      const previousVersion = version;
      if (read) reading = true;
      const page = await chatAction(
        id!,
        portal,
        read && !older && version >= 0 ? { op: "read", version } : cmd,
      ).catch(() => null);
      if (read) {
        reading = false;
        if (pending) {
          pending = false;
          refresh();
        }
      }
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
      set((prev) => ({
        id: id!,
        messages: older ? [...rows, ...prev.messages] : rows,
        more: rows.length === 50,
        error: "",
      }));
    }
    bind({ id, run });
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
  const active = state.id === id;
  const shown = useMemo(
    () => (active ? withChanges(state.messages, changes, id!, portal) : empty),
    [active, state.messages, changes, id, portal],
  );
  const raw = api?.id === id ? api?.run : undefined;
  // Every change but a read (and a file send, which shows its own progress) shows at once.
  const run =
    raw && id
      ? async (cmd: Command) => {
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
            const upload = { name: file.name, size: file.size };
            const previous = uploaded.current.get(file);
            if (previous?.client === id) {
              await run({
                op: "send",
                id: previous.message,
                text: file.name,
                kind: "normal",
                upload,
              });
              uploaded.current.delete(file);
              return;
            }
            const grant = await prepareUpload(id, portal, upload);
            if (!grant.url) throw Error(grant.error);
            await new Promise<void>((resolve, reject) => {
              const req = new XMLHttpRequest();
              req.open("PUT", grant.url);
              req.setRequestHeader(
                "Content-Type",
                mediaMimes.includes(file.type)
                  ? file.type
                  : "application/octet-stream",
              );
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
              req.send(file);
            });
            uploaded.current.set(file, { client: id, message: grant.id });
            await run({
              op: "send",
              id: grant.id,
              text: file.name,
              kind: "normal",
              upload,
            });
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
  const client = (socket ??= transport());
  void client?.channel("chat-" + topic).send({ type: "broadcast", event: "refresh", payload: {} }).catch(() => {});
}
