import "server-only";

// Lee's brain, server side (src/data/lee-brain.ts has the rules, drizzle/0037_lee_brain.sql the storage).
// runBrain: the hourly pass over every workspace (`/api/lee/brain`, called by the GitHub Actions
// schedule and Vercel's daily cron). The database hands out one run token per 45 minutes, so calling
// the route more often does nothing. refreshMine: the owner's own workspace, when they open Lee.
import { sql } from "drizzle-orm";
import { asDevice, asUser, dbConfigured } from "@/db/client";
import { brainToday, type BrainFacts } from "@/data/lee-brain";
import { autopilot, plannedClientMails, REVIEW_LINK, stillSend, workHours, type AutoFacts, type OutboxRow } from "@/data/lee-autopilot";
import { newSecret, sha256 } from "@/server/client-access";
import { replyAddress } from "@/data/lee-replies";
import { skillAllowed } from "@/data/lee-skills";
import { sendEmail } from "@/server/email";

type Row = Record<string, unknown>;
const first = (r: { rows: unknown[] }) => (r.rows[0] as Row | undefined)?.["v"];

/** Facts from the database, made safe for the rules (anything odd is left out, never thrown on). */
export function cleanAuto(raw: unknown): AutoFacts {
  const f = (raw ?? {}) as Record<string, unknown>;
  const list = (x: unknown) => (Array.isArray(x) ? x.filter((v) => v && typeof v === "object") : []);
  return {
    ...cleanFacts(raw),
    auto: f["auto"] ?? null,
    off: Array.isArray(f["off"]) ? f["off"] : [],
    studio: typeof f["studio"] === "string" ? f["studio"] : "",
    ownerEmail: typeof f["ownerEmail"] === "string" ? f["ownerEmail"] : null,
    clients: list(f["clients"]).filter((c) => typeof c.id === "string" && typeof c.email === "string") as AutoFacts["clients"],
    outbox: list(f["outbox"]).filter((r) => typeof r.ref === "string" && typeof r.created === "string") as OutboxRow[],
    done: list(f["done"]).filter((p) => typeof p.id === "string" && typeof p.clientId === "string" && typeof p.at === "string") as AutoFacts["done"] & object,
    reviewed: Array.isArray(f["reviewed"]) ? (f["reviewed"] as unknown[]).filter((x): x is string => typeof x === "string") : [],
  };
}

export function cleanFacts(raw: unknown): BrainFacts {
  const f = (raw ?? {}) as Partial<Record<keyof BrainFacts, unknown>>;
  const list = (x: unknown) => (Array.isArray(x) ? x.filter((v) => v && typeof v === "object") : []);
  return {
    docs: list(f.docs).filter((d) => Array.isArray(d.lines) && Array.isArray(d.history) && typeof d.number === "string") as BrainFacts["docs"],
    leads: list(f.leads).filter((l) => typeof l.id === "string" && typeof l.name === "string") as BrainFacts["leads"],
    projects: list(f.projects).filter((p) => typeof p.id === "string") as BrainFacts["projects"],
    meetings: list(f.meetings).filter((m) => typeof m.start === "string") as BrainFacts["meetings"],
    replies: list((f as Record<string, unknown>)["replies"]).filter((r) => typeof r.ref === "string" && typeof r.verdict === "string" && typeof r.at === "string") as NonNullable<BrainFacts["replies"]>,
  };
}

const itemsFor = (raw: unknown, now: Date) => {
  const f = cleanAuto(raw);
  return JSON.stringify(skillAllowed(f.off as string[], "today") ? brainToday(f, now) : []);
};

export async function runBrain(now = new Date()): Promise<{ ran: boolean; workspaces: number; failed: number; sent?: number }> {
  if (!dbConfigured) return { ran: false, workspaces: 0, failed: 0 };
  const [claim] = await asDevice((d) => [d.execute(sql`select app.brain_claim() as v`)] as const);
  const token = first(claim) as string | null;
  if (!token) return { ran: false, workspaces: 0, failed: 0 };
  const [queue] = await asDevice((d) => [d.execute(sql`select * from app.brain_queue(${token}::uuid, 500)`)] as const);
  const rows = queue.rows as { workspace_id: string; user_id: string }[];
  let failed = 0, sent = 0;
  const started = Date.now();
  for (const w of rows) {
    if (Date.now() - started > 50_000) break; // the rest go first next hour (least recently scanned first)
    try {
      const [facts] = await asDevice((d) => [d.execute(sql`select app.brain_facts(${token}::uuid, ${w.workspace_id}::uuid) as v`)] as const);
      const f = cleanAuto(first(facts));
      const { items, mails } = autopilot(f, skillAllowed(f.off as string[], "today"), now);
      await asDevice((d) => [
        d.execute(sql`select app.brain_save(${token}::uuid, ${w.workspace_id}::uuid, ${w.user_id}::uuid, ${JSON.stringify(items)}::jsonb)`),
        ...(mails.length ? [d.execute(sql`select app.brain_outbox_add(${token}::uuid, ${w.workspace_id}::uuid, ${JSON.stringify(mails)}::jsonb)`)] : []),
      ] as unknown as readonly [ReturnType<typeof d.execute>]);
      sent += (await sendDue(token, w.workspace_id, f, now)).sent;
    } catch {
      failed++;
    }
  }
  console.info(`[lee-brain] scanned ${rows.length - failed} of ${rows.length} workspaces, sent ${sent} emails, in ${Date.now() - started} ms`);
  return { ran: true, workspaces: rows.length, failed, sent };
}

type Outcome = { status: "sent" | "failed" | "skipped" | "queued"; error: string | null };
/**
 * Sends what's due for one workspace, checking each again first (paid since? paused? stopped?).
 * `byHand`: ids the owner just asked to send, which go now whatever the hour.
 */
async function sendDue(token: string, ws: string, f: AutoFacts, now: Date, byHand: ReadonlySet<string> = new Set()): Promise<{ sent: number; outcomes: Map<string, Outcome> }> {
  const [taken] = await asDevice((d) => [d.execute(sql`select app.brain_outbox_take(${token}::uuid, ${ws}::uuid) as v`)] as const);
  const rows = (first(taken) ?? []) as (OutboxRow & { id: string; text: string })[];
  let sent = 0;
  const outcomes = new Map<string, Outcome>();
  for (const row of rows) {
    let status: "sent" | "failed" | "skipped" | "queued" = "skipped", provider: string | null = null, error: string | null = null;
    const now_ = byHand.has(row.id);
    if (!now_ && row.kind !== "summary" && row.kind !== "enquiry" && row.kind !== "direct" && !workHours(now)) status = "queued"; // goes in the morning
    else if (stillSend(row, f, now, now_)) {
      const text = await withReviewLink(token, ws, row, f);
      const r = text === null ? { ok: false as const, error: "Couldn't make the review link." }
        : await sendEmail({ fromName: row.kind === "summary" ? "Lee" : f.studio, to: row.to, replyTo: row.kind === "summary" ? null : replyTo(row.id, f.ownerEmail), subject: row.subject ?? "", text, key: row.id });
      if (r.ok) { status = "sent"; provider = r.id; sent++; } else { status = "failed"; error = r.error; }
    } else error = "No longer needed (answered, paid, moved, paused or turned off).";
    await asDevice((d) => [d.execute(sql`select app.brain_outbox_done(${token}::uuid, ${row.id}::uuid, ${status}, ${provider}, ${error})`)] as const).catch(() => {});
    outcomes.set(row.id, { status, error });
  }
  return { sent, outcomes };
}

/**
 * The owner said "send it" (in chat, or Send on a waiting email): sends those emails now with a
 * run token for their own workspace (app.brain_owner_token, owner and admins), not the hourly one.
 * Says what happened to each; one still waiting (another run had it) goes with the next check.
 */
export async function sendNow(userId: string, ids: string[], now = new Date()): Promise<Map<string, Outcome>> {
  const out = new Map<string, Outcome>();
  if (!dbConfigured || !ids.length) return out;
  try {
    const [t] = await asUser(userId, (d) => [d.execute(sql`select app.brain_owner_token() as v`)] as const);
    const got = first(t) as { token: string; workspace: string } | null;
    if (!got) return out;
    const [facts] = await asDevice((d) => [d.execute(sql`select app.brain_facts(${got.token}::uuid, ${got.workspace}::uuid) as v`)] as const);
    const { outcomes } = await sendDue(got.token, got.workspace, cleanAuto(first(facts)), now, new Set(ids));
    for (const id of ids) { const o = outcomes.get(id); if (o) out.set(id, o); }
  } catch (e) {
    console.error("[lee-brain] send now failed", (e as { code?: string })?.code ?? (e as Error)?.name);
  }
  return out;
}

/** Where a client's reply goes: Lee's reply address for this email when receiving is set up (he reads it, then forwards it to the owner), else the owner. */
const replyTo = (id: string, owner: string | null) => {
  const domain = process.env["LEE_REPLY_DOMAIN"];
  return domain && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain) ? replyAddress(id, domain) : owner;
};

/** A review request gets its own review link (/r/<token>), made only now that it's being sent. */
async function withReviewLink(token: string, ws: string, row: OutboxRow & { text: string }, f: AutoFacts): Promise<string | null> {
  if (row.kind !== "review" || !row.text.includes(REVIEW_LINK)) return row.text;
  const client = f.done?.find((p) => p.id === row.ref)?.clientId;
  if (!client) return null;
  const secret = newSecret();
  const hash = await sha256(secret);
  const made = await asDevice((d) => [d.execute(sql`select app.brain_review_ask(${token}::uuid, ${ws}::uuid, ${client}, ${hash}) as v`)] as const)
    .then(([r]) => first(r) === true, () => false);
  if (!made) return null;
  const site = (process.env["QUICKLEE_SITE_URL"] || "https://www.quicklee.pro").replace(/\/$/, "");
  return row.text.replace(REVIEW_LINK, `${site}/r/${secret}`);
}

/** Right after a website enquiry: reply to it now (when Autopilot says so), without waiting for the hourly run. */
export async function replyToEnquiry(slug: string, now = new Date()): Promise<void> {
  if (!dbConfigured) return;
  try {
    const [t] = await asDevice((d) => [d.execute(sql`select app.brain_page_token(${slug}) as v`)] as const);
    const got = first(t) as { token: string; workspace: string } | null;
    if (!got) return;
    const [facts] = await asDevice((d) => [d.execute(sql`select app.brain_facts(${got.token}::uuid, ${got.workspace}::uuid) as v`)] as const);
    const f = cleanAuto(first(facts));
    const mails = plannedClientMails(f, now).filter((m) => m.kind === "enquiry");
    if (!mails.length) return;
    await asDevice((d) => [d.execute(sql`select app.brain_outbox_add(${got.token}::uuid, ${got.workspace}::uuid, ${JSON.stringify(mails)}::jsonb)`)] as const);
    if (mails.some((m) => !m.hold)) await sendDue(got.token, got.workspace, f, now);
  } catch (e) {
    console.error("[lee-brain] enquiry reply failed", (e as { code?: string })?.code ?? (e as Error)?.name);
  }
}

/** The owner's own workspace, now. Teammates get nothing yet (stage 1 is the owner's list). */
export async function refreshMine(userId: string, now = new Date()): Promise<boolean> {
  try {
    const [facts] = await asUser(userId, (d) => [d.execute(sql`select app.my_brain_facts() as v`)] as const);
    await asUser(userId, (d) => [d.execute(sql`select app.my_brain_save(${itemsFor(first(facts), now)}::jsonb)`)] as const);
    return true;
  } catch {
    return false;
  }
}
