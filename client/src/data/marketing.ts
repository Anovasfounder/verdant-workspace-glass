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

/** A real account's marketing (saved with the workspace): planned posts, who was asked for a review, page and referral switches. */
export interface PlannedPost { id: string; platform: Platform; title: string; day: string; time: string }
/** The public studio page (/p/<slug>). The slug itself is claimed on the server (app.pages). */
export interface PageSettings { slug: string; tagline: string; city: string; services: string[]; published: boolean }
export interface MarketingState {
  posts: PlannedPost[]; asked: string[]; available: boolean; referral: { on: boolean; reward: number };
  page?: PageSettings;
  /** Review ids kept off the public page. */
  hidden?: string[];
}
export const emptyPage: PageSettings = { slug: "", tagline: "", city: "", services: [], published: false };
export const emptyMarketing: MarketingState = { posts: [], asked: [], available: true, referral: { on: false, reward: 1000 }, page: emptyPage, hidden: [] };

/** A review a client wrote through their review link (written only by the server). */
export interface Review { id: string; clientId: string; name: string; company: string; rating: number; quote: string; at: string }

/** Public page links: 3–40 lowercase letters, numbers or dashes, not starting or ending with a dash. */
export const slugRe = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;
export const toSlug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");

/** "YYYY-MM-DD" in local time. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** The calendar strip's key for a day (month * 100 + date). */
export const stripKey = (d: Date) => d.getMonth() * 100 + d.getDate();
/** Monday of the week `d` is in. */
export function weekStart(d: Date) {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return m;
}
