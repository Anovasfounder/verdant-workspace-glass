// Lee's jobs for later (step 4, drizzle/0036_lee_jobs.sql): "on Friday, if INV-104 is still unpaid,
// remind Acme". Pure rules, tested in lee-jobs.test.ts. The browser that made the job saves it
// (a message sealed, never plain); when it's due, the person's browser checks `stillNeeded` and
// either closes it quietly or shows the prepared card in Lee's chat for them to confirm.
import type { Lead, LeadStage } from "./leads";
import type { PDoc } from "./pipeline";
import type { ProjectStatus } from "./projects";

export type JobCheck =
  | { kind: "none" }
  | { kind: "unpaid"; doc: string }
  | { kind: "lead_stage"; leadId: string; stage: LeadStage; name: string }
  | { kind: "project_status"; projectId: string; status: ProjectStatus; name: string };

/** What happens then: a chat message (its text sealed for the conversation) or a to-do. */
export type JobDo =
  | { type: "message"; clientId: string; client: string; contact: string; msgId: string; sealed: string }
  | { type: "todo"; text: string };

export type JobBody = { check: JobCheck; do: JobDo };
export type JobStatus = "waiting" | "shown" | "done" | "skipped" | "cancelled";
export type LeeJob = { id: string; created: string; due: string; summary: string; job: JobBody; status: JobStatus; note: string | null; closed: string | null };

export const MAX_JOBS = 30;
const DAY = 86_400_000;

/** The moment it's due, from a day and time in India time (10:00 when no time was given). */
export function dueAt(date: string, time = "10:00"): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const d = new Date(`${date}T${time}:00+05:30`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** In the future and at most a year ahead. */
export const dueOk = (d: Date, now = new Date()) => d.getTime() > now.getTime() && d.getTime() <= now.getTime() + 365 * DAY;

const stageWord: Record<LeadStage, string> = { new: "new", contacted: "contacted", proposal: "at proposal", won: "won", lost: "lost" };
const statusWord: Record<ProjectStatus, string> = { planning: "planning", active: "active", review: "in review", completed: "completed", "on-hold": "on hold" };

/** "if INV-104 is still unpaid", for cards and the jobs list. Empty when there's no condition. */
export function checkText(c: JobCheck): string {
  switch (c.kind) {
    case "unpaid": return `if ${c.doc} is still unpaid`;
    case "lead_stage": return `if ${c.name} is still ${stageWord[c.stage]}`;
    case "project_status": return `if ${c.name} is still ${statusWord[c.status]}`;
    default: return "";
  }
}

export type World = { docs: PDoc[]; leads: Lead[]; projects: { id: string; status: ProjectStatus; archived?: boolean | undefined }[] };

/**
 * Re-checked when it's due: do it, skip it (with what changed), or wait. A record that can't be
 * found yet means wait (the page may still be loading it), unless it's been missing for two weeks
 * past the due date: then it's skipped. Only a real change (paid, cancelled, moved on) skips at once.
 */
export type Verdict = { do: true } | { skip: string } | { wait: true };
export function stillNeeded(c: JobCheck, w: World, due: Date, now = new Date()): Verdict {
  const gone = (why: string): Verdict => (now.getTime() - due.getTime() > 14 * DAY ? { skip: why } : { wait: true });
  switch (c.kind) {
    case "none":
      return { do: true };
    case "unpaid": {
      const d = w.docs.find((x) => x.number === c.doc);
      if (!d) return gone(`${c.doc} isn't in your documents any more.`);
      if (d.stage === "paid") return { skip: `${c.doc} was paid.` };
      if (d.stage === "void") return { skip: `${c.doc} was cancelled.` };
      return { do: true };
    }
    case "lead_stage": {
      const l = w.leads.find((x) => x.id === c.leadId);
      if (!l) return gone(`${c.name} isn't in your leads any more.`);
      return l.stage === c.stage ? { do: true } : { skip: `${c.name} moved on to ${stageWord[l.stage]}.` };
    }
    case "project_status": {
      const p = w.projects.find((x) => x.id === c.projectId);
      if (!p) return gone(`${c.name} isn't in your projects any more.`);
      if (p.archived) return { skip: `${c.name} was archived.` };
      return p.status === c.status ? { do: true } : { skip: `${c.name} is ${statusWord[p.status]} now.` };
    }
  }
}

/** Jobs to deal with now: waiting and due, oldest first. */
export const dueJobs = (jobs: LeeJob[], now = new Date()) =>
  jobs.filter((j) => j.status === "waiting" && new Date(j.due).getTime() <= now.getTime()).sort((a, b) => a.due.localeCompare(b.due));

/** "Fri 15 Jan, 10:00" in India time. */
export const jobWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
