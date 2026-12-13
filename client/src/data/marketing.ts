// Freelancer → Marketing sheet: content, ads, goals, playbook, public page, reviews, referrals.
import type { Lead, LeadSource } from "./leads";
import type { Template } from "./templates";

export const platforms = ["Instagram", "LinkedIn", "YouTube", "X", "Email", "Website"] as const;
export type Platform = (typeof platforms)[number];
export interface Testimonial { id: string; name: string; company: string; quote: string; rating: number }
export interface ReviewAsk { id: string; name: string; company: string; reason: string }

export interface PublicPage { url: string; name: string; owner: string; city: string; tagline: string; services: string[]; rating: number; reviews: number; views: number; enquiries: number; viewsTrend: number[] }

export const platformColor: Record<Platform, string> = {
  Instagram: "oklch(0.66 0.2 0)", LinkedIn: "oklch(0.55 0.15 250)", YouTube: "oklch(0.62 0.22 27)",
  X: "oklch(0.6 0.01 260)", Email: "oklch(0.62 0.13 160)", Website: "oklch(0.75 0.15 70)",
};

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

/* ---------- the workspace: content, ads, goals, playbook ---------- */

export const contentStages = [
  { id: "idea", label: "Idea", tag: "tag-rose", tint: "oklch(0.65 0.18 20 / 0.07)" },
  { id: "script", label: "Script", tag: "tag-lilac", tint: "oklch(0.65 0.15 300 / 0.07)" },
  { id: "production", label: "Recording", tag: "tag-peach", tint: "oklch(0.72 0.15 60 / 0.08)" },
  { id: "editing", label: "Editing", tag: "tag-sky", tint: "oklch(0.65 0.14 245 / 0.07)" },
  { id: "scheduled", label: "Scheduled", tag: "tag-lime", tint: "oklch(0.78 0.16 122 / 0.08)" },
  { id: "published", label: "Published", tag: "tag-mint", tint: "oklch(0.7 0.14 160 / 0.08)" },
] as const;
export type ContentStage = (typeof contentStages)[number]["id"];
export const formats = ["Post", "Reel", "Carousel", "Story", "Video", "Article", "Newsletter"] as const;
export type ContentFormat = (typeof formats)[number];
export const contentGoals = ["Get leads", "Build trust", "Grow audience", "Sell a service", "Show work"] as const;
export type ContentGoal = (typeof contentGoals)[number];

/** One piece of content. `day` is "" while it has no date yet. */
export interface PlannedPost {
  id: string; platform: Platform; title: string; day: string; time: string;
  status?: ContentStage; format?: ContentFormat; goal?: ContentGoal;
  /** Hook, script, caption: the page body. */
  notes?: string; link?: string; views?: number; leads?: number;
}
export const stageOf = (p: PlannedPost): ContentStage => p.status ?? "scheduled";

export const adPlatforms = ["Meta", "Google", "LinkedIn", "YouTube"] as const;
export const adObjectives = ["Leads", "Messages", "Sales", "Traffic", "Awareness"] as const;
export const adStages = [
  { id: "draft", label: "Draft", tag: "tag-lilac" },
  { id: "running", label: "Running", tag: "tag-mint" },
  { id: "paused", label: "Paused", tag: "tag-peach" },
  { id: "ended", label: "Ended", tag: "tag-sky" },
] as const;
/** A campaign, with the numbers copied from the ads manager (nothing is synced). Money is whole rupees. */
export interface Ad {
  id: string; name: string; platform: (typeof adPlatforms)[number]; objective: (typeof adObjectives)[number];
  status: (typeof adStages)[number]["id"]; budget: number; spend: number; clicks: number; leads: number;
  start: string; end: string; audience: string; copy: string; notes: string;
}
/** Cost per lead or click; null until there is something to divide by. */
export const costPer = (spend: number, n: number) => (n > 0 ? Math.round(spend / n) : null);

/** Targets for one month; `id` is "YYYY-MM". */
export interface MonthGoal { id: string; revenue: number; leads: number; posts: number; note: string }
export interface MonthActual { revenue: number; leads: number; posts: number }
/** What actually happened in `month`: money received, leads added and content published. */
export function monthActual(month: string, leads: Lead[], payments: { amount: number; at: string }[], posts: PlannedPost[]): MonthActual {
  const local = (iso: string) => dayKey(new Date(iso)).slice(0, 7);
  return {
    revenue: payments.filter((p) => local(p.at) === month).reduce((s, p) => s + p.amount, 0),
    leads: leads.filter((l) => l.addedAt && local(l.addedAt) === month).length,
    posts: posts.filter((p) => stageOf(p) === "published" && p.day.startsWith(month)).length,
  };
}

/** The studio's one-page marketing brief. */
export const playbookSections = [
  { id: "audience", title: "Ideal client", hint: "Who you want more of: industry, size, city, budget." },
  { id: "problem", title: "Their problem", hint: "What makes them start looking for help, in their words." },
  { id: "offer", title: "Your offer", hint: "What you sell them, the starting price and what they get." },
  { id: "proof", title: "Proof", hint: "Results, projects and lines from clients you can quote." },
  { id: "voice", title: "Voice", hint: "How you sound. Words you use and words you avoid." },
  { id: "pillars", title: "Content pillars", hint: "Three or four topics you post about again and again." },
] as const;
export type PlaybookKey = (typeof playbookSections)[number]["id"];
export interface QuickLink { id: string; label: string; url: string }
export type Playbook = Partial<Record<PlaybookKey, string>> & { links?: QuickLink[] };

/** A real account's marketing (saved with the workspace): content, ads, goals, playbook, review asks, page and referral switches. */
export interface Workboard { posts: PlannedPost[]; ads?: Ad[]; goals?: MonthGoal[]; playbook?: Playbook; templates?: Template[] }
export interface MarketingState extends Workboard {
  asked: string[]; available: boolean; referral: { on: boolean; reward: number };
  page?: PageSettings;
  /** Review ids kept off the public page. */
  hidden?: string[];
}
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
