import { planOf } from "./billing";

/** A gift's length in words: 30 → "1 month", 90 → "3 months", 365 → "1 year", 10 → "10 days". */
export function giftLength(days: number) {
  if (days >= 365 && days % 365 === 0) return days === 365 ? "1 year" : `${days / 365} years`;
  if (days % 30 === 0) return days === 30 ? "1 month" : `${days / 30} months`;
  return days === 1 ? "1 day" : `${days} days`;
}


export type GiftPerk = { id: "lee" | "unlimited" | "portal" | "team" | "brand" | "storage"; title: string; body: string };

/**
 * What a gifted plan unlocks, from its real limits (src/data/pricing.ts), best first. The gift page
 * shows the first three inside the box and walks through them after unwrapping.
 */
export function giftPerks(plan: string): GiftPerk[] {
  const l = planOf(plan).limits;
  const n = (v: number) => v.toLocaleString("en-IN");
  const perks: GiftPerk[] = [];
  if (l.seats) perks.push({ id: "team", title: `Up to ${l.seats} teammates`, body: "Invite your team from Team, give each one a role, and share the pipeline and inbox." });
  perks.push({ id: "lee", title: `${n(l.lee)} Lee answers a month`, body: "Ask Lee about your clients, money and day, have him draft documents, or book a meeting for you." });
  if (l.clients === null) perks.push({ id: "unlimited", title: "Unlimited clients and projects", body: "Add every client and run every project at once. No caps." });
  if (l.portal) perks.push({ id: "portal", title: "Client portal and meetings", body: "Give each client their own link to files, invoices and chat, and book Meet or Zoom calls." });
  if (l.brand) perks.push({ id: "brand", title: "Your brand on the portal", body: "Put your studio's name and logo on everything your clients see." });
  perks.push({ id: "storage", title: `${n(l.storageGb)} GB of storage`, body: "Room for every project file and delivery." });
  return perks;
}
