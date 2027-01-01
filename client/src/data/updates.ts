/*
 * The updates log ("What's new"): what changed in Quicklee, newest first, in the owner's words.
 * Add an entry at the top when something people can see ships. `open` is the sheet the
 * "Try it" button opens (plus an optional form intent). `art` picks the painting behind it.
 */
export type UpdateTag = "new" | "better" | "fix";
export type UpdateArt = "lake" | "pond" | "kite" | "horizon" | "mono";

export type Update = {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  tag: UpdateTag;
  title: string;
  body: string;
  points?: string[];
  art: UpdateArt;
  open?: { sheet: string; intent?: string; label: string };
};

export const UPDATES: Update[] = [
  {
    id: "2026-12-28-lee-speaks", date: "2026-12-28", tag: "new", art: "kite",
    title: "Lee speaks your language",
    body: "Pick Hindi, Hinglish, Marathi, Tamil, Telugu or Bengali in your profile menu and Lee answers in it.",
    points: ["A little landmark shows for each one", "Auto still follows how you write"],
  },
  {
    id: "2026-12-27-entrance", date: "2026-12-27", tag: "better", art: "lake",
    title: "A bold new entrance",
    body: "Every page now opens on a dark stage: Lee, a big glowing quicklee and two laurels that grow in.",
    points: ["Short version on reloads", "Hidden when you turn on reduced motion"],
  },
  {
    id: "2026-12-27-lee-steps", date: "2026-12-27", tag: "new", art: "horizon",
    title: "See Lee think",
    body: "Lee shows each step while he works, then how long it took under the answer.",
    points: ["Steps fold away when he's done", "Phones skip the heavy voice model"],
  },
  {
    id: "2026-12-27-coupons", date: "2026-12-27", tag: "new", art: "kite",
    title: "Coupon codes at checkout",
    body: "Have a code? Type it in Plan & billing and see the new price before you pay.",
    open: { sheet: "settings", intent: "settings:plan", label: "Open Plan & billing" },
  },
  {
    id: "2026-12-27-2fa", date: "2026-12-27", tag: "new", art: "mono",
    title: "Two-step sign-in",
    body: "Protect your account with an authenticator app. Up to five devices, and a code at every sign-in.",
    open: { sheet: "settings", intent: "settings:security", label: "Turn it on" },
  },
  {
    id: "2026-12-27-dock", date: "2026-12-27", tag: "better", art: "pond",
    title: "Dock tools open instantly",
    body: "Calculator, notes and the rest now spring straight out of their icons, with no lag.",
  },
  {
    id: "2026-12-27-meet-lee", date: "2026-12-27", tag: "new", art: "lake",
    title: "Meet Lee on Home",
    body: "A one-time card where Lee peeks over a ticking task list, and Ask Lee opens his bar.",
  },
  {
    id: "2026-12-26-paper", date: "2026-12-26", tag: "new", art: "kite",
    title: "Kite, Horizon and Mono papers",
    body: "Three new styles for proposals, contracts and invoices, each with its own painted cover.",
    open: { sheet: "tools", label: "Write a paper" },
  },
  {
    id: "2026-12-26-backups", date: "2026-12-26", tag: "better", art: "horizon",
    title: "Nightly encrypted backups",
    body: "Your workspace is backed up every night and kept for 30 days, locked with its own key.",
  },
  {
    id: "2026-12-25-autopilot", date: "2026-12-25", tag: "new", art: "pond",
    title: "Lee on Autopilot",
    body: "Payment reminders, proposal nudges, meeting reminders and review requests, sent for you or held for a tap.",
    points: ["Off, Ask me or Autopilot for each", "A morning summary of your day"],
    open: { sheet: "settings", intent: "settings:lee", label: "Set up Autopilot" },
  },
  {
    id: "2026-12-24-gifts", date: "2026-12-24", tag: "new", art: "pond",
    title: "Gift a plan",
    body: "Gift links unwrap into a paid plan, with confetti and a short tour.",
  },
];

export const latestUpdate = UPDATES[0]!;

export const TAG_WORD: Record<UpdateTag, string> = { new: "New", better: "Better", fix: "Fixed" };

/** "27 Dec 2026" */
export const updateDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Updates grouped by month, newest first: [["December 2026", [...]], …]. */
export function byMonth(list: Update[]): [string, Update[]][] {
  const out = new Map<string, Update[]>();
  for (const u of list) {
    const k = new Date(`${u.date}T12:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
    out.set(k, [...(out.get(k) ?? []), u]);
  }
  return [...out];
}
