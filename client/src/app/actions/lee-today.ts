"use server";

// Lee's Today list for the signed-in owner (drizzle/0037_lee_brain.sql). Reading it refreshes it first
// when the last scan is older than 10 minutes, so it's current whenever Lee is opened.
import { sql } from "drizzle-orm";
import { z } from "zod";
import { asUser, dbConfigured } from "@/db/client";
import type { TodayItem } from "@/data/lee-brain";
import type { MailKind } from "@/data/lee-autopilot";
import { refreshMine, sendNow } from "@/server/lee-brain";
import { requireDbActor } from "@/server/auth";

export type TodayList = { scanned: string | null; items: (TodayItem & { state: string })[] };
const empty: TodayList = { scanned: null, items: [] };

async function read(userId: string): Promise<TodayList> {
  const [r] = await asUser(userId, (d) => [d.execute(sql`select app.lee_today() as v`)] as const);
  return ((r.rows[0] as { v: TodayList | null } | undefined)?.v) ?? empty;
}

export async function leeTodayAction(fresh = false): Promise<TodayList> {
  if (!dbConfigured) return empty;
  try {
    const { userId } = await requireDbActor();
    let list = await read(userId);
    if (fresh || !list.scanned || Date.now() - Date.parse(list.scanned) > 10 * 60_000) {
      if (await refreshMine(userId)) list = await read(userId);
    }
    return list;
  } catch {
    return empty;
  }
}

const setShape = z.object({ key: z.string().min(1).max(300), state: z.enum(["open", "later", "done"]), until: z.iso.datetime({ offset: true }).optional() });

export async function setTodayAction(input: z.input<typeof setShape>): Promise<boolean> {
  const p = setShape.safeParse(input);
  if (!dbConfigured || !p.success) return false;
  try {
    const { userId } = await requireDbActor();
    const [r] = await asUser(userId, (d) => [d.execute(sql`select app.lee_today_set(${p.data.key}, ${p.data.state}, ${p.data.until ?? null}::timestamptz) as v`)] as const);
    return (r.rows[0] as { v: boolean }).v;
  } catch {
    return false;
  }
}

/** Lee's emails from the last 30 days (owner and admins; others get none). */
export type OutboxItem = { id: string; kind: MailKind; ref: string; step: number; to: string; client: string | null; subject: string; status: "held" | "queued" | "sending" | "sent" | "failed" | "skipped" | "stopped"; sendAfter: string; created: string; done: string | null; error: string | null; reply?: { verdict: string; summary: string; at: string } | null };

export async function leeOutboxAction(): Promise<OutboxItem[]> {
  if (!dbConfigured) return [];
  try {
    const { userId } = await requireDbActor();
    const [r] = await asUser(userId, (d) => [d.execute(sql`select app.lee_outbox() as v`)] as const);
    return ((r.rows[0] as { v: OutboxItem[] } | undefined)?.v) ?? [];
  } catch {
    return [];
  }
}

export async function stopLeeEmailAction(id: string): Promise<boolean> {
  if (!dbConfigured || !z.uuid().safeParse(id).success) return false;
  try {
    const { userId } = await requireDbActor();
    const [r] = await asUser(userId, (d) => [d.execute(sql`select app.lee_outbox_stop(${id}::uuid) as v`)] as const);
    return (r.rows[0] as { v: boolean }).v;
  } catch {
    return false;
  }
}

/** What happened to an email the owner asked to go now. */
export type SendNow = { ok: true; sent: boolean; note: string } | { ok: false; message: string };
const outcome = (o: { status: string; error: string | null } | undefined): SendNow =>
  o?.status === "sent" ? { ok: true, sent: true, note: "Sent." }
    : o?.status === "failed" ? { ok: false, message: `It didn't send: ${o.error ?? "the email service refused it"}. Try again in a minute.` }
      : o?.status === "skipped" ? { ok: false, message: o.error ?? "Lee didn't send it: it isn't needed any more." }
        : { ok: true, sent: false, note: "It's on its way with Lee's next check, within the hour." };

/** Sends an email Lee wrote and is holding ("Ask me") or waiting to send, right now (owner and admins). */
export async function sendLeeEmailAction(id: string): Promise<SendNow> {
  if (!dbConfigured || !z.uuid().safeParse(id).success) return { ok: false, message: "Couldn't find that email." };
  try {
    const { userId } = await requireDbActor();
    const [r] = await asUser(userId, (d) => [d.execute(sql`select app.lee_outbox_now(${id}::uuid) as v`)] as const);
    if (!(r.rows[0] as { v: boolean }).v) return { ok: false, message: "That one already went, or was stopped." };
    return outcome((await sendNow(userId, [id])).get(id));
  } catch {
    return { ok: false, message: "Couldn't send that one." };
  }
}

const clientOrLead = (d: { clientId?: string | undefined }) => (d.clientId ? "client" : "lead");
const mailShape = z.object({ clientId: z.string().min(1).max(200).optional(), leadId: z.string().min(1).max(200).optional(), subject: z.string().trim().min(1).max(200), text: z.string().trim().min(1).max(6000) });

/**
 * An email to one of the studio's clients that the owner (or an admin) confirmed in Lee's chat. It goes
 * to the address saved on the client, from "<studio> via Quicklee", now; a reply is read like any other.
 */
export async function emailClientAction(input: z.input<typeof mailShape>): Promise<SendNow> {
  const p = mailShape.safeParse(input);
  if (!dbConfigured) return { ok: false, message: "Emailing works in your real workspace, not in the demo." };
  if (!p.success || !(p.data.clientId || p.data.leadId)) return { ok: false, message: "The email needs a subject and a message." };
  try {
    const { userId } = await requireDbActor();
    const { clientId, leadId, subject, text } = p.data;
    const [r] = await asUser(userId, (d) => [clientId
      ? d.execute(sql`select app.lee_mail_client(${clientId}, ${subject}, ${text}) as v`)
      : d.execute(sql`select app.lee_mail_lead(${leadId!}, ${subject}, ${text}) as v`)] as const);
    const id = (r.rows[0] as { v: string }).v;
    return outcome((await sendNow(userId, [id])).get(id));
  } catch (e) {
    const m = String((e as Error)?.message ?? "");
    return { ok: false, message: m.includes("lee_outbox:cap") ? "That's 20 emails from chat today, the most for one day. Try again tomorrow."
      : m.includes("lee_outbox:client") ? (clientOrLead(p.data) === "lead" ? "This lead has no email: they left a phone number, or none." : "This client has no valid email saved. Add one in Clients first.")
        : m.includes("lee_outbox:role") ? "Only the owner or an admin can email clients through Lee." : "Couldn't send the email." };
  }
}
