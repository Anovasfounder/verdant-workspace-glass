"use client";

// The live activity feed (see data/live-activity.ts) for the signed-in studio, plus what has
// been seen and dismissed. The inbox (unread chats) is fetched by one shared poll, however
// many bells and Home sections are on screen.
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { inboxAction } from "@/app/actions/chat";
import { happenings, notifications, type Happening, type UnreadThread } from "@/data/live-activity";
import { clientsStore } from "@/lib/session";
import { usePipeline } from "@/lib/pipeline-store";
import { persisted, usesServerData } from "@/lib/store";

/** When the bell was last opened, and notification ids cleared on Home. Per account. */
export const notifState = persisted<{ seen: string; dismissed: string[] }>("quicklee-notifications", { seen: "", dismissed: [] });

let unread: UnreadThread[] = [];
const subs = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
let users = 0;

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
function startPolling() {
  if (users++ === 0) {
    void pull();
    timer = setInterval(() => void pull(), 30_000);
    document.addEventListener("visibilitychange", pull);
  }
  return () => {
    if (--users === 0) { clearInterval(timer); document.removeEventListener("visibilitychange", pull); }
  };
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
