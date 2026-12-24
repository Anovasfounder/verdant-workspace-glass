import type { AiReply } from "./assistant";
import type { LeeAction, RunResult, StepState } from "@/lib/lee-actions";
import type { LaterDraft } from "@/lib/lee-later";

export type ActionProgress = {
  action: NonNullable<AiReply["action"]>;
  status: "ready" | "busy" | "done" | "cancelled" | "undone";
  result: RunResult | null;
};
/** A "later" card: the job (editable until saved) and whether it was saved. */
export type LaterProgress = { draft: LaterDraft; status: "ready" | "busy" | "saved" | "cancelled"; error?: string };
/** A plan's card: the steps (editable until confirmed) and how each one went. */
export type PlanProgress = {
  steps: LeeAction[];
  status: "ready" | "busy" | "done" | "failed" | "cancelled" | "undone";
  states: StepState[];
  notes: (string | null)[];
};

export type LeeMessage =
  | { id: string; from: "me"; text: string }
  | { id: string; from: "ai"; pending: boolean; ms: number; at?: string; reply?: AiReply; progress?: ActionProgress; plan?: PlanProgress; later?: LaterProgress; actionNote?: string; /** The person's 👍/👎 on this answer. */ rated?: "up" | "down" };

export type LeeThread = { id: string; title: string; messages: LeeMessage[] };
export type LeeHistory = { activeId: string | null; threads: LeeThread[] };
export const emptyLeeHistory: LeeHistory = { activeId: null, threads: [] };

export function searchLeeThreads(threads: LeeThread[], query: string) {
  const term = query.trim().toLowerCase();
  if (!term) return threads;
  const matches = (text?: string) => text?.toLowerCase().includes(term);
  return threads.filter((thread) => matches(thread.title) || thread.messages.some((message) => {
    if (message.from === "me") return matches(message.text);
    const r = message.reply;
    return matches(r?.text) || r?.steps?.some(matches) || matches(r?.card?.title) ||
      matches(r?.card?.body) || matches(message.actionNote);
  }));
}

export function readLeeHistory(key: string): LeeHistory {
  if (!key) return emptyLeeHistory;
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null") as LeeHistory | null;
    if (saved && Array.isArray(saved.threads)) return saved;
  } catch { /* Can still chat with browser storage disabled. */ }
  return emptyLeeHistory;
}

/** One line for the saved transcript: how a plan's card ended. */
export function planNote(p: PlanProgress): string {
  const done = p.states.filter((x) => x === "done").length;
  return p.status === "done" ? `Did all ${p.steps.length} steps.`
    : p.status === "undone" ? `Did ${p.steps.length} steps, then undid them.`
    : p.status === "cancelled" ? "Steps cancelled. Nothing was changed."
    : p.status === "failed" ? (done ? `Stopped partway: ${done} of ${p.steps.length} steps done.` : "Stopped. Nothing was left changed.")
    : `${p.steps.length} steps prepared.`;
}

export function saveLeeHistory(key: string, history: LeeHistory, previous: LeeHistory) {
  if (!key) return;
  try {
    const saved = readLeeHistory(key);
    const previousThreads = new Map(previous.threads.map((thread) => [thread.id, thread]));
    const changed = history.threads.filter((thread) => thread !== previousThreads.get(thread.id));
    const threads = changed.map((thread): LeeThread => {
      // Retain turns added in another tab while this tab was open.
      const stored = saved.threads.find((entry) => entry.id === thread.id);
      const turns = new Map(stored?.messages.map((message) => [message.id, message]));
      for (const message of thread.messages) {
        if (message.from === "me") turns.set(message.id, message);
        else if (message.reply) {
          const { action, plan: steps, later: laterDraft, job: _job, ...reply } = message.reply;
          const { progress, plan, later, actionNote: priorNote, ...answer } = message;
          const result = progress?.result;
          const note = later ? (later.status === "saved" ? "Saved for later." : later.status === "cancelled" ? "Not saved." : "Prepared for later.")
            : laterDraft ? "Prepared for later."
            : plan ? planNote(plan)
            : result?.ok ? result.note
            : progress?.status === "cancelled" ? "Action cancelled."
              : action?.summary ?? (steps ? `${steps.length} steps prepared.` : priorNote);
          turns.set(message.id, { ...answer, reply, ...(note ? { actionNote: note } : {}) });
        }
      }
      return {
        ...thread,
        messages: [...turns.values()].flatMap((message): LeeMessage[] => {
          if (message.from === "ai") return [];
          const answer = turns.get(message.id.slice(0, -2));
          return answer ? [message, answer] : [message];
        }),
      };
    });
    const updated = new Set(threads.map((thread) => thread.id));
    // Saved replies are a transcript. Action buttons and callbacks only live in the current session.
    localStorage.setItem(key, JSON.stringify({ activeId: history.activeId, threads: [...threads, ...saved.threads.filter((thread) => !updated.has(thread.id))] }));
  } catch { /* The current session still has its history. */ }
}
