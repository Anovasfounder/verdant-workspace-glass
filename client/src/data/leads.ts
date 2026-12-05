export type LeadStage = "new" | "contacted" | "proposal" | "won" | "lost";
export type LeadQuality = "hot" | "warm" | "cold";
export type LeadSource = "LinkedIn" | "Referral" | "Instagram" | "Website" | "Upwork";
export interface Lead { id: string; name: string; company: string; need: string; value: number; source: LeadSource; quality: LeadQuality; stage: LeadStage; next: string; added: string; note?: string }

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

export const leadsSeed: Lead[] = [
  { id: "l1", name: "Ravi Menon", company: "Menon Realty", need: "Website + listings", value: 65000, source: "LinkedIn", quality: "hot", stage: "proposal", next: "Follow up today", added: "2d ago", note: "Wants launch before Jan." },
  { id: "l2", name: "Priya Shah", company: "Bloom Café", need: "Brand identity", value: 28000, source: "Instagram", quality: "warm", stage: "contacted", next: "Send moodboard", added: "4d ago" },
  { id: "l3", name: "Dev Kapoor", company: "Kapoor Labs", need: "Booking web app", value: 120000, source: "Referral", quality: "hot", stage: "new", next: "Discovery call Fri", added: "Today" },
  { id: "l4", name: "Nisha Rao", company: "Rao Jewels", need: "Online store", value: 54000, source: "Website", quality: "warm", stage: "proposal", next: "Proposal viewed", added: "1w ago" },
  { id: "l5", name: "Karan Gill", company: "FitFuel", need: "Landing page", value: 15000, source: "Upwork", quality: "cold", stage: "new", next: "Reply to brief", added: "Yesterday" },
  { id: "l6", name: "Sana Iqbal", company: "Iqbal Studio", need: "UI audit", value: 22000, source: "Referral", quality: "warm", stage: "contacted", next: "Share timeline", added: "3d ago" },
  { id: "l7", name: "Arnav Joshi", company: "Joshi Exports", need: "Catalogue site", value: 40000, source: "LinkedIn", quality: "hot", stage: "won", next: "Kick-off Monday", added: "2w ago" },
  { id: "l8", name: "Meghna Das", company: "Das Yoga", need: "Class booking", value: 18000, source: "Instagram", quality: "cold", stage: "contacted", next: "Check in next week", added: "5d ago" },
  { id: "l9", name: "Rohit Batra", company: "Batra Motors", need: "Dealer portal", value: 90000, source: "Website", quality: "warm", stage: "new", next: "Qualify budget", added: "Today" },
];
