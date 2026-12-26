"use client";

// What Lee can do for you (Phase 2). The model only PROPOSES an action; this file checks it against
// real data (the client must exist, the person must have that section) and, after they confirm
// on the card, runs the same code the buttons use. Nothing here runs without a Confirm.
//   message  → sealed in this browser and sent into the client's chat (end-to-end encrypted)
//   todo     → added to the quick dock's to-do list
//   meeting  → booked like the Meetings scheduler (calendar invite / Meet / Zoom when connected)
//   document → a draft in Documents, written by Lee, opened for you to finish and send
//   lead     → added to Leads
//   client_update / project_update / lead_update → changes fields on one record, with Undo
//   reschedule / cancel_meeting → moves or cancels a booked meeting (the client is told)
//   email     → emails a client at their saved address, now (owner/admin; drizzle/0042)
//   autopilot → changes Settings → Lee → Autopilot, with Undo (owner/admin)
//   outbox    → sends now or stops an email Lee has waiting (owner/admin)
// Lee never deletes (a project can only be archived), and never touches payments, sending or
// signing documents, the team, portal access, connections, brand or GST settings.
import { playSound } from "@/lib/chime";
import { chatAction } from "@/app/actions/chat";
import type { ClientProfile } from "@/data/clients";
import {
  draftStart,
  isoDay,
  validateDraft,
  type Meeting,
  type MeetingMode,
} from "@/data/meetings";
import { updateTasks } from "./tasks";
import type { Todo } from "@/data/workspace";
import type { LeadSource } from "@/data/leads";
import type { Member } from "@/data/team";
import { canEditProject, canSee } from "@/lib/access";
import { skillAllowed } from "@/data/lee-skills";
import { cancelMeetingAction } from "@/app/actions/meetings";
import { statusLabel, type Priority, type ProjectPatch, type ProjectFull, type ProjectStatus } from "@/data/projects";
import type { Lead, LeadQuality, LeadStage } from "@/data/leads";
import { updateClient, updateProject } from "@/lib/data-actions";
import { makeMeeting } from "@/lib/book-meeting";
import { limitMessage, planOf } from "@/data/billing";
import { currentPlan } from "@/lib/plan-badge";
import { sealMessage, syncChatKeys } from "@/lib/e2e/chat-keys";
import { pingChat } from "@/lib/live-chat";
import { emailClientAction, sendLeeEmailAction, stopLeeEmailAction, type OutboxItem } from "@/app/actions/lee-today";
import { autoLabel, autoSettings, FOLLOW_UPS, leadEmail, modeLabel, type AutoMode, type AutoSettings, type FollowUp } from "@/data/lee-autopilot";
import { businessStore } from "@/lib/session";
import { intent } from "@/components/portal/formIntent";
import { MAX_MESSAGE } from "@/lib/messages";
import { navigateSheet } from "@/lib/navigate-sheet";
import { docOpener, pipe } from "@/lib/pipeline-store";
import { meetingsStore } from "@/lib/session";
import { uid } from "@/lib/store";

/** What the model sends (flat, every field optional; see `action` in src/server/lee.ts). */
export interface RawAction {
  type: "message" | "todo" | "meeting" | "document" | "lead" | "client_update" | "project_update" | "lead_update" | "reschedule" | "cancel_meeting" | "email" | "autopilot" | "outbox";
  summary: string;
  subject?: string;
  now?: boolean;
  followUp?: FollowUp | "all";
  mode?: AutoMode;
  paused?: boolean;
  morning?: boolean;
  mailId?: string;
  op?: "send" | "stop";
  projectId?: string;
  leadId?: string;
  meetingId?: string;
  email?: string;
  phone?: string;
  city?: string;
  note?: string;
  status?: ProjectStatus;
  progress?: number;
  dueDate?: string;
  priority?: Priority;
  archive?: boolean;
  stage?: LeadStage;
  quality?: LeadQuality;
  next?: string;
  clientId?: string;
  text?: string;
  title?: string;
  date?: string;
  time?: string;
  minutes?: number;
  docKind?: "invoice" | "proposal" | "contract";
  lines?: { label: string; amount: number }[];
  name?: string;
  company?: string;
  need?: string;
  value?: number;
  source?: LeadSource;
}

type Who = { clientId: string; client: string; contact: string };
/** One field Lee wants to change, shown on the card as "label: from → to". */
export type Change = { label: string; from: string; to: string };
type Fields = Record<string, string | number | boolean>;
export type EditTarget = "client" | "project" | "lead";
export type LeeAction = { summary: string } & (
  | ({ type: "message"; text: string } & Who)
  | { type: "todo"; text: string }
  | ({
      type: "meeting";
      title: string;
      date: string;
      time: string;
      minutes: number;
    } & Who)
  | ({
      type: "document";
      docKind: "invoice" | "proposal" | "contract";
      title: string;
      lines: { label: string; amount: number }[];
    } & Who)
  | {
      type: "lead";
      name: string;
      company: string;
      need: string;
      value: number;
      source: LeadSource;
    }
  | { type: "edit"; target: EditTarget; id: string; name: string; changes: Change[]; patch: Fields }
  | { type: "reschedule"; meetingId: string; title: string; client: string; from: string; date: string; time: string; minutes: number }
  | { type: "cancel_meeting"; meetingId: string; title: string; client: string; when: string }
  | { type: "email"; to: string; subject: string; text: string; /** They said "send it": goes by itself after a countdown. */ now: boolean; /** Who it's to: a client, or a lead (someone who enquired). */ client: string; clientId?: string; leadId?: string }
  | { type: "autopilot"; patch: Partial<AutoSettings>; changes: Change[] }
  | { type: "outbox"; mailId: string; op: "send" | "stop"; subject: string; to: string }
);

export interface ActionEnv {
  clients: ClientProfile[];
  /** The signed-in teammate (null for a solo freelancer, who can do everything). */
  actor: (Pick<Member, "role" | "sections" | "projects"> & { id?: string }) | null;
  /** Projects this person can see, leads and booked meetings (left out: Lee can't change them). */
  projects?: ProjectFull[];
  leads?: Lead[];
  meetings?: Meeting[];
  now?: Date;
  /** Settings → Lee: skills the owner turned off. Their cards are never shown. */
  off?: readonly string[];
  /** Autopilot as saved now, and the emails Lee has waiting (owner and admins only). */
  auto?: unknown;
  waiting?: Pick<OutboxItem, "id" | "kind" | "status" | "subject" | "to" | "client">[];
}

/** Owners, admins and solo freelancers run Autopilot and email clients (the database checks the same). */
const runsAutopilot = (actor: ActionEnv["actor"]) => !actor || actor.role === "owner" || actor.role === "admin";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const statuses: ProjectStatus[] = ["planning", "active", "review", "completed", "on-hold"];
const priorities: Priority[] = ["low", "medium", "high"];
const leadStages: LeadStage[] = ["new", "contacted", "proposal", "won", "lost"];
const qualities: LeadQuality[] = ["hot", "warm", "cold"];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "Tue 12 Dec, 15:30" in India time, for meeting cards. */
export const meetingWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
/** A note is added under what is already there, never replacing it. */
const withNote = (old: string | undefined, note: string) => (old?.trim() ? `${old.trim()}\n${note}` : note);

/** Keeps the fields that really change, and lists them for the card. Null when nothing changes. */
function diff(rows: [key: string, label: string, from: string | number | boolean | undefined, to: string | number | boolean | undefined, show?: (v: string | number | boolean | undefined) => string][]) {
  const patch: Fields = {};
  const changes: Change[] = [];
  for (const [key, label, from, to, show = (v: string | number | boolean | undefined) => (v === undefined || v === "" ? "—" : String(v))] of rows) {
    if (to === undefined || to === from) continue;
    patch[key] = to;
    changes.push({ label, from: show(from), to: show(to) });
  }
  return changes.length ? { patch, changes } : null;
}

const clean = (s: string | undefined, max = 200) =>
  (s ?? "").trim().slice(0, max);

/** Turns the model's proposal into an action the panel can show, or null when it doesn't check out. */
export function prepareAction(
  raw: RawAction | undefined,
  env: ActionEnv,
): LeeAction | null {
  if (!raw) return null;
  if (!skillAllowed(env.off, raw.type)) return null;
  const summary = clean(raw.summary, 160) || "Lee prepared this";
  const c = raw.clientId
    ? env.clients.find((x) => x.id === raw.clientId && x.status !== "past")
    : undefined;
  const who = c && {
    clientId: c.id,
    client: c.company || c.name,
    contact: c.name,
  };
  const can = (s: Parameters<typeof canSee>[1]) => canSee(env.actor, s);
  switch (raw.type) {
    case "message": {
      const text = clean(raw.text, MAX_MESSAGE);
      return who && text && can("chats")
        ? { type: "message", summary, text, ...who }
        : null;
    }
    case "todo": {
      const text = clean(raw.text, 140);
      return text ? { type: "todo", summary, text } : null;
    }
    case "meeting": {
      if (!who || !can("clients")) return null;
      const date = /^\d{4}-\d{2}-\d{2}$/.test(raw.date ?? "")
        ? raw.date!
        : isoDay(new Date(Date.now() + 86_400_000));
      const time = /^\d{2}:\d{2}$/.test(raw.time ?? "") ? raw.time! : "11:00";
      const minutes = [15, 30, 45, 60].includes(raw.minutes ?? 0)
        ? raw.minutes!
        : 30;
      return {
        type: "meeting",
        summary,
        title: clean(raw.title, 80) || "Catch-up",
        date,
        time,
        minutes,
        ...who,
      };
    }
    case "document": {
      if (!who || !can("documents") || !raw.docKind) return null;
      const lines = (raw.lines ?? [])
        .filter(
          (l) => l.label.trim() && Number.isFinite(l.amount) && l.amount >= 0,
        )
        .slice(0, 12)
        .map((l) => ({
          label: clean(l.label, 120),
          amount: Math.round(l.amount),
        }));
      return {
        type: "document",
        summary,
        docKind: raw.docKind,
        title: clean(raw.title, 80),
        lines,
        ...who,
      };
    }
    case "client_update": {
      if (!c || !can("clients")) return null;
      const email = clean(raw.email, 120);
      const note = clean(raw.note, 300);
      const d = diff([
        ["email", "Email", c.email, EMAIL.test(email) ? email : undefined],
        ["phone", "Phone", c.phone, clean(raw.phone, 24) || undefined],
        ["city", "City", c.city, clean(raw.city, 60) || undefined],
        ["notes", "Notes", c.notes, note ? withNote(c.notes, note) : undefined, (v) => (v === c.notes ? (c.notes ? "…" : "—") : `+ ${note}`)],
      ]);
      return d ? { type: "edit", target: "client", summary, id: c.id, name: c.company || c.name, ...d } : null;
    }
    case "project_update": {
      const p = env.projects?.find((x) => x.id === raw.projectId);
      if (!p || !can("projects") || !canEditProject(env.actor && { id: env.actor.id ?? "", role: env.actor.role }, p)) return null;
      const progress = Number.isFinite(raw.progress) ? Math.min(100, Math.max(0, Math.round(raw.progress!))) : undefined;
      const d = diff([
        ["status", "Status", p.status, raw.status && statuses.includes(raw.status) ? raw.status : undefined, (v) => statusLabel[v as ProjectStatus] ?? "—"],
        ["progress", "Progress", p.progress, progress, (v) => `${v ?? 0}%`],
        ["dueDate", "Due", p.dueDate, DAY.test(raw.dueDate ?? "") ? raw.dueDate : undefined],
        ["priority", "Priority", p.priority, raw.priority && priorities.includes(raw.priority) ? raw.priority : undefined, (v) => cap(String(v ?? "—"))],
        ["archived", "Archived", !!p.archived, raw.archive ? true : undefined, (v) => (v ? "Yes" : "No")],
      ]);
      return d ? { type: "edit", target: "project", summary, id: p.id, name: p.name, ...d } : null;
    }
    case "lead_update": {
      const l = env.leads?.find((x) => x.id === raw.leadId);
      if (!l || !can("leads")) return null;
      const note = clean(raw.note, 300);
      const d = diff([
        ["stage", "Stage", l.stage, raw.stage && leadStages.includes(raw.stage) ? raw.stage : undefined, (v) => cap(String(v))],
        ["quality", "Quality", l.quality, raw.quality && qualities.includes(raw.quality) ? raw.quality : undefined, (v) => cap(String(v))],
        ["next", "Next step", l.next, clean(raw.next, 80) || undefined],
        ["note", "Note", l.note, note ? withNote(l.note, note) : undefined, (v) => (v === l.note ? (l.note ? "…" : "—") : `+ ${note}`)],
      ]);
      return d ? { type: "edit", target: "lead", summary, id: l.id, name: l.company && l.company !== "—" ? `${l.name} (${l.company})` : l.name, ...d } : null;
    }
    case "reschedule":
    case "cancel_meeting": {
      const now = (env.now ?? new Date()).getTime();
      const m = env.meetings?.find((x) => x.id === raw.meetingId && x.status === "scheduled" && new Date(x.start).getTime() > now);
      if (!m || !can("clients")) return null;
      const base = { meetingId: m.id, title: m.title, client: m.company || m.clientName };
      if (raw.type === "cancel_meeting") return { type: "cancel_meeting", summary, ...base, when: meetingWhen(m.start) };
      if (!DAY.test(raw.date ?? "") || !TIME.test(raw.time ?? "")) return null;
      const minutes = [15, 30, 45, 60].includes(raw.minutes ?? 0) ? raw.minutes! : m.minutes;
      return { type: "reschedule", summary, ...base, from: meetingWhen(m.start), date: raw.date!, time: raw.time!, minutes };
    }
    case "email": {
      // To a client at their saved address, or to an open lead at theirs (or the one they typed on the page).
      const lead = !c && raw.leadId ? env.leads?.find((x) => x.id === raw.leadId && x.stage !== "won" && x.stage !== "lost") : undefined;
      const to = (c ? c.email?.trim() : lead ? leadEmail(lead) : "") ?? "";
      const subject = clean(raw.subject, 200);
      const text = clean(raw.text, 6000);
      if (!(c || lead) || !EMAIL.test(to) || !subject || !text || !runsAutopilot(env.actor)) return null;
      return { type: "email", summary, to, subject, text, now: raw.now === true, ...(c ? { clientId: c.id, client: c.company || c.name } : { leadId: lead!.id, client: lead!.name }) };
    }
    case "autopilot": {
      if (!runsAutopilot(env.actor)) return null;
      const s = autoSettings(env.auto);
      const kinds = raw.followUp === "all" ? [...FOLLOW_UPS] : raw.followUp && FOLLOW_UPS.includes(raw.followUp) ? [raw.followUp] : [];
      const mode = raw.mode && ["off", "ask", "auto"].includes(raw.mode) ? raw.mode : undefined;
      const onOff = (v: string | number | boolean | undefined) => (v ? "On" : "Off");
      const d = diff([
        ...kinds.map((k): Parameters<typeof diff>[0][number] => [k, autoLabel[k], s[k], mode, (v) => modeLabel[v as AutoMode]]),
        ["paused", "Pause Lee", s.paused, typeof raw.paused === "boolean" ? raw.paused : undefined, (v) => (v ? "Paused" : "Running")],
        ["summary", "Morning summary", s.summary, typeof raw.morning === "boolean" ? raw.morning : undefined, onOff],
      ]);
      return d ? { type: "autopilot", summary, patch: d.patch as Partial<AutoSettings>, changes: d.changes } : null;
    }
    case "outbox": {
      const m = env.waiting?.find((x) => x.id === raw.mailId && (x.status === "held" || x.status === "queued"));
      const op = raw.op === "stop" ? "stop" : raw.op === "send" ? "send" : null;
      return m && op && runsAutopilot(env.actor) ? { type: "outbox", summary, mailId: m.id, op, subject: m.subject, to: m.client ? `${m.client} (${m.to})` : m.to } : null;
    }
    case "lead": {
      const name = clean(raw.name, 80);
      return name && can("leads")
        ? {
            type: "lead",
            summary,
            name,
            company: clean(raw.company, 80),
            need: clean(raw.need, 120),
            value: Math.max(0, Math.round(raw.value ?? 0)),
            source: raw.source ?? "Referral",
          }
        : null;
    }
  }
  return null;
}

/** What the person can open once an action is done. */
export type Opened = { label: string; go: () => void };
export type RunResult =
  | { ok: true; note: string; open?: Opened; /** Puts the record back as it was (edits only). */ undo?: () => Promise<boolean> }
  | { ok: false; message: string };

export interface RunEnv {
  /** A real workspace (database) rather than /demo. */
  real: boolean;
  clients: ClientProfile[];
  meetings: Meeting[];
  projects: ProjectFull[];
  leads: Lead[];
  /** The quick dock's to-do storage key for this account, and its list when nothing is saved yet. */
  todoKey: string;
  todoFallback: Todo[];
  /** Which video apps are connected, and whether the calendar copy is on (same rules as the scheduler). */
  meet: boolean;
  toCalendar: (mode: MeetingMode) => boolean;
}

/** Runs a confirmed action with the same code the buttons use. Never throws. */
export async function runAction(a: LeeAction, env: RunEnv): Promise<RunResult> {
  try {
    switch (a.type) {
      case "message": {
        if (!env.real)
          return {
            ok: false,
            message:
              "Sending only works in your real workspace, not in the demo.",
          };
        const id = crypto.randomUUID();
        await syncChatKeys(a.clientId, false).catch(() => null);
        // End-to-end encrypted like every chat message: sealed here, the server only sees ciphertext.
        const sealed = await sealMessage(a.clientId, false, id, {
          t: a.text,
        }).catch(() => null);
        if (!sealed)
          return {
            ok: false,
            message:
              "Couldn't set up encryption for this chat. Open it in Chats and try again.",
          };
        const page = await chatAction(a.clientId, false, {
          op: "send",
          id,
          text: sealed,
          kind: "normal",
        }).catch(() => null);
        if (!page)
          return {
            ok: false,
            message: "Couldn't send it. Check your connection and try again.",
          };
        playSound("message-sent");
        if (page.topic) pingChat(page.topic);
        return {
          ok: true,
          note: `Sent to ${a.client}.`,
          open: {
            label: "Open chat",
            go: () =>
              navigateSheet("chats", { replace: false, chat: a.clientId }),
          },
        };
      }
      case "todo": {
        const id = crypto.randomUUID();
        updateTasks(env.todoKey, env.todoFallback, (tasks) => [
          ...tasks, { id, text: a.text, done: false },
        ]);
        return {
          ok: true, note: "Added to your to-do list.",
          undo: async () => { updateTasks(env.todoKey, env.todoFallback, (tasks) => tasks.filter((t) => t.id !== id)); return true; },
        };
      }
      case "meeting": {
        const plan = currentPlan();
        if (plan && !planOf(plan).limits.meetings)
          return { ok: false, message: limitMessage("meetings", plan) };
        const c = env.clients.find((x) => x.id === a.clientId);
        if (!c)
          return {
            ok: false,
            message: "That client isn't in your list any more.",
          };
        const mode: MeetingMode = env.meet ? "meet" : "call";
        const draft = {
          clientId: c.id,
          date: a.date,
          time: a.time,
          minutes: a.minutes,
          mode,
          title: a.title,
          notes: "",
        };
        const problem = validateDraft(draft, env.meetings, new Date());
        if (problem) return { ok: false, message: problem };
        const m: Meeting = {
          id: uid("m"),
          clientId: c.id,
          clientName: c.name,
          company: c.company,
          title: a.title,
          start: draftStart(draft)!.toISOString(),
          minutes: a.minutes,
          mode,
          notes: "",
          status: "scheduled",
        };
        const r = await makeMeeting(m, c, {
          real: env.real,
          toCalendar: env.toCalendar(mode),
        });
        if (!r.ok) return { ok: false, message: r.message };
        meetingsStore.set((l) => [...l, r.meeting]);
        return {
          ok: true,
          note: r.meeting.invited
            ? `Booked. ${c.name} got a calendar invite.`
            : mode === "call"
              ? "Booked as a phone call. Connect Google Meet in Settings for video links."
              : "Booked.",
        };
      }
      case "document": {
        const doc = pipe.create(
          {
            kind: a.docKind,
            title: a.title,
            client: a.client,
            contact: a.contact,
            clientId: a.clientId,
            lines: a.lines,
          },
          "lee",
        );
        return {
          ok: true,
          note: `${doc.number} is saved as a draft. Nothing was sent.`,
          open: { label: "Open draft", go: () => docOpener.open(doc.id) },
        };
      }
      case "edit":
        return await runEdit(a, env);
      case "cancel_meeting":
      case "reschedule": {
        const m = env.meetings.find((x) => x.id === a.meetingId);
        if (!m || m.status !== "scheduled")
          return { ok: false, message: "That meeting isn't booked any more." };
        let moved: Meeting | null = null;
        if (a.type === "reschedule") {
          const draft = { clientId: m.clientId, date: a.date, time: a.time, minutes: a.minutes, mode: m.mode, title: m.title, notes: m.notes };
          const problem = validateDraft(draft, env.meetings.filter((x) => x.id !== m.id), new Date());
          if (problem) return { ok: false, message: problem };
          const c = env.clients.find((x) => x.id === m.clientId);
          // A new booking first (new invite and link), then the old one goes: never left with none.
          const linked = !!(m.googleEventId || m.zoomId);
          const fresh: Meeting = { ...m, id: uid("m"), start: draftStart(draft)!.toISOString(), minutes: a.minutes, link: undefined, googleEventId: undefined, zoomId: undefined, invited: undefined };
          const r = linked
            ? await makeMeeting(fresh, c ?? {}, { real: env.real, toCalendar: !!m.googleEventId })
            : { ok: true as const, meeting: fresh };
          if (!r.ok) return { ok: false, message: r.message };
          moved = r.meeting;
        }
        let failed: string[] = [];
        if (env.real && (m.googleEventId || m.zoomId)) {
          const r = await cancelMeetingAction({ ...(m.googleEventId && { googleEventId: m.googleEventId }), ...(m.zoomId && { zoomId: m.zoomId }) }).catch(() => null);
          failed = r?.ok ? r.data : ["the meeting apps"];
        }
        meetingsStore.set((l) => [...l.map((x) => (x.id === m.id ? { ...x, status: "cancelled" as const } : x)), ...(moved ? [moved] : [])]);
        const leftover = failed.length ? ` The old one couldn't be removed from ${failed.join(" and ")}: remove it there too.` : "";
        return {
          ok: true,
          note: moved
            ? `Moved to ${meetingWhen(moved.start)}.${moved.invited ? ` ${m.clientName} got a new invite.` : ""}${leftover}`
            : `Cancelled.${m.googleEventId && !failed.length ? ` ${m.clientName} got a cancellation email.` : ""}${leftover}`,
          open: { label: "Open Meetings", go: () => navigateSheet("meetings", { replace: false }) },
        };
      }
      case "lead": {
        const leadId = `l${Date.now()}`;
        pipe.addLead({
          id: leadId,
          name: a.name,
          company: a.company || "—",
          need: a.need || "New enquiry",
          value: a.value,
          source: a.source,
          quality: "warm",
          stage: "new",
          next: "First reply",
          added: "Just now",
        });
        return {
          ok: true,
          note: `${a.name} is in Leads.`,
          undo: async () => { pipe.deleteLead(leadId); return true; },
          open: {
            label: "Open Leads",
            go: () => navigateSheet("leads", { replace: false }),
          },
        };
      }
      case "email": {
        if (!env.real) return { ok: false, message: "Emailing only works in your real workspace, not in the demo." };
        const r = await emailClientAction({ ...(a.clientId ? { clientId: a.clientId } : { leadId: a.leadId }), subject: a.subject, text: a.text });
        if (!r.ok) return r;
        // A new lead you've now written to has been contacted (what "Mark contacted" does).
        const lead = a.leadId ? env.leads.find((l) => l.id === a.leadId && l.stage === "new") : undefined;
        if (lead && r.sent) pipe.saveLead({ ...lead, stage: "contacted" });
        return { ok: true, note: r.sent ? `Sent to ${a.client} (${a.to}).${lead ? " Moved to Contacted." : ""} When they reply, Lee reads it and forwards it to you.` : r.note, open: lettersOpen };
      }
      case "outbox": {
        if (!env.real) return { ok: false, message: "This only works in your real workspace, not in the demo." };
        if (a.op === "stop") {
          return (await stopLeeEmailAction(a.mailId))
            ? { ok: true, note: "Stopped. Lee leaves this one to you.", open: lettersOpen }
            : { ok: false, message: "Too late to stop that one: it already went, or was stopped." };
        }
        const r = await sendLeeEmailAction(a.mailId);
        return r.ok ? { ok: true, note: r.sent ? `Sent to ${a.to}.` : r.note, open: lettersOpen } : r;
      }
      case "autopilot": {
        // Read fresh, so Undo puts back what was really there when it ran.
        const before = autoSettings(businessStore.get().leeAuto);
        const back = Object.fromEntries(Object.keys(a.patch).map((k) => [k, before[k as keyof AutoSettings]])) as Partial<AutoSettings>;
        businessStore.set((b) => ({ ...b, leeAuto: { ...autoSettings(b.leeAuto), ...a.patch } }));
        return {
          ok: true, note: "Autopilot is updated. You can see it in Settings → Lee.", open: lettersOpen,
          undo: async () => { businessStore.set((b) => ({ ...b, leeAuto: { ...autoSettings(b.leeAuto), ...back } })); return true; },
        };
      }
    }
  } catch {
    return { ok: false, message: "Something went wrong. Nothing was changed." };
  }
}

const sheetOf: Record<EditTarget, string> = { client: "clients", project: "projects", lead: "leads" };
/** Settings → Lee, where Autopilot and Lee's emails are listed. */
const lettersOpen: Opened = { label: "See Lee's emails", go: () => { intent.set("settings:lee"); navigateSheet("settings", { replace: false }); } };


/** Saves the fields Lee changed (read fresh, so a card confirmed later still undoes to the real old values). */
async function runEdit(a: Extract<LeeAction, { type: "edit" }>, env: RunEnv): Promise<RunResult> {
  const open: Opened = { label: `Open ${cap(sheetOf[a.target])}`, go: () => navigateSheet(sheetOf[a.target], { replace: false }) };
  const fail = { ok: false as const, message: "Couldn't save it. Nothing was changed." };
  const pick = (rec: object) => Object.fromEntries(Object.keys(a.patch).map((k) => [k, (rec as Fields)[k] ?? ""]));
  if (a.target === "client") {
    const c = env.clients.find((x) => x.id === a.id);
    if (!c) return { ok: false, message: "That client isn't in your list any more." };
    const before = pick(c);
    if (!(await updateClient(a.id, a.patch as Partial<ClientProfile>))) return fail;
    return { ok: true, note: `${a.name} is updated.`, open, undo: () => updateClient(a.id, before as Partial<ClientProfile>) };
  }
  if (a.target === "project") {
    const p = env.projects.find((x) => x.id === a.id);
    if (!p) return { ok: false, message: "That project isn't in your list any more." };
    const before = { ...pick(p), ...("archived" in a.patch ? { archived: !!p.archived } : {}), ...("dueDate" in a.patch ? { dueDate: p.dueDate ?? "" } : {}) };
    if (!(await updateProject(a.id, a.patch as ProjectPatch))) return fail;
    return { ok: true, note: `${a.name} is updated.`, open, undo: () => updateProject(a.id, before as ProjectPatch) };
  }
  const l = env.leads.find((x) => x.id === a.id);
  if (!l) return { ok: false, message: "That lead isn't in your list any more." };
  pipe.saveLead({ ...l, ...a.patch } as Lead);
  return { ok: true, note: `${a.name} is updated.`, open, undo: async () => { pipe.saveLead(l); return true; } };
}

// ── Plans (step 3): two or three actions on one card, confirmed once ─────────────────────────

export const MAX_PLAN = 3;

/**
 * The order a plan runs in: changes that can be undone first (edits, to-dos, leads), then drafts
 * (nothing is sent), then what the client sees (meetings, then messages). So a failure early on
 * can still put everything back, and a message about a meeting goes out only once it is booked.
 */
const rank = (a: LeeAction) =>
  a.type === "edit" || a.type === "todo" || a.type === "lead" || a.type === "autopilot" ? 0
  : a.type === "document" ? 1
  : a.type === "message" || a.type === "email" || a.type === "outbox" ? 3 : 2;
export const planOrder = (steps: LeeAction[]) =>
  steps.map((a, i) => [a, i] as const).sort(([a, i], [b, j]) => rank(a) - rank(b) || i - j).map(([a]) => a);

/** True once the client has been told (a message or meeting can't be taken back). */
export const reachesClient = (a: LeeAction) => rank(a) >= 2;

/** What one step touches, so a plan never does two things to the same record. */
const touches = (a: LeeAction) =>
  a.type === "edit" ? `${a.target}:${a.id}` : a.type === "reschedule" || a.type === "cancel_meeting" ? `meeting:${a.meetingId}` : a.type === "outbox" ? `mail:${a.mailId}` : null;

/**
 * Checks each step like a single card (prepareAction). One step that doesn't check out drops the
 * whole plan, as does a plan that changes the same record twice: never half a plan.
 */
export function preparePlan(raws: RawAction[] | undefined, env: ActionEnv): LeeAction[] | null {
  if (!raws?.length || raws.length > MAX_PLAN) return null;
  const steps: LeeAction[] = [];
  for (const raw of raws) {
    const a = prepareAction(raw, env);
    if (!a) return null;
    steps.push(a);
  }
  const keys = steps.map(touches).filter(Boolean);
  if (new Set(keys).size !== keys.length) return null;
  return planOrder(steps);
}

export type StepState = "waiting" | "busy" | "done" | "failed" | "undone" | "skipped";
export type PlanResult = {
  ok: boolean;
  states: StepState[];
  /** Each step's own note (done) or reason (failed). */
  notes: (string | null)[];
  /** Puts every step back, newest first. Only when every step could be undone. */
  undo?: () => Promise<boolean>;
};

/**
 * Runs the steps in order with the same runner a single card uses. When one fails, the ones
 * already done are put back where they can be (newest first) and the rest don't run. Never throws.
 */
export async function runPlan(
  steps: LeeAction[],
  run: (a: LeeAction) => Promise<RunResult>,
  onState: (states: StepState[]) => void = () => {},
): Promise<PlanResult> {
  const states: StepState[] = steps.map(() => "waiting");
  const notes: (string | null)[] = steps.map(() => null);
  const undos: ((() => Promise<boolean>) | undefined)[] = [];
  const show = () => onState([...states]);
  for (let i = 0; i < steps.length; i++) {
    states[i] = "busy"; show();
    const r = await run(steps[i]!).catch((): RunResult => ({ ok: false, message: "Something went wrong." }));
    if (r.ok) { states[i] = "done"; notes[i] = r.note; undos[i] = r.undo; show(); continue; }
    states[i] = "failed"; notes[i] = r.message;
    for (let j = i + 1; j < steps.length; j++) states[j] = "skipped";
    for (let j = i - 1; j >= 0; j--) {
      const back = undos[j];
      if (back && (await back().catch(() => false))) states[j] = "undone";
    }
    show();
    return { ok: false, states, notes };
  }
  const all = undos.length === steps.length && undos.every(Boolean);
  return {
    ok: true, states, notes,
    ...(all ? { undo: async () => {
      let ok = true;
      for (let j = undos.length - 1; j >= 0; j--) ok = (await undos[j]!().catch(() => false)) && ok;
      return ok;
    } } : {}),
  };
}
