"use client";

// The live activity feed (see data/live-activity.ts) for the signed-in studio, plus what has
// been seen and dismissed. The inbox (unread chats) is fetched by one shared poll, however
// many bells and Home sections are on screen.
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { createClient } from "@supabase/supabase-js";
import { chatTopicsAction, inboxAction } from "@/app/actions/chat";
import { happenings, notifications, type Happening, type UnreadThread } from "@/data/live-activity";
import { clientsStore } from "@/lib/session";
import { usePipeline } from "@/lib/pipeline-store";
import { persisted, usesServerData } from "@/lib/store";

/** When the bell was last opened, and notification ids cleared on Home. Per account. */
export const notifState = persisted<{ seen: string; dismissed: string[] }>("quicklee-notifications", { seen: "", dismissed: [] });

let unread: UnreadThread[] = [];
const subs = new Set<() => void>();
let users = 0;
let stop: (() => void) | undefined;

async function pull() {
  if (typeof document !== "undefined" && document.hidden) return;
  const inbox = await inboxAction().catch(() => null);
  if (!inbox) return;
  unread = Object.entries(inbox).map(([clientId, row]) => ({ clientId, unread: row.unread, at: row.last?.sent ?? new Date(0).toISOString() }));
  subs.forEach((f) => f());
}
function subscribe(f: () => void) {
  subs.add(f);
  return () => { subs.delete(f); };
}

/**
 * Real time: listens on every client's conversation channel (its own realtime connection, so
 * it never clashes with an open chat's). A client's message pings its channel and the inbox is
 * read within ~150ms. A slower poll covers a dropped connection or a missed ping.
 */
function start() {
  let closed = false;
  let soon: ReturnType<typeof setTimeout> | undefined;
  const pullSoon = () => { clearTimeout(soon); soon = setTimeout(() => void pull(), 150); };
  let connected = false;
  const url = process.env["NEXT_PUBLIC_SUPABASE_URL"], key = process.env["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"];
  const rt = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }) : null;
  void (async () => {
    const topics = rt ? await chatTopicsAction().catch(() => []) : [];
    if (closed || !rt) return;
    for (const t of topics) rt.channel("chat-" + t).on("broadcast", { event: "refresh" }, pullSoon).subscribe((status) => { if (status === "SUBSCRIBED") connected = true; });
  })();
  void pull();
  let ticks = 0;
  const timer = setInterval(() => { ticks++; if (!connected || ticks % 4 === 0) void pull(); }, 5_000);
  const onVisible = () => { if (!document.hidden) void pull(); };
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("focus", onVisible);
  return () => {
    closed = true;
    clearInterval(timer);
    clearTimeout(soon);
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("focus", onVisible);
    void rt?.removeAllChannels();
  };
}
function startPolling() {
  if (users++ === 0) stop = start();
  return () => { if (--users === 0) { stop?.(); stop = undefined; } };
}

/** Everything that happened, newest first. Live accounts only; /demo keeps its samples. */
export function useHappenings(): Happening[] {
  const live = usesServerData();
  const clients = clientsStore.use();
  const trail = usePipeline();
  const threads = useSyncExternalStore(subscribe, () => unread, () => unread);
  useEffect(() => (live ? startPolling() : undefined), [live]);
  return useMemo(() => (live ? happenings(trail, clients, threads) : []), [live, trail, clients, threads]);
}

/** Notifications for the bell and Home, with unread worked out from the last time the bell was opened. */
export function useNotifications() {
  const all = useHappenings();
  const state = notifState.use();
  const list = useMemo(() => notifications(all, state.dismissed), [all, state.dismissed]);
  const seen = state.seen ? Date.parse(state.seen) : 0;
  return {
    list,
    isUnread: (h: Happening) => Date.parse(h.at) > seen,
    markSeen: () => notifState.set((s) => ({ ...s, seen: new Date().toISOString() })),
    dismiss: (id: string) => notifState.set((s) => ({ ...s, dismissed: [...s.dismissed, id].slice(-200) })),
  };
}
