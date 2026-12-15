import { useSyncExternalStore } from "react";

/* ---------- one-shot intents (e.g. "New project" in the + menu opens the wizard) ---------- */
let pending: string | null = null;
const subs = new Set<() => void>();
export const intent = {
  set(v: string) { pending = v; subs.forEach((f) => f()); },
  opensForm() { return pending?.startsWith("new-") ?? false; },
  take(v: string) { if (pending !== v) return false; pending = null; return true; },
  use() { return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => pending, () => null); },
};
