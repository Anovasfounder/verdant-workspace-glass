"use server";

import { sql } from "drizzle-orm";
import { z } from "zod";
import { asUser } from "@/db/client";
import { requireFounder } from "@/server/auth";
import { syncPurchase } from "@/server/billing";
import type { Ticket } from "@/data/admin";
import { festivals, weathers, type FestivalId, type SceneId, type SeasonSetting, type WeatherId } from "@/data/season";
import { saveSeason } from "@/server/season";

// app.founder_tickets checks founder access in the same transaction as the read.
export async function loadQueries(): Promise<Ticket[] | null> {
  try {
    const { userId } = await requireFounder();
    const [result] = await asUser(userId, (d) => [
      d.execute<{ tickets: Ticket[] }>(
        sql`select app.founder_tickets() as tickets`,
      ),
    ]);
    return result.rows[0]?.tickets ?? null;
  } catch {
    return null;
  }
}

const input = z.strictObject({
  workspace: z.uuid(),
  audience: z.string().min(1).max(128),
  id: z.string().min(1).max(128),
  body: z.string().trim().min(1).max(4000).optional(),
  note: z.boolean().optional(),
  status: z.enum(["open", "waiting", "resolved"]).optional(),
  stage: z.enum(["review", "planned", "building", "shipped"]).optional(),
});

/** Reply to, annotate or move a support request. The database refuses anyone but a founder. */
export async function updateTicket(
  data: z.input<typeof input>,
): Promise<boolean> {
  try {
    const { userId } = await requireFounder();
    const t = input.parse(data);
    await asUser(userId, (d) => [
      d.execute(
        sql`select app.founder_ticket(${t.workspace}::uuid, ${t.audience}, ${t.id}, ${t.body ?? null}, ${t.note ?? false}, ${t.status ?? null}, ${t.stage ?? null})`,
      ),
    ]);
    return true;
  } catch {
    return false;
  }
}

const purchaseId = z.string().regex(/^(sub|order)_[A-Za-z0-9]{1,40}$/);

/** Reads one plan purchase back from Razorpay and stores what it says (the same path as the webhook). Founders only. */
export async function syncPurchaseAction(id: string): Promise<boolean> {
  try {
    await requireFounder();
    await syncPurchase(purchaseId.parse(id));
    return true;
  } catch (e) {
    console.error("[founder] sync", (e as Error)?.message?.slice(0, 200));
    return false;
  }
}

const weatherId = z.enum(weathers.map((w) => w.id) as [WeatherId, ...WeatherId[]]);
const festivalId = z.enum(festivals.map((f) => f.id) as [FestivalId, ...FestivalId[]]);
const seasonInput = z.strictObject({
  mode: z.enum(["auto", "pick", "off"]),
  weather: weatherId.nullable(),
  festival: festivalId.nullable(),
  skip: z.array(z.union([weatherId, festivalId]) as z.ZodType<SceneId>).max(20),
  strength: z.enum(["soft", "full"]),
});

/** Sets the seasonal scene for every workspace home. The database refuses anyone but a founder. */
export async function setSeason(data: SeasonSetting): Promise<boolean> {
  try {
    const { userId } = await requireFounder();
    await saveSeason(userId, seasonInput.parse(data));
    return true;
  } catch (e) {
    console.error("[founder] season", (e as Error)?.message?.slice(0, 200));
    return false;
  }
}

export type LeeFeedback = {
  models: { model: string; up: number; down: number }[];
  down: { id: number; model: string; mode: "quick" | "deep"; tag: string; question: string; answer: string; at: string; studio: string; person: string }[];
};

/** Lee's 👍/👎: per model for 30 days, and the latest 👎 answers. Founders only (checked in the database). */
export async function loadLeeFeedback(): Promise<LeeFeedback | null> {
  try {
    const { userId } = await requireFounder();
    const [result] = await asUser(userId, (d) => [d.execute<{ data: LeeFeedback }>(sql`select app.founder_lee_feedback() as data`)]);
    return result.rows[0]?.data ?? null;
  } catch {
    return null;
  }
}

/** Deletes one 👎 once it's been looked at. */
export async function forgetLeeFeedback(id: number): Promise<boolean> {
  try {
    const { userId } = await requireFounder();
    const feedback = z.number().int().positive().parse(id);
    await asUser(userId, (d) => [d.execute(sql`select app.founder_lee_forget(${feedback})`)]);
    return true;
  } catch {
    return false;
  }
}
