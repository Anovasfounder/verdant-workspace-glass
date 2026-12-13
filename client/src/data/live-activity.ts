import type { ActivityIcon, ActivityThumb } from "./activity";
import type { ClientProfile, ClientUpdate } from "./clients";
import type { Notice } from "./home";
import { totalOf, type PDoc, type PEvent, type Pipeline } from "./pipeline";

/*
 * The real activity feed for a signed-in studio, worked out from what it already has:
 * - every document's history (sent, opened, signed, changes asked, declined, paid…),
 * - each client's saved updates (profile created, project started),
 * - unread chats (from the inbox).
 * One list feeds the bell, the home "Recent notifications" and each client's Updates tab.
 * `byClient` marks what the client (not you) did: only those are notifications.
 */
export interface Happening {
  id: string;
  /** ISO time; sorts the feeds, newest first. */
  at: string;
  clientId?: string | undefined;
  subject: string;
  verb: string;
  icon: ActivityIcon;
  thumb: ActivityThumb;
  /** The section a tap opens. */
  sheet: string;
  byClient: boolean;
  kind: ClientUpdate["kind"];
  tone: Notice["tone"];
}

/** An unread conversation, as the inbox reports it. */
export interface UnreadThread { clientId: string; unread: number; at: string; kind?: "normal" | "revision" | "payment" | "update" }

const docName: Record<PDoc["kind"], string> = { proposal: "proposal", contract: "contract", nda: "NDA", invoice: "invoice", receipt: "receipt" };
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function fromEvent(d: PDoc, e: PEvent, n: number, clientId: string | undefined): Happening | null {
  const label = `${docName[d.kind]} ${d.number}`;
  const base = { id: `doc-${d.id}-${n}`, at: e.at, clientId, sheet: "documents", kind: "doc" as const, tone: "info" as const };
  const you = { ...base, subject: e.who === "lee" ? "Lee" : "You", byClient: false, thumb: "doc" as const };
  const them = { ...base, subject: d.client, byClient: true };
  const t = e.text;
  if (t === "Created" || t === "Drafted by Lee") return { ...you, verb: `drafted the ${label} for ${d.client}`, icon: "upload" };
  if (t.startsWith("Sent by") || t.startsWith("Revised and resent")) return { ...you, verb: `${t.startsWith("Revised") ? "resent" : "sent"} the ${label} to ${d.client}`, icon: "upload" };
  if (t.startsWith("Reminder sent")) return { ...you, verb: `reminded ${d.client} about the ${label}`, icon: "message" };
  if (t === "Cancelled") return { ...you, verb: `cancelled the ${label}`, icon: "revision" };
  if (t === "Opened by client") return { ...them, verb: `opened the ${label}`, icon: "view", thumb: "doc" };
  if (t.startsWith("Signed by")) return { ...them, verb: `signed the ${label}`, icon: "sign", thumb: "signed", tone: "success" };
  if (t === "Says it is paid") return { ...them, verb: `says the ${label} is paid · check and confirm`, icon: "paid", thumb: "receipt", tone: "info" };
  if (t === "Payment not received yet") return { ...you, verb: `marked the payment for the ${label} as not received`, icon: "revision" };
  if (t === "Shared in the client portal") return { ...you, verb: `shared the ${label} in ${d.client}'s portal`, icon: "upload" };
  if (t.startsWith("Asked for changes") || t === "Requested changes") return { ...them, verb: `asked for changes to the ${label}`, icon: "revision", thumb: "doc" };
  if (t.startsWith("Declined")) return { ...them, verb: `declined the ${label}`, icon: "revision", thumb: "doc", tone: "neutral" };
  if (t.startsWith("Paid by")) return { ...them, verb: `paid the ${label} · ${inr(totalOf(d))}`, icon: "paid", thumb: "receipt", tone: "success", kind: "payment", sheet: "money" };
  if (t.startsWith("Payment recorded")) return { ...you, verb: `recorded ${inr(totalOf(d))} from ${d.client} for the ${label}`, icon: "paid", thumb: "receipt", tone: "success", kind: "payment", sheet: "money" };
  if (t.startsWith("Issued automatically")) return null; // the receipt: the payment above already says it
  return { ...(e.who === "client" ? them : you), verb: `${t.charAt(0).toLowerCase()}${t.slice(1)} · ${label}`, icon: "upload", thumb: "doc" };
}

/** Unread counts can predate a studio reply. Only an incoming message can trigger an alert. */
export function incomingThreads(inbox: Record<string, {
  unread: number;
  last: { client: boolean; mine: boolean; sent: string; kind?: UnreadThread["kind"] } | null;
  lastIncoming?: { sent: string; kind: UnreadThread["kind"] } | null;
}>): UnreadThread[] {
  return Object.entries(inbox).flatMap(([clientId, { unread, last, lastIncoming }]) => {
    const incoming = lastIncoming ?? (unread > 0 && last?.client && !last.mine ? last : null);
    return incoming ? [{ clientId, unread, at: incoming.sent, ...(incoming.kind ? { kind: incoming.kind } : {}) }] : [];
  });
}

const updateIcon: Record<ClientUpdate["kind"], ActivityIcon> = { payment: "paid", doc: "upload", project: "upload", message: "message" };

export function happenings(p: Pipeline, clients: Pick<ClientProfile, "id" | "name" | "company" | "updates">[], unread: UnreadThread[] = []): Happening[] {
  const byCompany = new Map(clients.map((c) => [c.company.trim().toLowerCase(), c.id]));
  const out: Happening[] = [];
  for (const d of p.docs) {
    const clientId = d.clientId ?? byCompany.get(d.client.trim().toLowerCase());
    d.history.forEach((e, n) => { const h = fromEvent(d, e, n, clientId); if (h) out.push(h); });
  }
  for (const c of clients) {
    for (const u of c.updates) {
      if (!u.at) continue; // only dated updates can be placed in time
      out.push({ id: `upd-${c.id}-${u.id}`, at: u.at, clientId: c.id, subject: c.company || c.name, verb: u.text.charAt(0).toLowerCase() + u.text.slice(1), icon: updateIcon[u.kind], thumb: "doc", sheet: "clients", byClient: false, kind: u.kind, tone: "neutral" });
    }
  }
  for (const t of unread) {
    if (t.unread < 1 && !t.kind) continue;
    const c = clients.find((x) => x.id === t.clientId);
    if (!c) continue;
    const revision = t.kind === "revision";
    out.push({ id: `chat-${t.clientId}-${t.at}`, at: t.at, clientId: t.clientId, subject: c.name || c.company,
      verb: revision ? "requested a revision" : t.unread > 1 ? `sent you ${t.unread} messages` : "sent you a message",
      icon: revision ? "revision" : "message", thumb: "chat", sheet: "chats", byClient: true, kind: "message", tone: "neutral" });
  }
  return out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/** One client's timeline (everything, yours and theirs), newest first. */
export const forClient = (all: Happening[], clientId: string) => all.filter((h) => h.clientId === clientId);

/** Notifications: what clients did, newest first, minus the ones dismissed on Home. */
export const notifications = (all: Happening[], dismissed: readonly string[] = [], max = 20) =>
  all.filter((h) => h.byClient && !dismissed.includes(h.id)).slice(0, max);
