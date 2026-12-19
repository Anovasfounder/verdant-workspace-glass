// Client meetings booked from the quick dock (QuickDock → Meetings).
// Times are ISO strings so the shape can become a database table later.
import type { IntegrationId } from "./settings";

export type MeetingMode = "meet" | "zoom" | "call" | "office";
export type MeetingStatus = "scheduled" | "done" | "cancelled" | "no-show";

export interface Meeting {
  id: string;
  clientId: string;
  /** Kept on the meeting so history still reads well if the client is removed. */
  clientName: string;
  company: string;
  title: string;
  /** Start, ISO 8601. */
  start: string;
  minutes: number;
  mode: MeetingMode;
  notes: string;
  status: MeetingStatus;
  /** Written after the meeting (history). */
  outcome?: string | undefined;
  /** Join link (Google Meet or Zoom), made on the studio's connected account. */
  link?: string | undefined;
  /** The Google Calendar event (the client's emailed invite) and the Zoom meeting, to cancel them. */
  googleEventId?: string | undefined;
  zoomId?: string | undefined;
  /** True when the client was emailed a calendar invite. */
  invited?: boolean | undefined;
}

export const meetingModes: { id: MeetingMode; label: string; hint: string; needs?: IntegrationId }[] = [
  { id: "meet", label: "Google Meet", hint: "Video link in the invite", needs: "google-meet" },
  { id: "zoom", label: "Zoom", hint: "Video link in the invite", needs: "zoom" },
  { id: "call", label: "Phone call", hint: "You call the client" },
  { id: "office", label: "In person", hint: "At their office or yours" },
];
/** A meeting as the client sees it in their portal (app.portal_meetings): no internal ids. */
export interface ClientMeeting {
  id: string; title: string; start: string; minutes: number; mode: MeetingMode; status: MeetingStatus;
  notes?: string; outcome?: string;
  /** Join link, only while the meeting is still on. */
  link?: string;
}

/** The studio's meetings with one client, shaped like the portal's (used by /demo). */
export const toClientMeetings = (list: Meeting[], clientId: string): ClientMeeting[] =>
  list.filter((m) => m.clientId === clientId).map((m) => ({
    id: m.id, title: m.title, start: m.start, minutes: m.minutes, mode: m.mode, status: m.status,
    ...(m.notes && { notes: m.notes }), ...(m.outcome && { outcome: m.outcome }),
    ...(m.link && m.status === "scheduled" && { link: m.link }),
  }));

export const modeLabel = Object.fromEntries(meetingModes.map((m) => [m.id, m.label])) as Record<MeetingMode, string>;

export const durations = [15, 30, 45, 60, 90] as const;
export const timePicks = ["10:00", "11:30", "14:00", "16:00", "18:00"] as const;
export const titlePicks = ["Kick-off call", "Design review", "Weekly check-in", "Feedback session", "Handover"] as const;

export const statusLabel: Record<MeetingStatus, string> = { scheduled: "Scheduled", done: "Done", cancelled: "Cancelled", "no-show": "No-show" };

const DAY = 86_400_000;
const at = (base: Date, dayOffset: number, hh: number, mm = 0) => {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + dayOffset, hh, mm);
  return d.toISOString();
};

/** Sample meetings around today, so the panel always has something upcoming and a history. */
export function seedMeetings(now: Date = new Date()): Meeting[] {
  return [
    { id: "m1", clientId: "asha", clientName: "Asha Rao", company: "Asha Foods", title: "Payment gateway walkthrough", start: at(now, 1, 11, 30), minutes: 30, mode: "meet", notes: "Show Razorpay test checkout. Confirm GST on invoices.", status: "scheduled" },
    { id: "m2", clientId: "kunal", clientName: "Kunal Mehta", company: "Kunal Fitness", title: "Design review", start: at(now, 2, 16), minutes: 45, mode: "zoom", notes: "Booking flow screens v2.", status: "scheduled" },
    { id: "m3", clientId: "ravi", clientName: "Ravi Iyer", company: "Iyer & Co", title: "Kick-off call", start: at(now, 5, 10), minutes: 30, mode: "call", notes: "Scope and rough quote for the firm website.", status: "scheduled" },
    { id: "m4", clientId: "meera", clientName: "Meera Shah", company: "Meera Interiors", title: "Launch check-in", start: at(now, -2, 15), minutes: 30, mode: "meet", notes: "", status: "done", outcome: "Approved launch for Friday. Wants a blog section next." },
    { id: "m5", clientId: "asha", clientName: "Asha Rao", company: "Asha Foods", title: "Frontend handover", start: at(now, -6, 12), minutes: 60, mode: "office", notes: "Bring the printed style guide.", status: "done", outcome: "Frontend signed off. Backend starts this week." },
    { id: "m6", clientId: "kunal", clientName: "Kunal Mehta", company: "Kunal Fitness", title: "Contract questions", start: at(now, -9, 18), minutes: 15, mode: "call", notes: "", status: "no-show" },
    { id: "m7", clientId: "meera", clientName: "Meera Shah", company: "Meera Interiors", title: "Moodboard review", start: at(now, -34, 11), minutes: 45, mode: "zoom", notes: "", status: "done", outcome: "Picked the warm palette." },
    { id: "m8", clientId: "ravi", clientName: "Ravi Iyer", company: "Iyer & Co", title: "Intro call", start: at(now, -38, 17), minutes: 15, mode: "call", notes: "", status: "cancelled" },
  ];
}

type Timed = Pick<Meeting, "start" | "minutes" | "status">;
export const endOf = (m: Pick<Meeting, "start" | "minutes">) => new Date(m.start).getTime() + m.minutes * 60_000;

/** A scheduled meeting that has already ended counts as done. */
export const effectiveStatus = (m: Timed, now: Date = new Date()): MeetingStatus =>
  m.status === "scheduled" && endOf(m) <= now.getTime() ? "done" : m.status;

/** Upcoming (still scheduled, not ended; soonest first) and history (everything else; newest first). */
export function splitMeetings<T extends Timed>(list: T[], now: Date = new Date()) {
  const upcoming = list.filter((m) => effectiveStatus(m, now) === "scheduled").sort((a, b) => a.start.localeCompare(b.start));
  const history = list.filter((m) => effectiveStatus(m, now) !== "scheduled").sort((a, b) => b.start.localeCompare(a.start));
  return { upcoming, history };
}

/** True while the meeting is running (or starts within 10 minutes): shows "Join". */
export const isLive = (m: Pick<Meeting, "start" | "minutes">, now: Date = new Date()) => {
  const s = new Date(m.start).getTime();
  return now.getTime() >= s - 10 * 60_000 && now.getTime() < endOf(m);
};

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "Today", "Tomorrow", or "Mon, 8 Dec". */
export function dayLabel(iso: string, now: Date = new Date()) {
  const d = new Date(iso);
  const diff = Math.round((startOfDay(d) - startOfDay(now)) / DAY);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

export const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

/** Group a sorted list into labelled buckets, keeping order. */
export function groupBy<T>(list: T[], key: (x: T) => string) {
  const out: { label: string; items: T[] }[] = [];
  for (const x of list) {
    const k = key(x);
    const last = out[out.length - 1];
    if (last && last.label === k) last.items.push(x);
    else out.push({ label: k, items: [x] });
  }
  return out;
}

export const monthLabel = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

/** "In 2 days", "In 3 h", "In 25 min", "Now". */
export function countdown(iso: string, now: Date = new Date()) {
  const ms = new Date(iso).getTime() - now.getTime();
  if (ms <= 0) return "Now";
  const min = Math.round(ms / 60_000);
  if (min < 60) return `In ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `In ${h} h`;
  const d = Math.round(ms / DAY);
  return `In ${d} day${d === 1 ? "" : "s"}`;
}

/** Keep only the room code. Account and tracking parameters belong to the host. */
export function meetLink(input: string): string | undefined {
  const code = /^(?:https:\/\/meet\.google\.com\/)?([a-z]{3}-[a-z]{4}-[a-z]{3})\/?(?:[?#].*)?$/i.exec(input.trim())?.[1];
  return code ? `https://meet.google.com/${code.toLowerCase()}` : undefined;
}

export interface MeetingDraft { clientId: string; date: string; time: string; minutes: number; mode: MeetingMode; title: string; notes: string }

/** ISO start from a yyyy-mm-dd date and an hh:mm time in local time. */
export function draftStart(d: Pick<MeetingDraft, "date" | "time">) {
  const [y, mo, da] = d.date.split("-").map(Number);
  const [h, mi] = d.time.split(":").map(Number);
  if (!y || !mo || !da || h === undefined || mi === undefined || Number.isNaN(h) || Number.isNaN(mi)) return null;
  return new Date(y, mo - 1, da, h, mi);
}

/** The first problem with a draft, or "" when it can be booked. */
export function validateDraft(d: MeetingDraft, list: Meeting[], now: Date = new Date()): string {
  if (!d.clientId) return "Pick a client.";
  const start = draftStart(d);
  if (!start) return "Pick a date and a time.";
  if (start.getTime() < now.getTime()) return "That time has already passed.";
  const s = start.getTime(), e = s + d.minutes * 60_000;
  const clash = list.find((m) => effectiveStatus(m, now) === "scheduled" && new Date(m.start).getTime() < e && endOf(m) > s);
  if (clash) return `Clashes with “${clash.title}” at ${timeLabel(clash.start)}.`;
  return "";
}

/** yyyy-mm-dd for a date input, in local time. */
export const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** One meeting placed on the Today grid: `top` and `height` in hours from the grid's first hour. */
export interface DaySlot<T> { m: T; top: number; height: number }

/**
 * Today's meetings (not cancelled) laid out on an hour grid for the Meetings "Today" view.
 * The window runs from an hour before the earliest of now / the first meeting to an hour after the
 * latest of now / the last meeting end, in whole hours, at least `minHours` long and inside the day.
 */
export function dayGrid<T extends Pick<Meeting, "start" | "minutes" | "status">>(list: T[], now: Date = new Date(), minHours = 4) {
  const day = startOfDay(now);
  const today = list
    .filter((m) => m.status !== "cancelled" && startOfDay(new Date(m.start)) === day)
    .sort((a, b) => a.start.localeCompare(b.start));
  const hourOf = (t: number) => (t - day) / 3_600_000;
  const nowH = hourOf(now.getTime());
  const firstH = Math.min(nowH, ...today.map((m) => hourOf(new Date(m.start).getTime())));
  const lastH = Math.max(nowH, ...today.map((m) => hourOf(endOf(m))));
  let from = Math.max(0, Math.floor(firstH) - 1);
  let to = Math.min(24, Math.ceil(lastH) + 1);
  if (to - from < minHours) { to = Math.min(24, from + minHours); from = Math.max(0, to - minHours); }
  const slots: DaySlot<T>[] = today.map((m) => ({ m, top: hourOf(new Date(m.start).getTime()) - from, height: m.minutes / 60 }));
  return { from, to, hours: to - from, now: nowH - from, slots };
}

/** "9 AM", "12 PM": the grid's hour labels. */
export const hourLabel = (h: number) => `${h % 12 || 12} ${h % 24 < 12 ? "AM" : "PM"}`;

/* ---------- Clock faces, time left, month grid, time zones ---------- */

/** "3:30" and "PM" apart, so the meridiem can sit lighter than the digits. */
export function clockParts(iso: string, timeZone?: string) {
  const d = new Date(iso);
  const clock = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", ...(timeZone && { timeZone }) }).replace(/\s?[ap]\.?m\.?$/i, "");
  const hour = Number(d.toLocaleString("en-GB", { hour: "2-digit", hourCycle: "h23", ...(timeZone && { timeZone }) }));
  return { clock, half: hour < 12 ? "AM" : "PM" };
}

/** Exact time to a moment, to the minute: "39 min", "5h 39m", "2d 4h". "" once it has passed. */
export function timeLeft(iso: string | number, now: Date = new Date()) {
  const min = Math.ceil((new Date(iso).getTime() - now.getTime()) / 60_000);
  if (min <= 0) return "";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h${min % 60 ? ` ${min % 60}m` : ""}`;
  const d = Math.floor(h / 24);
  return `${d}d${h % 24 ? ` ${h % 24}h` : ""}`;
}

/** A month as weeks of 7 (Sunday first); days outside the month are null. */
export function monthWeeks(year: number, month: number): (Date | null)[][] {
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array<null>(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => new Date(year, month, i + 1))];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

/** Days (yyyy-mm-dd) that already have a scheduled meeting, for the date picker's dots. */
export const bookedDays = (list: Meeting[], now: Date = new Date()) =>
  new Set(list.filter((m) => effectiveStatus(m, now) === "scheduled").map((m) => isoDay(new Date(m.start))));

/** Time zones a studio's clients are most often in. The label is the city people say. */
export const meetingZones = [
  { id: "Asia/Kolkata", label: "India" },
  { id: "Asia/Dubai", label: "Dubai" },
  { id: "Asia/Singapore", label: "Singapore" },
  { id: "Asia/Tokyo", label: "Tokyo" },
  { id: "Australia/Sydney", label: "Sydney" },
  { id: "Europe/London", label: "London" },
  { id: "Europe/Berlin", label: "Berlin · Paris" },
  { id: "America/New_York", label: "New York" },
  { id: "America/Toronto", label: "Toronto" },
  { id: "America/Chicago", label: "Chicago" },
  { id: "America/Los_Angeles", label: "Los Angeles" },
] as const;

const cityZones: Record<string, string> = {
  dubai: "Asia/Dubai", "abu dhabi": "Asia/Dubai", singapore: "Asia/Singapore", tokyo: "Asia/Tokyo", sydney: "Australia/Sydney", melbourne: "Australia/Sydney",
  london: "Europe/London", manchester: "Europe/London", berlin: "Europe/Berlin", paris: "Europe/Berlin", amsterdam: "Europe/Berlin", munich: "Europe/Berlin",
  "new york": "America/New_York", nyc: "America/New_York", boston: "America/New_York", miami: "America/New_York", toronto: "America/Toronto",
  chicago: "America/Chicago", austin: "America/Chicago", dallas: "America/Chicago", "los angeles": "America/Los_Angeles", "san francisco": "America/Los_Angeles", seattle: "America/Los_Angeles",
};

/** Old IANA names some systems still report, mapped to the ones in the list above. */
const zoneAliases: Record<string, string> = { "Asia/Calcutta": "Asia/Kolkata", "US/Eastern": "America/New_York", "US/Pacific": "America/Los_Angeles", "US/Central": "America/Chicago", "Europe/Paris": "Europe/Berlin" };
export const canonicalZone = (id: string) => zoneAliases[id] ?? id;

/** The zone for a city the client typed, when it's one we know (else undefined: no guessing). */
export const zoneForCity = (city: string) => cityZones[city.trim().toLowerCase()];

/** Minutes a zone is ahead of UTC at a moment (DST included). */
export function zoneOffset(timeZone: string, at: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" })
    .formatToParts(at).map((x) => [x.type, x.value]));
  const n = (k: string) => Number(p[k]);
  const asUtc = Date.UTC(n("year"), n("month") - 1, n("day"), n("hour") % 24, n("minute"));
  return Math.round((asUtc - Math.floor(at.getTime() / 60_000) * 60_000) / 60_000);
}

/** How far `other` is from `mine` at a moment: "−5H 30M", "+3H", or "" when they match. */
export function zoneGap(mine: string, other: string, at: Date) {
  const diff = zoneOffset(other, at) - zoneOffset(mine, at);
  if (!diff) return "";
  const a = Math.abs(diff);
  return `${diff < 0 ? "−" : "+"}${Math.floor(a / 60)}H${a % 60 ? ` ${a % 60}M` : ""}`;
}

/** True when a moment falls outside 8 AM–9 PM in a zone: worth a heads-up before booking. */
export function oddHour(iso: string, timeZone: string) {
  const h = Number(new Date(iso).toLocaleString("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone }));
  return h < 8 || h >= 21;
}

/** Day name in a zone, to say "Tue" when the client's date differs from yours. */
export const zoneDay = (iso: string, timeZone: string) => new Date(iso).toLocaleDateString("en-IN", { weekday: "short", timeZone });
