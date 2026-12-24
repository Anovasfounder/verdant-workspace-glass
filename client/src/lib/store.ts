import { useSyncExternalStore } from "react";

let onChange: ((key:string,old:unknown,next:unknown)=>void) | undefined;
let generation=0;
export const currentGeneration=()=>generation;
let accountScope = "";
const scopeSubscribers = new Set<() => void>();
/** Starting values that replace a store's own seed in one account scope (the /demo routes use these). */
const scopeSeeds = new Map<string, Record<string, unknown>>();
/** Scopes whose seeded stores come from the database: kept in memory, never in localStorage. */
const serverScopes = new Set<string>();
/** Account scopes that read and write another scope's shared stores (the demo client sees the demo studio's paperwork). */
const scopeAliases = new Map<string, string>();
export function shareScope(from: string, to: string) { scopeAliases.set(from, to); }

/**
 * Switches the stores to an account. `seeds` replace the stores' starting values; with
 * `fromServer`, the seeded stores hold the database's data instead of browser storage.
 */
export function setAccountScope(accountId: string, seeds?: Record<string, unknown>, fromServer = false, write?: typeof onChange) {
  onChange=write;
  generation++;
  if (seeds) scopeSeeds.set(accountId, seeds);
  if (fromServer) serverScopes.add(accountId); else serverScopes.delete(accountId);
  if (accountId === accountScope && !fromServer) return;
  accountScope = accountId;
  scopeSubscribers.forEach((fn) => fn());
}

/**
 * A tiny app-wide store saved in localStorage (front-end only; stands in for the backend).
 * Server render and the first client render use `seed`, so hydration matches; the saved
 * value takes over right after. Bump the key's version when the shape changes.
 * An account scope can bring its own seed (see setAccountScope), keyed by `key`.
 */
/** True while the current account's projects, clients and team live in the database. */
export const usesServerData = () => serverScopes.has(accountScope);
/** True on /demo and /demo/client, where lib/demo-live.ts stands in for the server. */
export const isDemo = () => accountScope === "demo" || accountScope === "demo-client";
const inServerScope = (key: string) => serverScopes.has(accountScope) && !!scopeSeeds.get(accountScope) && key in scopeSeeds.get(accountScope)!;

export function persisted<T>(key: string, seed: T, opts: { shared?: boolean } = {}) {
  let value = seed;
  let loadedGeneration=-1;
  let loadedKey: string | undefined;
  const subs = new Set<() => void>();
  const scope = () => (opts.shared ? scopeAliases.get(accountScope) ?? accountScope : accountScope);
  const storageKey = () => scope() ? `${key}:account:${scope()}` : key;
  // Shared stores follow other tabs: a client signing in one tab shows up in the studio's tab at once.
  let listening = false;
  const listen = () => {
    if (listening || !opts.shared || typeof window === "undefined") return;
    listening = true;
    window.addEventListener("storage", (e) => { if (e.key === storageKey()) { loadedKey = undefined; load(); subs.forEach((f) => f()); } });
  };
  const load = () => {
    const currentKey = storageKey();
    if ((loadedGeneration===generation && loadedKey === currentKey) || typeof window === "undefined") return;
    loadedGeneration=generation;
    loadedKey = currentKey;
    value = (scopeSeeds.get(accountScope)?.[key] as T | undefined) ?? seed;
    if (inServerScope(key)) return;
    try { const raw = localStorage.getItem(currentKey); if (raw) value = JSON.parse(raw) as T; } catch { /* keep seed */ }
  };
  const get = () => { load(); return value; };
  const set = (next: T | ((v: T) => T)) => {
    load();
    const old=value;
    value = typeof next === "function" ? (next as (v: T) => T)(value) : next;
    if(inServerScope(key)) onChange?.(key,old,value);
    if (!inServerScope(key)) try { localStorage.setItem(storageKey(), JSON.stringify(value)); } catch { /* private mode */ }
    subs.forEach((f) => f());
  };
  const subscribe = (f: () => void) => {
    listen();
    subs.add(f);
    scopeSubscribers.add(f);
    return () => { subs.delete(f); scopeSubscribers.delete(f); };
  };
  const use = () => useSyncExternalStore(subscribe, get, () => seed);
  return { get, set, use, reset: () => set((scopeSeeds.get(accountScope)?.[key] as T | undefined) ?? seed) };
}

/** True once the app has hydrated in the browser (false during the server render). */
export function useHydrated() {
  return useSyncExternalStore(() => () => {}, () => true, () => false);
}

export const uid = (p = "id") => `${p}-${Math.random().toString(36).slice(2, 9)}`;
