// Client portal → Projects sheet: the project's phases, tasks and deliveries.

export type PhaseStatus = "done" | "current" | "next";
export interface Task { id: string; name: string; done: boolean; progress?: number | undefined }
/** `headline` is the short bold line on the timeline card; `owner` is who the phase is waiting on right now. */
export interface Phase { id: string; name: string; headline: string; status: PhaseStatus; when: string; summary: string; owner?: "arjun" | "you"; tasks: Task[]; stageLabel?: string; progress?: number; current?: boolean }
/** `file`: a real file the studio shared (live portal); demo deliveries have none. "shared" is for download only. */
export interface Deliverable {
  id: string; name: string; phase: string; date: string; status: "review" | "approved" | "changes" | "shared"; tone: [string, string];
  file?: { mime: string; size: number; note: string | null };
}

/** Share of tasks done in a phase (0–100); half-done tasks count by their progress. */
export function taskProgress(tasks: Task[]) {
  if (!tasks.length) return 0;
  const sum = tasks.reduce((a, t) => a + (t.done ? 100 : t.progress ?? 0), 0);
  return Math.round(sum / tasks.length);
}

export const phaseProgress = (p: Phase) => p.progress ?? taskProgress(p.tasks);
export const phaseLabel = (p: Phase) => p.stageLabel ?? (p.status === "done" ? "Done" : p.status === "current" ? "In progress" : "Up next");
