import type { AiReply } from "./assistant";
import type { RunResult } from "@/lib/lee-actions";

export type ActionProgress = {
  action: NonNullable<AiReply["action"]>;
  status: "ready" | "busy" | "done" | "cancelled";
  result: RunResult | null;
};

export type LeeMessage =
  | { id: string; from: "me"; text: string }
  | { id: string; from: "ai"; pending: boolean; ms: number; reply?: AiReply; progress?: ActionProgress; actionNote?: string };

export type LeeThread = { id: string; title: string; messages: LeeMessage[] };
export type LeeHistory = { activeId: string | null; threads: LeeThread[] };
export const emptyLeeHistory: LeeHistory = { activeId: null, threads: [] };

export function readLeeHistory(key: string): LeeHistory {
  if (!key) return emptyLeeHistory;
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null") as LeeHistory | null;
    if (saved && Array.isArray(saved.threads)) return saved;
  } catch { /* Can still chat with browser storage disabled. */ }
  return emptyLeeHistory;
}

export function saveLeeHistory(key: string, history: LeeHistory) {
  if (!key) return;
  try {
    const threads = history.threads.map((thread) => ({
      ...thread,
      messages: thread.messages.flatMap((message): LeeMessage[] => {
        if (message.from === "me") return [message];
        if (!message.reply) return [];
        const { action, ...reply } = message.reply;
        const { progress, ...saved } = message;
        const result = progress?.result;
        const actionNote = result?.ok ? result.note
          : progress?.status === "cancelled" ? "Action cancelled."
            : action?.summary;
        return [{ ...saved, reply, actionNote: actionNote ?? saved.actionNote }];
      }),
    }));
    // Saved replies are a transcript. Action buttons and callbacks only live in the current session.
    localStorage.setItem(key, JSON.stringify({ activeId: history.activeId, threads }));
  } catch { /* The current session still has its history. */ }
}
