"use server";

// Admin → Pricing (drizzle/0047_pricing.sql). Founders only, checked here and in the database.
import { sql } from "drizzle-orm";
import { z } from "zod";
import { asUser } from "@/db/client";
import { requireFounder } from "@/server/auth";
import { livePricing, pricingSaved } from "@/server/pricing";
import { PRICE_MAX, PRICE_MIN, cleanEdits, type PricingEdits } from "@/data/pricing";

const short = (e: unknown) => String((e as Error)?.message ?? "").slice(0, 200);

export async function loadPricing(): Promise<{ edits: PricingEdits; log: { id: number; plans: PricingEdits; at: string }[] } | null> {
  try {
    const { userId } = await requireFounder();
    const edits = await livePricing({ fresh: true });
    const [r] = await asUser(userId, (d) => [d.execute(sql`select app.founder_pricing_log() as v`)]);
    const log = ((r.rows[0]?.["v"] ?? []) as { id: number; plans: unknown; at: string }[]).map((l) => ({ ...l, plans: cleanEdits(l.plans) }));
    return { edits, log };
  } catch (e) {
    console.error("[founder] pricing", short(e));
    return null;
  }
}

const plan = z.strictObject({
  monthly: z.number().int().min(0).max(PRICE_MAX).optional(),
  name: z.string().trim().min(1).max(30).optional(),
  tag: z.string().max(60).optional(),
  base: z.string().max(60).optional(),
  features: z.array(z.string().max(80)).max(12).optional(),
  pick: z.boolean().optional(),
});
const input = z.partialRecord(z.enum(["starter", "pro", "pro-plus", "studio", "agency", "scale"]), plan);

/** Saves the cards. Only what differs from the defaults is kept; an empty set puts every card back. */
export async function savePricing(data: PricingEdits): Promise<{ ok: true; edits: PricingEdits } | { error: string }> {
  try {
    const { userId } = await requireFounder();
    const parsed = input.safeParse(data);
    if (!parsed.success) return { error: "Check the cards: names up to 30 letters, lines up to 80, at most 12 features." };
    for (const [id, p] of Object.entries(parsed.data)) {
      if (p?.monthly === undefined) continue;
      if (id === "starter" ? p.monthly !== 0 : p.monthly < PRICE_MIN) return { error: id === "starter" ? "Starter stays free." : `Paid plans start at ₹${PRICE_MIN} a month.` };
    }
    const edits = cleanEdits(parsed.data);
    await asUser(userId, (d) => [d.execute(sql`select app.founder_set_pricing(${JSON.stringify(edits)}::jsonb)`)]);
    pricingSaved(edits);
    return { ok: true, edits };
  } catch (e) {
    console.error("[founder] save pricing", short(e));
    return { error: "Couldn't save the prices. Try again." };
  }
}
