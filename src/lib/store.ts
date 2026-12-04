import { useSyncExternalStore } from "react";

/**
 * A tiny app-wide store saved in localStorage (front-end only; stands in for the backend).
 * Server render and the first client render use `seed`, so hydration matches; the saved
 * value takes over right after. Bump the key's version when the shape changes.
 */
export function persisted<T>(key: string, seed: T) {
  let value = seed;
  let loaded = false;
  const subs = new Set<() => void>();
  const load = () => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try { const raw = localStorage.getItem(key); if (raw) value = JSON.parse(raw) as T; } catch { /* keep seed */ }
  };
  const get = () => { load(); return value; };
  const set = (next: T | ((v: T) => T)) => {
    load();
    value = typeof next === "function" ? (next as (v: T) => T)(value) : next;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ }
    subs.forEach((f) => f());
  };
  const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
  const use = () => useSyncExternalStore(subscribe, get, () => seed);
  return { get, set, use, reset: () => set(seed) };
}

/** True once the app has hydrated in the browser (false during the server render). */
export function useHydrated() {
  return useSyncExternalStore(() => () => {}, () => true, () => false);
}

export const uid = (p = "id") => `${p}-${Math.random().toString(36).slice(2, 9)}`;
