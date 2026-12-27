import { useSyncExternalStore } from "react";

/* ---------- one-shot intents (e.g. "New project" in the + menu opens the wizard) ---------- */
let pending: string | null = null;
const subs = new Set<() => void>();
export const intent = {
  set(v: string) { pending = v; subs.forEach((f) => f()); },
  opensForm() { return pending?.startsWith("new-") ?? false; },
  /** Takes an intent that carries an id ("new-handover:<project>") and returns the id. */
  takeId(prefix: string) { if (!pending?.startsWith(`${prefix}:`)) return null; const id = pending.slice(prefix.length + 1); pending = null; return id; },
  take(v: string) { if (pending !== v) return false; pending = null; return true; },
  use() { return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => pending, () => null); },
};
