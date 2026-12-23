export type LeadStage = "new" | "contacted" | "proposal" | "won" | "lost";
export type LeadQuality = "hot" | "warm" | "cold";
export type LeadSource = "LinkedIn" | "Referral" | "Instagram" | "Website" | "Upwork";
export interface Lead { id: string; name: string; company: string; email?: string; phone?: string; /** The client record made from this lead, once there is one. */ clientId?: string; need: string; value: number; source: LeadSource; quality: LeadQuality; stage: LeadStage; next: string; added: string; note?: string; /** When it came in (ISO), for the home graph. `added` is display text. */ addedAt?: string }

export const stages: { id: Exclude<LeadStage, "lost">; label: string }[] = [
  { id: "new", label: "New" }, { id: "contacted", label: "Contacted" }, { id: "proposal", label: "Proposal" }, { id: "won", label: "Won" },
];
export const sources: LeadSource[] = ["LinkedIn", "Referral", "Instagram", "Website", "Upwork"];
export const qualities: { id: LeadQuality; label: string; hint: string }[] = [
  { id: "hot", label: "Hot", hint: "Ready to buy" }, { id: "warm", label: "Warm", hint: "Interested" }, { id: "cold", label: "Cold", hint: "Just looking" },
];

/** Manual progress: moves a lead one stage forward; won and lost stay where they are. */
export function nextStage(s: LeadStage): LeadStage {
  const order: LeadStage[] = ["new", "contacted", "proposal", "won"];
  const i = order.indexOf(s);
  return i < 0 || i === order.length - 1 ? s : order[i + 1]!;
}
export function prevStage(s: LeadStage): LeadStage {
  const order: LeadStage[] = ["new", "contacted", "proposal", "won"];
  const i = order.indexOf(s);
  return i <= 0 ? s : order[i - 1]!;
}
/** Pipeline counts only leads still in play (not won, not lost). */
export function pipelineValue(leads: Lead[]) {
  return leads.filter((l) => l.stage !== "won" && l.stage !== "lost").reduce((s, l) => s + l.value, 0);
}

