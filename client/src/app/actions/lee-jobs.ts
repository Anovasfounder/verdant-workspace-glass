"use server";

// Lee's jobs for later (drizzle/0036_lee_jobs.sql). Each person only reaches their own jobs; the
// database checks that again. A chat message is accepted only sealed (e2e1.…): the server never
// sees what it says. Nothing here runs a job: the person's browser does, after they confirm.
import { sql } from "drizzle-orm";
import { z } from "zod";
import { asUser, dbConfigured } from "@/db/client";
import type { LeeJob } from "@/data/lee-jobs";
import { SEALED } from "@/lib/e2e/crypto";
import { requireDbActor } from "@/server/auth";

const id = z.string().trim().min(1).max(80);
const name = z.string().trim().min(1).max(120);
const check = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("none") }),
  z.strictObject({ kind: z.literal("unpaid"), doc: z.string().trim().min(1).max(40) }),
  z.strictObject({ kind: z.literal("lead_stage"), leadId: id, stage: z.enum(["new", "contacted", "proposal", "won", "lost"]), name }),
  z.strictObject({ kind: z.literal("project_status"), projectId: id, status: z.enum(["planning", "active", "review", "completed", "on-hold"]), name }),
]);
const todo = z.strictObject({ type: z.literal("todo"), text: z.string().trim().min(1).max(500) });
const message = z.strictObject({
  type: z.literal("message"), clientId: id, client: name, contact: name,
  msgId: z.uuid(), sealed: z.string().max(12_000).regex(SEALED),
});
const newJob = z.strictObject({
  due: z.iso.datetime({ offset: true }),
  summary: z.string().trim().min(1).max(200),
  job: z.strictObject({ check, do: z.discriminatedUnion("type", [message, todo]) }),
});

export type JobResult = { ok: true; id: string } | { ok: false; message: string };

export async function addLeeJobAction(input: z.input<typeof newJob>): Promise<JobResult> {
  if (!dbConfigured) return { ok: false, message: "Jobs for later only work in your real workspace." };
  const parsed = newJob.safeParse(input);
  if (!parsed.success) return { ok: false, message: "That couldn't be saved. Ask Lee again." };
  const j = parsed.data;
  try {
    const { userId } = await requireDbActor();
    const [r] = await asUser(userId, (d) => [
      d.execute(sql`select app.lee_job_add(${j.due}::timestamptz, ${j.summary}, ${JSON.stringify(j.job)}::jsonb) as v`),
    ] as const);
    return { ok: true, id: (r.rows[0] as { v: string }).v };
  } catch (e) {
    const m = String((e as Error)?.message ?? "");
    return {
      ok: false,
      message: m.includes("lee_jobs:full") ? "You already have 30 jobs waiting. Cancel one first."
        : m.includes("lee_jobs:when") ? "Pick a time from now up to a year ahead."
          : "Couldn't save it. Check your connection and try again.",
    };
  }
}

export async function leeJobsAction(): Promise<LeeJob[]> {
  if (!dbConfigured) return [];
  try {
    const { userId } = await requireDbActor();
    const [r] = await asUser(userId, (d) => [d.execute(sql`select app.lee_jobs() as v`)] as const);
    return ((r.rows[0] as { v: LeeJob[] } | undefined)?.v) ?? [];
  } catch {
    return [];
  }
}

/** Hands a due job to this browser. False when another tab or device already took it. */
export async function takeLeeJobAction(jobId: string): Promise<boolean> {
  if (!dbConfigured || !z.uuid().safeParse(jobId).success) return false;
  try {
    const { userId } = await requireDbActor();
    const [r] = await asUser(userId, (d) => [d.execute(sql`select app.lee_job_take(${jobId}::uuid) as v`)] as const);
    return (r.rows[0] as { v: boolean }).v;
  } catch {
    return false;
  }
}

export async function closeLeeJobAction(jobId: string, status: "done" | "skipped" | "cancelled", note?: string): Promise<boolean> {
  if (!dbConfigured || !z.uuid().safeParse(jobId).success || !["done", "skipped", "cancelled"].includes(status)) return false;
  try {
    const { userId } = await requireDbActor();
    const [r] = await asUser(userId, (d) => [
      d.execute(sql`select app.lee_job_close(${jobId}::uuid, ${status}, ${note?.slice(0, 300) ?? null}) as v`),
    ] as const);
    return (r.rows[0] as { v: boolean }).v;
  } catch {
    return false;
  }
}
