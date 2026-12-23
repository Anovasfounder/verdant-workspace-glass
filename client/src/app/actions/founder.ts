"use server";

import { sql } from "drizzle-orm";
import { z } from "zod";
import { asUser } from "@/db/client";
import { requireDbActor } from "@/server/auth";
import { syncPurchase } from "@/server/billing";
import type { Ticket } from "@/data/admin";
import { festivals, weathers, type FestivalId, type SceneId, type SeasonSetting, type WeatherId } from "@/data/season";
import { isFounder } from "@/server/founder";
import { saveSeason } from "@/server/season";

// app.founder_tickets checks founder access in the same transaction as the read.
export async function loadQueries(): Promise<Ticket[] | null> {
  try {
    const { userId } = await requireDbActor({ evenIfEnded: true });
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
    const { userId } = await requireDbActor({ evenIfEnded: true });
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
    const { userId } = await requireDbActor({ evenIfEnded: true });
    if (!(await isFounder(userId))) return false;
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
    const { userId } = await requireDbActor({ evenIfEnded: true });
    await saveSeason(userId, seasonInput.parse(data));
    return true;
  } catch (e) {
    console.error("[founder] season", (e as Error)?.message?.slice(0, 200));
    return false;
  }
}
