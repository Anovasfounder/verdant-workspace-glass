// Client welcome kit + milestone "moments" (gifts the studio gives the client).
// The kit is written by the freelancer (Clients → Portal → Welcome kit) and unwrapped by the
// client on their first visit to the portal. Moments are one wrapped gift per project phase:
// done phases can be unwrapped, the current one shows its progress, later ones stay sealed.
import type { PhaseStatus } from "./clientProjects";

export type WrapTone = "lilac" | "peach" | "lime" | "sky" | "rose";
export type WrapPattern = "hearts" | "suns" | "stars" | "dots";

export const wraps: Record<WrapTone, { label: string; pattern: WrapPattern; ink: string }> = {
  lilac: { label: "Lavender", pattern: "hearts", ink: "oklch(0.42 0.16 285)" },
  peach: { label: "Apricot", pattern: "suns", ink: "oklch(0.48 0.14 50)" },
  lime: { label: "Lime", pattern: "stars", ink: "oklch(0.42 0.12 135)" },
  sky: { label: "Sky", pattern: "dots", ink: "oklch(0.42 0.15 265)" },
  rose: { label: "Rose", pattern: "hearts", ink: "oklch(0.5 0.17 350)" },
};
export const wrapTones = Object.keys(wraps) as WrapTone[];

/** What the freelancer writes into the kit. */
export interface WelcomeKit { note: string; signedBy: string; wrap: WrapTone }

/** The note a new kit starts with; the freelancer can rewrite it. */
export function defaultNote(p: { client: string; project?: string | undefined; studio: string }) {
  const first = p.client.trim().split(/\s+/)[0] || "there";
  const what = p.project ? `your ${p.project.toLowerCase()}` : "your project";
  return `Dear ${first}, thank you for trusting ${p.studio} with ${what}. We don't take that lightly. This portal is your window into everything we do together: every step, every file, every rupee. You'll never have to chase us for an update. Let's make something you're proud of.`;
}

export function defaultKit(p: { client: string; project?: string | undefined; studio: string; signedBy: string }): WelcomeKit {
  return { note: defaultNote(p), signedBy: p.signedBy, wrap: "lilac" };
}

/** Short reference shown on the kit's folder tab, e.g. "OS/2026/11". */
export function kitCode(project: string, year: number, month: number) {
  const letters = project.split(/\s+/).filter(Boolean).map((w) => w[0]!.toUpperCase()).join("").slice(0, 3) || "PR";
  return `${letters}/${year}/${String(month).padStart(2, "0")}`;
}

/** One gift per project phase. `reveal` is what's inside once it's unwrapped. */
export interface Moment {
  phaseId: string; wrap: WrapTone;
  title: string; stat: string; thanks: string; deliverables: string[];
}

export const moments: Moment[] = [
  { phaseId: "p1", wrap: "lilac", title: "Your brand found its look", stat: "3 designs · approved in 2 days", deliverables: ["d4"],
    thanks: "Your quick feedback on the moodboard saved us a whole week. Thank you, Asha." },
  { phaseId: "p2", wrap: "peach", title: "Your store came to life", stat: "6 pages · phone and desktop", deliverables: ["d2", "d3"],
    thanks: "The product pages are some of our favourite work this year. Your photos made them sing." },
  { phaseId: "p3", wrap: "lime", title: "Cart, checkout and payments", stat: "Products, cart and UPI checkout", deliverables: ["d1"],
    thanks: "The engine room. Once this is in, your store can take real orders." },
  { phaseId: "p4", wrap: "sky", title: "Launch day", stat: "Go live + 2 weeks of support", deliverables: [],
    thanks: "The big one. We'll be right there with you when the first order comes in." },
];

export type MomentState = "unwrap" | "open" | "progress" | "sealed";

/** A finished phase is ready to unwrap (or already open); the current one shows progress; later ones are sealed. */
export function momentState(status: PhaseStatus, opened: boolean): MomentState {
  if (status === "done") return opened ? "open" : "unwrap";
  return status === "current" ? "progress" : "sealed";
}

/** How many of the gifts that can be opened have been opened, out of all gifts. */
export function openedCount(list: { phaseId: string; status: PhaseStatus }[], opened: string[]) {
  return { opened: list.filter((m) => m.status === "done" && opened.includes(m.phaseId)).length, ready: list.filter((m) => m.status === "done" && !opened.includes(m.phaseId)).length, total: list.length };
}

/** The client's saved progress through the kit and the moments they've unwrapped. */
export interface WelcomeState { opened: boolean; openedAt?: string; page: number; moments: string[] }
export const emptyWelcome: WelcomeState = { opened: false, page: 0, moments: [] };

/** Pages of the kit, in order. */
export const kitPages = ["parcel", "letter", "glance", "steps", "documents", "promises", "ready"] as const;
export type KitPage = (typeof kitPages)[number];

/** Keeps a page index inside the kit. */
export const clampPage = (i: number) => Math.max(0, Math.min(kitPages.length - 1, Math.round(i) || 0));
