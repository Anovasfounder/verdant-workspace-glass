"use client";

// "Done by Lee": every action Lee prepared that someone confirmed, newest first, kept in this
// browser per account (like Lee's chat history). Who confirmed it and when, and whether it was
// undone. Never the message text or other details, only Lee's one-line summary.
import { useSyncExternalStore } from "react";

export type LeeDone = { id: string; at: string; summary: string; kind: string; by: string; undone?: boolean };

const MAX = 100;
const listeners = new Set<() => void>();
const cache = new Map<string, LeeDone[]>();
const EMPTY: LeeDone[] = [];

function read(key: string): LeeDone[] {
  const hit = cache.get(key);
  if (hit) return hit;
  let list: LeeDone[] = EMPTY;
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? "[]") as unknown;
    if (Array.isArray(raw)) list = raw.filter((x): x is LeeDone => !!x && typeof x === "object" && typeof (x as LeeDone).summary === "string").slice(0, MAX);
  } catch { /* storage off or broken: start empty */ }
  cache.set(key, list);
  return list;
}

function write(key: string, list: LeeDone[]) {
  cache.set(key, list);
  try { localStorage.setItem(key, JSON.stringify(list)); } catch { /* full or off: keep it for this visit */ }
  listeners.forEach((f) => f());
}

export const activityKey = (account: string) => `quicklee-lee-done:${account}`;

/** Adds one confirmed action and returns its id (for marking it undone). */
export function logLeeDone(key: string, entry: Omit<LeeDone, "id" | "at">): string {
  const id = crypto.randomUUID();
  write(key, [{ id, at: new Date().toISOString(), ...entry }, ...read(key)].slice(0, MAX));
  return id;
}

export function markLeeUndone(key: string, id: string) {
  write(key, read(key).map((x) => (x.id === id ? { ...x, undone: true } : x)));
}

export function useLeeDone(key: string): LeeDone[] {
  return useSyncExternalStore(
    (f) => { listeners.add(f); return () => listeners.delete(f); },
    () => read(key),
    () => EMPTY,
  );
}
