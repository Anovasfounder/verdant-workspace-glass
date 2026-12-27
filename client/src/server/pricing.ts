import "server-only";
import { sql } from "drizzle-orm";
import { db, dbConfigured } from "@/db/client";
import { applyPricing, cleanEdits, type PricingEdits } from "@/data/pricing";

// The plan cards as changed in Admin → Pricing (drizzle/0047_pricing.sql), put onto SITE_PLANS.
// Pages read them at most every 30 seconds per server; a charge always reads them fresh, so what
// Razorpay is asked for is the price saved now.

const TTL = 30_000;
let cache: { at: number; edits: PricingEdits } | null = null;

export async function livePricing(opts: { fresh?: boolean } = {}): Promise<PricingEdits> {
  if (!dbConfigured) return {};
  if (!opts.fresh && cache && Date.now() - cache.at < TTL) {
    applyPricing(cache.edits);
    return cache.edits;
  }
  try {
    const r = await db().execute(sql`select app.pricing() as v`);
    const edits = cleanEdits(r.rows[0]?.["v"]);
    cache = { at: Date.now(), edits };
    applyPricing(edits);
    return edits;
  } catch (e) {
    // An older database (before 0047) or a blip: pages keep the last prices they had. A charge must not guess.
    if (opts.fresh) throw e;
    console.error("[pricing] read", (e as Error)?.message?.slice(0, 120));
    const edits = cache?.edits ?? {};
    applyPricing(edits);
    return edits;
  }
}

/** After a founder saves: this server uses the new prices at once; the others within 30 seconds. */
export function pricingSaved(edits: PricingEdits) {
  cache = { at: Date.now(), edits };
  applyPricing(edits);
}
