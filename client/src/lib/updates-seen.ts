"use client";
import { useSyncExternalStore } from "react";
import { latestUpdate } from "@/data/updates";

/** Which update this browser has already seen ("What's new"), so Home and the menu can show a dot. */
const KEY = "ql_seen_update";
const subs = new Set<() => void>();
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

export function markUpdatesSeen() {
  try { localStorage.setItem(KEY, latestUpdate.id); } catch { /* private mode */ }
  subs.forEach((f) => f());
}

/** true while the newest update hasn't been opened in this browser. Always false on the server. */
export function useUnseenUpdate(): boolean {
  return useSyncExternalStore(
    (f) => { subs.add(f); window.addEventListener("storage", f); return () => { subs.delete(f); window.removeEventListener("storage", f); }; },
    () => read() !== latestUpdate.id,
    () => false,
  );
}
