import "server-only";

// Lee's brain, server side (src/data/lee-brain.ts has the rules, drizzle/0037_lee_brain.sql the storage).
// runBrain: the hourly pass over every workspace (`/api/lee/brain`, called by the GitHub Actions
// schedule and Vercel's daily cron). The database hands out one run token per 45 minutes, so calling
// the route more often does nothing. refreshMine: the owner's own workspace, when they open Lee.
import { sql } from "drizzle-orm";
import { asDevice, asUser, dbConfigured } from "@/db/client";
import { brainToday, type BrainFacts } from "@/data/lee-brain";

type Row = Record<string, unknown>;
const first = (r: { rows: unknown[] }) => (r.rows[0] as Row | undefined)?.["v"];

/** Facts from the database, made safe for the rules (anything odd is left out, never thrown on). */
export function cleanFacts(raw: unknown): BrainFacts {
  const f = (raw ?? {}) as Partial<Record<keyof BrainFacts, unknown>>;
  const list = (x: unknown) => (Array.isArray(x) ? x.filter((v) => v && typeof v === "object") : []);
  return {
    docs: list(f.docs).filter((d) => Array.isArray(d.lines) && Array.isArray(d.history) && typeof d.number === "string") as BrainFacts["docs"],
    leads: list(f.leads).filter((l) => typeof l.id === "string" && typeof l.name === "string") as BrainFacts["leads"],
    projects: list(f.projects).filter((p) => typeof p.id === "string") as BrainFacts["projects"],
    meetings: list(f.meetings).filter((m) => typeof m.start === "string") as BrainFacts["meetings"],
  };
}

const itemsFor = (raw: unknown, now: Date) => JSON.stringify(brainToday(cleanFacts(raw), now));

export async function runBrain(now = new Date()): Promise<{ ran: boolean; workspaces: number; failed: number }> {
  if (!dbConfigured) return { ran: false, workspaces: 0, failed: 0 };
  const [claim] = await asDevice((d) => [d.execute(sql`select app.brain_claim() as v`)] as const);
  const token = first(claim) as string | null;
  if (!token) return { ran: false, workspaces: 0, failed: 0 };
  const [queue] = await asDevice((d) => [d.execute(sql`select * from app.brain_queue(${token}::uuid, 500)`)] as const);
  const rows = queue.rows as { workspace_id: string; user_id: string }[];
  let failed = 0;
  const started = Date.now();
  for (const w of rows) {
    if (Date.now() - started > 50_000) break; // the rest go first next hour (least recently scanned first)
    try {
      const [facts] = await asDevice((d) => [d.execute(sql`select app.brain_facts(${token}::uuid, ${w.workspace_id}::uuid) as v`)] as const);
      await asDevice((d) => [d.execute(sql`select app.brain_save(${token}::uuid, ${w.workspace_id}::uuid, ${w.user_id}::uuid, ${itemsFor(first(facts), now)}::jsonb)`)] as const);
    } catch {
      failed++;
    }
  }
  console.info(`[lee-brain] scanned ${rows.length - failed} of ${rows.length} workspaces in ${Date.now() - started} ms`);
  return { ran: true, workspaces: rows.length, failed };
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
