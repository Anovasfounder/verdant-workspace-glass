"use server";

import { sql } from "drizzle-orm";
import { z } from "zod";
import { asUser } from "@/db/client";
import { requireFounder } from "@/server/auth";
import { syncPurchase } from "@/server/billing";
import { razorpay } from "@/server/razorpay";
import { newSecret, sha256 } from "@/server/client-access";
import type { Ticket } from "@/data/admin";
import { festivals, weathers, type FestivalId, type SceneId, type SeasonSetting, type WeatherId } from "@/data/season";
import { saveSeason } from "@/server/season";
import { resetTwoFactor } from "@/server/two-factor";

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

export type WorkspacePlan = { plan: string; ends?: string; id?: string; gift?: boolean; note?: string | null };
const giftPlans = ["pro", "pro-plus", "studio", "agency", "scale"] as const;
const giftInput = z.strictObject({
  workspace: z.uuid(),
  plan: z.enum(giftPlans),
  days: z.number().int().min(1).max(730),
  note: z.string().trim().max(200).optional(),
});
/** Gifts count with the same keys as purchases (test keys → test rows), like app.test_keys. */
const giftTest = () => razorpay()?.test ?? false;

/** The plan in force for one workspace (Admin → Workspaces). Founders only, checked in the database. */
export async function loadWorkspacePlan(workspace: string): Promise<WorkspacePlan | null> {
  try {
    const { userId } = await requireFounder();
    const ws = z.uuid().parse(workspace);
    const [r] = await asUser(userId, (d) => [d.execute<{ v: WorkspacePlan }>(sql`select app.founder_plan_of(${ws}::uuid, ${giftTest()}) as v`)]);
    return r.rows[0]?.v ?? null;
  } catch {
    return null;
  }
}

/**
 * Gives a workspace a plan for a set time, free (drizzle/0033_plan_gifts.sql). Not a purchase:
 * nothing goes through Razorpay and it isn't counted as revenue. Replaces a gift still running.
 */
export async function givePlan(data: z.input<typeof giftInput>): Promise<{ ok: true; plan: WorkspacePlan } | { ok: false; error: string }> {
  try {
    const { userId } = await requireFounder();
    const g = giftInput.parse(data);
    const [r] = await asUser(userId, (d) => [
      d.execute<{ v: WorkspacePlan }>(sql`select app.founder_give_plan(${g.workspace}::uuid, ${g.plan}, ${g.days}, ${g.note ?? null}, ${giftTest()}) as v`),
    ]);
    return { ok: true, plan: r.rows[0]!.v };
  } catch (e) {
    const m = String((e as Error)?.message ?? "");
    console.error("[founder] give plan", m.slice(0, 200));
    return {
      ok: false,
      error: m.includes("gift:subscription")
        ? "This workspace has a Razorpay subscription still running. Stop it first."
        : "Couldn't give the plan. Try again.",
    };
  }
}

/** Ends a gift now; the workspace goes back to what it paid for, or Starter. */
export async function endGift(id: string): Promise<boolean> {
  try {
    const { userId } = await requireFounder();
    const gift = z.string().regex(/^grant_[a-f0-9]{32}$/).parse(id);
    await asUser(userId, (d) => [d.execute(sql`select app.founder_end_gift(${gift})`)]);
    return true;
  } catch {
    return false;
  }
}

export type GiftLink = {
  id: string; token: string; plan: string; days: number; uses: number; used: number;
  for: string | null; from: string; message: string | null; note: string | null;
  created: string; expires: string; state: "open" | "used" | "expired" | "off";
  claims: { at: string; studio: string; email: string }[];
};
const linkInput = z.strictObject({
  plan: z.enum(giftPlans),
  days: z.number().int().min(1).max(730),
  uses: z.number().int().min(1).max(1000),
  valid: z.number().int().min(1).max(365),
  for: z.string().trim().max(80).optional(),
  from: z.string().trim().max(80).optional(),
  message: z.string().trim().max(280).optional(),
  note: z.string().trim().max(200).optional(),
});

/** Every gift link, newest first, with who unwrapped each. Founders only. */
export async function loadGiftLinks(): Promise<GiftLink[] | null> {
  try {
    const { userId } = await requireFounder();
    const [r] = await asUser(userId, (d) => [d.execute<{ v: GiftLink[] }>(sql`select app.founder_gift_links() as v`)]);
    return r.rows[0]?.v ?? [];
  } catch {
    return null;
  }
}

/** Makes /gift/<token> (drizzle/0034_gift_links.sql). Returns the token so the page can show the link. */
export async function makeGiftLink(data: z.input<typeof linkInput>): Promise<string | null> {
  try {
    const { userId } = await requireFounder();
    const g = linkInput.parse(data);
    const token = newSecret();
    const hash = await sha256(token);
    await asUser(userId, (d) => [d.execute(sql`select app.founder_make_gift_link(${hash}, ${token}, ${g.plan}, ${g.days}, ${g.uses}, ${g.valid},
      ${g.for ?? null}, ${g.from ?? null}, ${g.message ?? null}, ${g.note ?? null})`)]);
    return token;
  } catch (e) {
    console.error("[founder] gift link", (e as Error)?.message?.slice(0, 200));
    return null;
  }
}

/** Turns a gift link off; gifts already unwrapped stay. */
export async function endGiftLink(id: string): Promise<boolean> {
  try {
    const { userId } = await requireFounder();
    const link = z.uuid().parse(id);
    await asUser(userId, (d) => [d.execute(sql`select app.founder_end_gift_link(${link}::uuid)`)]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Admin → Workspaces → a workspace → Turn off 2FA: for an owner who lost their phone, after
 * checking it's them (they write from the account's email). Removes every authenticator.
 */
export async function resetOwnerTwoFactor(email: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    await requireFounder();
    const address = z.email().max(254).parse(email);
    const r = await resetTwoFactor(address);
    if (r === "ok") console.info("[founder] 2fa reset");
    return r === "ok" ? { ok: true } : { ok: false, error: r === "none" ? "No account has that email." : "Couldn't turn 2FA off. Try again." };
  } catch {
    return { ok: false, error: "Couldn't turn 2FA off. Try again." };
  }
}
