/**
 * First-visit product tours: which page or sheet has one, its steps, and the pure rules
 * (where to place the tip, whether to ask). UI: components/portal/Tour.tsx; saved state:
 * lib/tour.ts. Tested in test/tours.test.ts.
 *
 * A step points at an element marked `data-tour="<id>"`. `target` may list a few ids:
 * the first one that is on screen wins (the desktop dock or the phone tab bar). Steps whose
 * element isn't there (a section the viewer can't see, an empty card) are skipped.
 */

export type TourPage = "home" | "client";
export type TourStep = { target: string | readonly string[]; title: string; body: string };
export type TourDef = { key: string; name: string; steps: readonly TourStep[] };
/** How a tour ended for someone. Any mark means it never opens by itself again. */
export type TourMark = { how: "done" | "skipped" | "declined"; at: string };

const nav = ["dock", "tabbar"] as const;

export const tours: Record<string, TourDef> = {
  home: {
    key: "home", name: "Home",
    steps: [
      { target: nav, title: "Every section, one tap away", body: "Projects, leads, clients and money each open as a sheet over Home." },
      { target: "stats", title: "Your numbers", body: "Clients, money collected, money owed and open leads, kept up to date." },
      { target: "actions", title: "Needs your action", body: "Invoices, revisions and follow-ups waiting on you. Do one now or push it to later." },
      { target: "topbar", title: "Find or create anything", body: "Press ⌘K to search, or use + New to add a project, lead, client or payment request." },
      { target: "quick", title: "Quick tools and Lee", body: "Meetings, a to-do list, a GST calculator and Lee, your assistant, live down here." },
    ],
  },
  "home:leads": {
    key: "home:leads", name: "Leads",
    steps: [
      { target: "leads-summary", title: "Your pipeline", body: "What your open leads are worth, where they come from and how warm they are." },
      { target: "leads-tools", title: "Filter, search, add", body: "Narrow the board by quality, find a lead by name, or add someone who just reached out." },
      { target: "leads-board", title: "Move leads along", body: "Swipe a card right to move it ahead, left to step back. Tap one for details." },
    ],
  },
  "home:projects": {
    key: "home:projects", name: "Projects",
    steps: [
      { target: "projects-summary", title: "The big picture", body: "What's in progress, what's still open and how many revisions are left." },
      { target: "projects-filter", title: "Find a project", body: "Filter by status, or search by name." },
      { target: "projects-grid", title: "Open a project", body: "Tap a card for its brief, scope, money, files and team." },
      { target: "projects-new", title: "Start a new one", body: "Client, scope, quote and team, all set up in one flow." },
    ],
  },
  "home:money": {
    key: "home:money", name: "Money",
    steps: [
      { target: "money-mode", title: "Manual or automatic", body: "Get paid straight to your UPI or bank, or collect through checkout and withdraw." },
      { target: "money-hero", title: "Your money at a glance", body: "What you've earned and what's ready to withdraw to your bank or UPI." },
      { target: "money-methods", title: "Where you get paid", body: "Your UPI, bank, cards and QR. Clients see the default one on invoices." },
    ],
  },
  client: {
    key: "client", name: "your portal",
    steps: [
      { target: nav, title: "Everything in one place", body: "Your project, documents, payments and messages with the studio." },
      { target: "project", title: "Where things stand", body: "The current phase of your project, what's done and what's next." },
      { target: "due", title: "What's due", body: "Your next payment and when it's due. You can pay right here." },
      { target: "actions", title: "Waiting on you", body: "Approvals, signatures and replies the studio needs from you." },
      { target: "moments", title: "Moments", body: "A small gift to open each time a phase of your project wraps up." },
    ],
  },
  "client:payments": {
    key: "client:payments", name: "Payments",
    steps: [
      { target: "pay-widget", title: "Pay in one slide", body: "Choose UPI, card or bank, then slide to pay. A bank transfer shows the details to copy." },
      { target: "pay-due", title: "When it's due", body: "Your next due date, marked on the calendar." },
      { target: "pay-plan", title: "Your payment plan", body: "What's paid and what's left, milestone by milestone." },
      { target: "pay-history", title: "Every receipt", body: "Each payment you've made, with its receipt." },
    ],
  },
};

/** The tour for a page, or for the sheet open on it. Null when there isn't one. */
export const tourFor = (page: TourPage | null, sheet: string | null): TourDef | null =>
  page ? tours[sheet ? `${page}:${sheet}` : page] ?? null : null;

/** Asks by itself only on the first visit: any mark (finished, skipped, said no) stops it. */
export const shouldAsk = (marks: Record<string, TourMark>, key: string) => !marks[key];

export const targetIds = (s: TourStep): readonly string[] => (typeof s.target === "string" ? [s.target] : s.target);
export const stepLabel = (i: number, n: number) => `${i + 1} of ${n}`;

export type Box = { top: number; left: number; width: number; height: number };
export type Side = "bottom" | "top" | "right" | "left" | "over";

/** The lit hole: the target plus padding, kept on screen (a tall board is cut at the edges). */
export function spotBox(r: Box, view: { w: number; h: number }, pad = 8, edge = 6): Box {
  const top = Math.max(edge, r.top - pad), left = Math.max(edge, r.left - pad);
  const bottom = Math.min(view.h - edge, r.top + r.height + pad), right = Math.min(view.w - edge, r.left + r.width + pad);
  return { top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

/**
 * Where the tip card goes: under the spot if it fits, else above, else beside it, else
 * over the bottom of the spot (a target bigger than the screen). Always fully on screen.
 */
export function placeTip(spot: Box, tip: { w: number; h: number }, view: { w: number; h: number }, gap = 14, edge = 12): { top: number; left: number; side: Side } {
  const clampX = (x: number) => Math.max(edge, Math.min(x, view.w - tip.w - edge));
  const clampY = (y: number) => Math.max(edge, Math.min(y, view.h - tip.h - edge));
  const cx = clampX(spot.left + spot.width / 2 - tip.w / 2);
  const cy = clampY(spot.top + spot.height / 2 - tip.h / 2);
  const below = view.h - (spot.top + spot.height) - gap - edge;
  const above = spot.top - gap - edge;
  if (below >= tip.h) return { top: spot.top + spot.height + gap, left: cx, side: "bottom" };
  if (above >= tip.h) return { top: spot.top - gap - tip.h, left: cx, side: "top" };
  if (view.w - (spot.left + spot.width) - gap - edge >= tip.w) return { top: cy, left: spot.left + spot.width + gap, side: "right" };
  if (spot.left - gap - edge >= tip.w) return { top: cy, left: spot.left - gap - tip.w, side: "left" };
  return { top: clampY(Math.min(spot.top + spot.height, view.h) - tip.h - gap), left: cx, side: "over" };
}
