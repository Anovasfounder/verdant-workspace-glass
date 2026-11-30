// Freelancer → Marketing sheet: public page, content calendar, lead sources, reviews, referrals.
import type { Lead, LeadSource } from "./leads";

export type Platform = "LinkedIn" | "Instagram" | "Website";
export interface Post { id: string; platform: Platform; title: string; time: string }
export interface Testimonial { id: string; name: string; company: string; quote: string; rating: number }
export interface ReviewAsk { id: string; name: string; company: string; reason: string }

export const platformColor: Record<Platform, string> = { LinkedIn: "oklch(0.55 0.15 250)", Instagram: "oklch(0.66 0.2 0)", Website: "oklch(0.75 0.15 70)" };

export const publicPage = {
  url: "arjun.studio/hire", name: "Arjun Studio", owner: "Arjun Mehta", city: "Pune",
  tagline: "Websites & online stores for Indian brands",
  services: ["Online stores", "Brand sites", "Web apps"],
  rating: 4.9, reviews: 12, views: 214, enquiries: 9, viewsTrend: [12, 18, 25, 30, 22, 41, 66],
};

// Keys are month index * 100 + day (Nov = 10, Dec = 11), matching WeekCalendar.
export const postsSeed: Record<number, Post[]> = {
  1030: [{ id: "p1", platform: "LinkedIn", title: "Case study: Asha Foods online store", time: "09:00 AM" }],
  1102: [{ id: "p2", platform: "Instagram", title: "Before / after: Bloom Café logo", time: "06:30 PM" }],
  1104: [{ id: "p3", platform: "LinkedIn", title: "3 things to fix before you launch a store", time: "10:00 AM" }, { id: "p4", platform: "Website", title: "New portfolio piece: Joshi Exports", time: "12:00 PM" }],
  1108: [{ id: "p5", platform: "Instagram", title: "Reel: a product page in 60 seconds", time: "07:00 PM" }],
};

export const testimonials: Testimonial[] = [
  { id: "r1", name: "Meera Iyer", company: "Meera Interiors", quote: "Arjun turned our scattered ideas into a site our clients compliment every week.", rating: 5 },
  { id: "r2", name: "Arnav Joshi", company: "Joshi Exports", quote: "On time, clear about money, and the catalogue loads fast even on 3G.", rating: 5 },
  { id: "r3", name: "Priya Shah", company: "Bloom Café", quote: "The new logo finally feels like us. Quick revisions too!", rating: 4 },
];

export const reviewAsks: ReviewAsk[] = [
  { id: "a1", name: "Asha Rao", company: "Asha Foods", reason: "Approved the homepage today" },
  { id: "a2", name: "Kunal Shah", company: "Kunal Fitness", reason: "Signed off the design phase" },
  { id: "a3", name: "Meera Iyer", company: "Meera Interiors", reason: "Launch is 4 Dec · ask after go-live" },
];

export interface SourceStat { source: LeadSource; leads: number; won: number; value: number }

/** Leads, wins and total deal value per source, busiest source first. */
export function sourceStats(leads: Lead[]): SourceStat[] {
  const map = new Map<LeadSource, SourceStat>();
  for (const l of leads) {
    const s = map.get(l.source) ?? { source: l.source, leads: 0, won: 0, value: 0 };
    s.leads += 1; s.value += l.value; if (l.stage === "won") s.won += 1;
    map.set(l.source, s);
  }
  return [...map.values()].sort((a, b) => b.leads - a.leads || b.value - a.value);
}
