// Messages between the studio and a client, as the database stores them (drizzle/0010_messages_security.sql),
// and the pure mapping onto the two chat screens: the studio's Chats (Thread / ChatMsg) and
// the client portal's Messages (CMsg). No server imports, so it is unit-tested.
import type { ChatMsg, Thread } from "@/data/chats";
import type { CMsg } from "@/data/clientMessages";
import type { Tint } from "@/data/home";

export type Sender = "studio" | "client";
export type MessageKind = "text" | "revision" | "update";
export interface Message {
  id: string; sender: Sender; author: string; kind: MessageKind; body: string;
  round: number | null; status: "open" | "done" | null; createdAt: string; readAt: string | null;
}
/** One client's conversation, as the studio's Chats lists it. */
export interface ThreadData { clientId: string; name: string; company: string; tint: Tint; project: string | null; messages: Message[] }

export const MAX_MESSAGE = 4000;
export const newMessageId = () => `m-${crypto.randomUUID()}`;

const DAY = 86_400_000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

/** "Today", "Yesterday", or "8 Dec" (with the year when it isn't this year). */
export function dayLabel(iso: string, now = new Date()) {
  const d = new Date(iso);
  const diff = Math.round((startOfDay(now) - startOfDay(d)) / DAY);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
}

/** For the studio: "me" is the studio, whoever on the team wrote it. */
export function toStudioMsg(m: Message): ChatMsg {
  return {
    id: m.id, from: m.sender === "studio" ? "me" : "them", kind: m.kind === "text" ? "normal" : m.kind, text: m.body, time: timeLabel(m.createdAt), day: dayLabel(m.createdAt),
    ...(m.kind === "revision" ? { round: m.round ?? 0, status: m.status ?? "open" } : {}),
  };
}

export const unreadCount = (ms: Message[]) => ms.filter((m) => m.sender === "client" && !m.readAt).length;

export function toThread(t: ThreadData): Thread {
  return {
    id: t.clientId, name: t.name, company: t.company, project: t.project ?? "No project yet", tint: t.tint,
    unread: unreadCount(t.messages), messages: t.messages.map(toStudioMsg),
  };
}

/** For the client: "me" is the client. Updates read as text; revision status in their words. */
export function toClientMsg(m: Message, now = new Date()): CMsg {
  const base = { id: m.id, from: m.sender === "client" ? "me" as const : "them" as const, time: timeLabel(m.createdAt), day: dayLabel(m.createdAt, now) };
  if (m.kind === "revision") return { ...base, kind: "revision", text: m.body, round: m.round ?? 0, status: m.status === "done" ? "done" : "requested" };
  return { ...base, kind: "text", text: m.kind === "update" ? `Update · ${m.body}` : m.body };
}

/**
 * Server list + messages this screen sent that the server hasn't returned yet (so a poll that
 * lands mid-send doesn't make a message blink out). Oldest first, no duplicates.
 */
export function mergePending(server: Message[], pending: Message[]): Message[] {
  const have = new Set(server.map((m) => m.id));
  const rest = pending.filter((m) => !have.has(m.id));
  return rest.length ? [...server, ...rest] : server;
}
