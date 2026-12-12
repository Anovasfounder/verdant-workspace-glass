import { useEffect, useMemo, useSyncExternalStore } from "react";
import { connectionStateAction, type ConnectionState } from "@/app/actions/meetings";
import type { Connection, IntegrationId } from "@/data/settings";
import { connectionsStore } from "./session";
import { usesServerData } from "./store";

// Google (Calendar + Meet) and Zoom are real OAuth connections, kept per user on the server
// (src/server/oauth.ts). Every other app in Settings → Connections is still a local stand-in.
// On /demo and without a database, all of them stay stand-ins.

export type Provider = "google" | "zoom";
export const providerOf: Partial<Record<IntegrationId, Provider>> = { "google-calendar": "google", "google-meet": "google", zoom: "zoom" };

let state: ConnectionState | null = null;
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** Reads the user's real connections again (after connecting, disconnecting, or on open). */
export function refreshConnections() {
  loading = connectionStateAction().then((s) => { state = s; emit(); }).catch(() => {}).finally(() => { loading = null; });
  return loading;
}

/** The server's view: null while loading, on /demo, or without a database. */
export function useOAuthState() {
  const s = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state, () => null);
  useEffect(() => { if (!state && !loading && usesServerData()) void refreshConnections(); }, []);
  return usesServerData() ? s : null;
}

/** True when Google / Zoom connect for real here (signed in, database on). */
export const useRealOAuth = () => useOAuthState() !== null;

/** Connections as the screens show them: the real ones for Google and Zoom, local ones for the rest. */
export function useConnections(): Partial<Record<IntegrationId, Connection>> {
  const local = connectionsStore.use();
  const real = useOAuthState();
  return useMemo(() => {
    if (!real) return local;
    const merged = { ...local };
    for (const [id, p] of Object.entries(providerOf) as [IntegrationId, Provider][]) {
      const c = real.connected[p];
      if (c) merged[id] = { at: c.at.slice(0, 10), account: c.account };
      else delete merged[id];
    }
    return merged;
  }, [local, real]);
}

/** Starts a real sign-in with Google or Zoom (leaves the page; comes back to Settings). */
export const startConnect = (p: Provider) => { window.location.assign(`/api/connect/${p}`); };
