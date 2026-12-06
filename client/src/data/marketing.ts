// Freelancer → Marketing sheet: public page, content calendar, lead sources, reviews, referrals.
import type { Lead, LeadSource } from "./leads";

export type Platform = "LinkedIn" | "Instagram" | "Website";
export interface Post { id: string; platform: Platform; title: string; time: string }
export interface Testimonial { id: string; name: string; company: string; quote: string; rating: number }
export interface ReviewAsk { id: string; name: string; company: string; reason: string }

export interface PublicPage { url: string; name: string; owner: string; city: string; tagline: string; services: string[]; rating: number; reviews: number; views: number; enquiries: number; viewsTrend: number[] }

export const platformColor: Record<Platform, string> = { LinkedIn: "oklch(0.55 0.15 250)", Instagram: "oklch(0.66 0.2 0)", Website: "oklch(0.75 0.15 70)" };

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
