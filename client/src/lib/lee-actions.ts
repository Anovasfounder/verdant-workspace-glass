"use client";

// What Lee can do for you (Phase 2). The model only PROPOSES an action; this file checks it against
// real data (the client must exist, the person must have that section) and, after they confirm
// on the card, runs the same code the buttons use. Nothing here runs without a Confirm.
//   message  → sealed in this browser and sent into the client's chat (end-to-end encrypted)
//   todo     → added to the quick dock's to-do list
//   meeting  → booked like the Meetings scheduler (calendar invite / Meet / Zoom when connected)
//   document → a draft in Documents, written by Lee, opened for you to finish and send
//   lead     → added to Leads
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
import { canSee } from "@/lib/access";
import { makeMeeting } from "@/lib/book-meeting";
import { limitMessage, planOf } from "@/data/billing";
import { currentPlan } from "@/lib/plan-badge";
import { sealMessage, syncChatKeys } from "@/lib/e2e/chat-keys";
import { pingChat } from "@/lib/live-chat";
import { MAX_MESSAGE } from "@/lib/messages";
import { navigateSheet } from "@/lib/navigate-sheet";
import { docOpener, pipe } from "@/lib/pipeline-store";
import { meetingsStore } from "@/lib/session";
import { uid } from "@/lib/store";

/** What the model sends (flat, every field optional; see `action` in src/server/lee.ts). */
export interface RawAction {
  type: "message" | "todo" | "meeting" | "document" | "lead";
  summary: string;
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
);

export interface ActionEnv {
  clients: ClientProfile[];
  /** The signed-in teammate (null for a solo freelancer, who can do everything). */
  actor: Pick<Member, "role" | "sections" | "projects"> | null;
}

const clean = (s: string | undefined, max = 200) =>
  (s ?? "").trim().slice(0, max);

/** Turns the model's proposal into an action the panel can show, or null when it doesn't check out. */
export function prepareAction(
  raw: RawAction | undefined,
  env: ActionEnv,
): LeeAction | null {
  if (!raw) return null;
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
  { ok: true; note: string; open?: Opened } | { ok: false; message: string };

export interface RunEnv {
  /** A real workspace (database) rather than /demo. */
  real: boolean;
  clients: ClientProfile[];
  meetings: Meeting[];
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
        updateTasks(env.todoKey, env.todoFallback, (tasks) => [
          ...tasks, { id: crypto.randomUUID(), text: a.text, done: false },
        ]);
        return { ok: true, note: "Added to your to-do list." };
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
      case "lead": {
        pipe.addLead({
          id: `l${Date.now()}`,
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
          open: {
            label: "Open Leads",
            go: () => navigateSheet("leads", { replace: false }),
          },
        };
      }
    }
  } catch {
    return { ok: false, message: "Something went wrong. Nothing was changed." };
  }
}
