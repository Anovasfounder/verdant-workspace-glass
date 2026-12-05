import { useSyncExternalStore } from "react";

let accountScope = "";
const scopeSubscribers = new Set<() => void>();

export function setAccountScope(accountId: string) {
  if (accountId === accountScope) return;
  accountScope = accountId;
  scopeSubscribers.forEach((fn) => fn());
}

/**
 * A tiny app-wide store saved in localStorage (front-end only; stands in for the backend).
 * Server render and the first client render use `seed`, so hydration matches; the saved
 * value takes over right after. Bump the key's version when the shape changes.
 */
export function persisted<T>(key: string, seed: T) {
  let value = seed;
  let loadedKey: string | undefined;
  const subs = new Set<() => void>();
  const storageKey = () => accountScope ? `${key}:account:${accountScope}` : key;
  const load = () => {
    const currentKey = storageKey();
    if (loadedKey === currentKey || typeof window === "undefined") return;
    loadedKey = currentKey;
    value = seed;
    try { const raw = localStorage.getItem(currentKey); if (raw) value = JSON.parse(raw) as T; } catch { /* keep seed */ }
  };
  const get = () => { load(); return value; };
  const set = (next: T | ((v: T) => T)) => {
    load();
    value = typeof next === "function" ? (next as (v: T) => T)(value) : next;
    try { localStorage.setItem(storageKey(), JSON.stringify(value)); } catch { /* private mode */ }
    subs.forEach((f) => f());
  };
  const subscribe = (f: () => void) => {
    subs.add(f);
    scopeSubscribers.add(f);
    return () => { subs.delete(f); scopeSubscribers.delete(f); };
  };
  const use = () => useSyncExternalStore(subscribe, get, () => seed);
  return { get, set, use, reset: () => set(seed) };
}

/** True once the app has hydrated in the browser (false during the server render). */
export function useHydrated() {
  return useSyncExternalStore(() => () => {}, () => true, () => false);
}

export const uid = (p = "id") => `${p}-${Math.random().toString(36).slice(2, 9)}`;
