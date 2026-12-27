"use client";

import { applyPricing, type PricingEdits } from "@/data/pricing";

/**
 * Puts the prices saved in Admin → Pricing onto the plan cards in this browser. Mounted first in the
 * root layout, so it runs before any card renders (on the server pass and when the page hydrates).
 */
export function PricingSync({ edits }: { edits: PricingEdits }) {
  applyPricing(edits);
  return null;
}
