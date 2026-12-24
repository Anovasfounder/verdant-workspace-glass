"use client";

// Lee's jobs for later, in the browser (rules in src/data/lee-jobs.ts, storage in
// drizzle/0036_lee_jobs.sql). prepareLater checks Lee's proposal like any card; saveLater seals a
// message for its conversation before it's stored, so the server never sees what it says;
// dueWork re-checks due jobs and opens sealed messages again for the card Lee shows.
import { useSyncExternalStore } from "react";
import { addLeeJobAction, closeLeeJobAction, leeJobsAction, takeLeeJobAction } from "@/app/actions/lee-jobs";
import { dueAt, dueJobs, dueOk, stillNeeded, type JobCheck, type JobDo, type LeeJob, type World } from "@/data/lee-jobs";
import { skillAllowed } from "@/data/lee-skills";
import type { PDoc } from "@/data/pipeline";
import { openMessage, sealMessage, syncChatKeys } from "@/lib/e2e/chat-keys";
import { prepareAction, type ActionEnv, type LeeAction, type RawAction } from "@/lib/lee-actions";

/** What the model sends in `later` (see src/server/lee.ts). */
export interface RawLater {
  date: string;
  time?: string;
  check: "none" | "unpaid" | "lead_stage" | "project_status";
  docNumber?: string;
  leadId?: string;
  projectId?: string;
  action: RawAction;
}

/** A job ready to show on a card: when, the condition, and the action (editable until saved). */
export type LaterDraft = { date: string; time: string; check: JobCheck; action: Extract<LeeAction, { type: "message" | "todo" }> };

export function prepareLater(raw: RawLater | undefined, env: ActionEnv & { docs: PDoc[] }): LaterDraft | null {
  if (!raw?.action || !skillAllowed(env.off, "later")) return null;
  const a = prepareAction(raw.action, env);
  if (!a || (a.type !== "message" && a.type !== "todo")) return null;
  const time = raw.time && /^\d{2}:\d{2}$/.test(raw.time) ? raw.time : "10:00";
  const due = dueAt(raw.date, time);
  if (!due || !dueOk(due, env.now)) return null;
  let check: JobCheck;
  if (raw.check === "unpaid") {
    const d = env.docs.find((x) => x.number === raw.docNumber?.trim() && x.kind === "invoice");
    if (!d || d.stage === "paid" || d.stage === "void" || d.stage === "draft") return null;
    check = { kind: "unpaid", doc: d.number };
  } else if (raw.check === "lead_stage") {
    const l = env.leads?.find((x) => x.id === raw.leadId);
    if (!l) return null;
    check = { kind: "lead_stage", leadId: l.id, stage: l.stage, name: l.name };
  } else if (raw.check === "project_status") {
    const p = env.projects?.find((x) => x.id === raw.projectId);
    if (!p || p.archived) return null;
    check = { kind: "project_status", projectId: p.id, status: p.status, name: p.name };
  } else check = { kind: "none" };
  return { date: raw.date, time, check, action: a };
}

/** Saves a confirmed job. A message is sealed here first (like sending one), never stored plain. */
export async function saveLater(d: LaterDraft, real: boolean): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  if (!real) return { ok: false, message: "Jobs for later only work in your real workspace, not in the demo." };
  const due = dueAt(d.date, d.time);
  if (!due || !dueOk(due)) return { ok: false, message: "Pick a time from now up to a year ahead." };
  const a = d.action;
  let job: JobDo;
  if (a.type === "message") {
    if (!a.text.trim()) return { ok: false, message: "Write the message first." };
    const msgId = crypto.randomUUID();
    await syncChatKeys(a.clientId, false).catch(() => null);
    const sealed = await sealMessage(a.clientId, false, msgId, { t: a.text }).catch(() => null);
    if (!sealed) return { ok: false, message: "Couldn't set up encryption for this chat. Open it in Chats and try again." };
    job = { type: "message", clientId: a.clientId, client: a.client, contact: a.contact, msgId, sealed };
  } else {
    if (!a.text.trim()) return { ok: false, message: "Write the to-do first." };
    job = { type: "todo", text: a.text };
  }
  const r = await addLeeJobAction({ due: due.toISOString(), summary: a.summary, job: { check: d.check, do: job } });
  if (r.ok) void refreshLeeJobs();
  return r;
}

// ── The jobs list (Lee's History → Later) ────────────────────────────────────────────────────

let jobs: LeeJob[] = [];
const subs = new Set<() => void>();
const setJobs = (next: LeeJob[]) => { jobs = next; subs.forEach((f) => f()); };
export const useLeeJobs = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => jobs, () => jobs);
export async function refreshLeeJobs(): Promise<LeeJob[]> {
  const list = await leeJobsAction().catch(() => null);
  if (list) setJobs(list);
  return list ?? jobs;
}
export async function closeLeeJob(id: string, status: "done" | "skipped" | "cancelled", note?: string) {
  const ok = await closeLeeJobAction(id, status, note).catch(() => false);
  void refreshLeeJobs();
  return ok;
}

// ── When jobs come due ───────────────────────────────────────────────────────────────────────

/** A due job that is still needed, with its action ready for a card. */
export type DueCard = { job: LeeJob; action: Extract<LeeAction, { type: "message" | "todo" }> };

/**
 * Looks at this person's due jobs: skips the ones no longer needed (saying why), leaves the ones
 * it can't check yet, and takes the rest for this browser (another tab can't take them twice),
 * opening a sealed message again. Never throws.
 */
export async function dueWork(world: World): Promise<DueCard[]> {
  const list = await refreshLeeJobs();
  const cards: DueCard[] = [];
  for (const job of dueJobs(list)) {
    const v = stillNeeded(job.job.check, world, new Date(job.due));
    if ("wait" in v) continue;
    if ("skip" in v) { await closeLeeJob(job.id, "skipped", v.skip); continue; }
    if (!(await takeLeeJobAction(job.id).catch(() => false))) continue;
    const d = job.job.do;
    if (d.type === "todo") {
      cards.push({ job, action: { type: "todo", summary: job.summary, text: d.text } });
      continue;
    }
    const opened = await openMessage(d.clientId, false, d.msgId, d.sealed).catch(() => null);
    // A message this browser can't open (no key here yet) still comes up, empty, to write again.
    cards.push({ job, action: { type: "message", summary: job.summary, clientId: d.clientId, client: d.client, contact: d.contact, text: opened?.payload?.t ?? "" } });
  }
  if (cards.length) void refreshLeeJobs();
  return cards;
}
