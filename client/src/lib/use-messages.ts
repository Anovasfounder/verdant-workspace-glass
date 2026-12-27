"use client";

// Live conversations for signed-in studios and allowed client devices. Messages show at once
// (optimistic) and are confirmed by the server; the list refreshes while the tab is visible.
// On /demo (no database) none of this runs: the screens keep their sample chats.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { markThreadReadAction, sendMessageAction, setRevisionAction } from "@/app/actions/messages";
import { portalMessagesAction, portalReadAction, portalSendAction } from "@/app/actions/device";
import type { ActionResult } from "@/lib/action-result";
import { mergePending, newMessageId, type Message, type MessageKind, type ThreadData } from "@/lib/messages";

/** Runs `fn` every `ms` while the tab is visible, and when it becomes visible again. */
export function usePoll(fn: () => void, ms: number, on = true) {
  const saved = useRef(fn);
  saved.current = fn;
  useEffect(() => {
    if (!on) return;
    const tick = () => { if (!document.hidden) saved.current(); };
    const t = setInterval(tick, ms);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); };
  }, [ms, on]);
}

const draft = (sender: Message["sender"], kind: MessageKind, body: string, round: number | null): Message => ({
  id: newMessageId(), sender, author: "", kind, body, round, status: kind === "revision" ? "open" : null, createdAt: new Date().toISOString(), readAt: null,
});
const nextRound = (ms: Message[]) => ms.reduce((r, m) => Math.max(r, m.round ?? 0), 0) + 1;

/**
 * The studio's threads. `fetch` loads them (every thread for Chats, or one client's for the
 * client profile); null while off or before the first load.
 */
export function useStudioThreads(fetch: () => Promise<ActionResult<ThreadData[]>>, on: boolean) {
  const [threads, setThreads] = useState<ThreadData[] | null>(null);
  const pending = useRef(new Map<string, Message[]>());
  const fetchRef = useRef(fetch);
  fetchRef.current = fetch;

  const load = useCallback(async () => {
    const r = await fetchRef.current();
    if (!r.ok) { if (r.error === "unauthorized") window.location.assign("/login"); return; }
    setThreads(r.data.map((t) => ({ ...t, messages: mergePending(t.messages, pending.current.get(t.clientId) ?? []) })));
  }, []);
  useEffect(() => { if (on) void load(); }, [on, load]);
  usePoll(load, 6000, on);

  const patch = (clientId: string, f: (ms: Message[]) => Message[]) =>
    setThreads((ts) => ts?.map((t) => (t.clientId === clientId ? { ...t, messages: f(t.messages) } : t)) ?? ts);
  const setPending = (clientId: string, f: (ms: Message[]) => Message[]) => pending.current.set(clientId, f(pending.current.get(clientId) ?? []));

  const send = async (clientId: string, kind: MessageKind, body: string) => {
    const current = threads?.find((t) => t.clientId === clientId)?.messages ?? [];
    const m = draft("studio", kind, body, kind === "revision" ? nextRound(current) : null);
    setPending(clientId, (ms) => [...ms, m]);
    patch(clientId, (ms) => [...ms, m]);
    const r = await sendMessageAction(clientId, { id: m.id, kind, body });
    setPending(clientId, (ms) => ms.filter((x) => x.id !== m.id));
    if (r.ok) patch(clientId, (ms) => ms.map((x) => (x.id === m.id ? r.data : x)));
    else { patch(clientId, (ms) => ms.filter((x) => x.id !== m.id)); toast.error(r.message); }
  };

  const setRevision = async (clientId: string, messageId: string, status: "open" | "done") => {
    const before = threads?.find((t) => t.clientId === clientId)?.messages.find((m) => m.id === messageId)?.status ?? "open";
    patch(clientId, (ms) => ms.map((m) => (m.id === messageId ? { ...m, status } : m)));
    const r = await setRevisionAction(messageId, status);
    if (!r.ok) { patch(clientId, (ms) => ms.map((m) => (m.id === messageId ? { ...m, status: before } : m))); toast.error(r.message); }
  };

  const markRead = (clientId: string) => {
    const t = threads?.find((x) => x.clientId === clientId);
    if (!t?.messages.some((m) => m.sender === "client" && !m.readAt)) return;
    const at = new Date().toISOString();
    patch(clientId, (ms) => ms.map((m) => (m.sender === "client" && !m.readAt ? { ...m, readAt: at } : m)));
    void markThreadReadAction(clientId);
  };

  return { threads, send, setRevision, markRead };
}

/** Set by DevicePortal: this client portal talks to the studio for real. */
export const PortalLive = createContext<{ permissions: string[]; /** /demo/client: the same screens over the sample data in this browser. */ demo?: boolean } | null>(null);
export const usePortalLive = () => useContext(PortalLive);

/** The client's conversation, for a device allowed in through a portal link. */
export function usePortalMessages(on: boolean) {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [ended, setEnded] = useState<string | null>(null);
  const pending = useRef<Message[]>([]);

  const load = useCallback(async () => {
    const r = await portalMessagesAction();
    if (!r.ok) { if (r.ended) setEnded(r.message); return; }
    setEnded(null);
    setMessages(mergePending(r.data, pending.current));
    if (r.data.some((m) => m.sender === "studio" && !m.readAt)) void portalReadAction();
  }, []);
  useEffect(() => { if (on) void load(); }, [on, load]);
  usePoll(load, 4000, on);

  const send = async (kind: "text" | "revision", body: string) => {
    const m = draft("client", kind, body, kind === "revision" ? nextRound(messages ?? []) : null);
    pending.current = [...pending.current, m];
    setMessages((ms) => [...(ms ?? []), m]);
    const r = await portalSendAction({ id: m.id, kind, body });
    pending.current = pending.current.filter((x) => x.id !== m.id);
    if (r.ok) setMessages((ms) => ms?.map((x) => (x.id === m.id ? r.data : x)) ?? ms);
    else { setMessages((ms) => ms?.filter((x) => x.id !== m.id) ?? ms); toast.error(r.message); if (r.ended) setEnded(r.message); }
  };

  return { messages, ended, send };
}
