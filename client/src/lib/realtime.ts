import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// The browser's Supabase clients for Realtime broadcasts ("something changed, fetch again").
// Sign-in lives in httpOnly cookies on the server, so these never hold a session.
//
// Each role gets exactly one client per page, kept for the page's lifetime, with its own storage
// key. Supabase counts auth clients per storage key and warns ("Multiple GoTrueClient instances
// detected") when a second one appears on the same key. Two roles, two connections on purpose:
// the activity feed drops all its channels when it stops, and must never close an open chat's.

export type RealtimeRole = "chat" | "feed";

const clients = new Map<RealtimeRole, SupabaseClient | null>();

export function realtimeClient(role: RealtimeRole): SupabaseClient | null {
  if (clients.has(role)) return clients.get(role)!;
  const url = process.env["NEXT_PUBLIC_SUPABASE_URL"],
    key = process.env["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"];
  const client =
    url && key && typeof window !== "undefined"
      ? createClient(url, key, {
          auth: {
            storageKey: `quicklee-realtime-${role}`,
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
          },
        })
      : null;
  clients.set(role, client);
  return client;
}
