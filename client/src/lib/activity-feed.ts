"use client";

// The live activity feed (see data/live-activity.ts) for the signed-in studio, plus what has
// been seen and dismissed. The inbox (unread chats) is fetched by one shared poll, however
// many bells and Home sections are on screen.
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { realtimeClient } from "./realtime";
import { chatTopicsAction, inboxAction } from "@/app/actions/chat";
import { keepChatKeys } from "@/lib/e2e/chat-keys";
import { latestDocs } from "@/app/actions/records";
import { activeCloud } from "@/lib/records";
import type { PayMethod } from "@/data/money";
import type { PDoc, PPayment, Pipeline } from "@/data/pipeline";
import { happenings, incomingThreads, notifications, type Happening, type UnreadThread } from "@/data/live-activity";
import { clientsStore, reviewsStore, methodsStore } from "@/lib/session";
import type { Lead } from "@/data/leads";
import type { Review } from "@/data/marketing";
import { pipe, pipelineStore, usePipeline } from "@/lib/pipeline-store";
import { isDemo, persisted, usesServerData } from "@/lib/store";
import { demoChats, demoThreads } from "@/lib/demo-live";

/** When the bell was last opened, and notification ids cleared on Home. Per account. */
export const notifState = persisted<{ seen: string; dismissed: string[] }>("quicklee-notifications", { seen: "", dismissed: [] });

let unread: UnreadThread[] = [];
const subs = new Set<() => void>();
let users = 0;
let stop: (() => void) | undefined;

/**
 * What clients did in their portals (opened, signed, asked for changes, said it's paid) is saved
 * on the server; fold it into this tab's documents so the studio sees it without reloading.
 */
function foldDocs(rows: NonNullable<Awaited<ReturnType<typeof latestDocs>>>) {
  const cloud = activeCloud();
  if (!cloud) return;
  // A teammate issuing a receipt also changes the ledger and the next available numbers.
  cloud.absorb("counters", rows, (byId) => {
    const counters = byId.get("single") as Pipeline["counters"] | undefined;
    if (counters) pipelineStore.set((p) => ({ ...p, counters }));
  });
  cloud.absorb("methods", rows, (byId) => methodsStore.set(byId.get("single") as PayMethod[]));
  cloud.absorb("payments", rows, (byId) => {
    const incoming = Array.from(byId.values()) as PPayment[];
    pipelineStore.set((p) => ({
      ...p, payments: [...incoming, ...p.payments.filter((x) => !byId.has(x.id))]
        .sort((a, b) => b.at.localeCompare(a.at)),
    }));
  });
  const before = new Map(pipelineStore.get().docs.map((d) => [d.id, d.stage]));
  const changed = cloud.absorb("docs", rows, (byId) => pipelineStore.set((p) => {
    const known = new Set(p.docs.map((d) => d.id));
    const added = [...byId].filter(([id]) => !known.has(id)).map(([, v]) => v as PDoc);
    return { ...p, docs: [...added, ...p.docs.map((d) => (byId.get(d.id) as PDoc | undefined) ?? d)] };
  }));
  if (!changed) return;
  for (const d of pipelineStore.get().docs) {
    const was = before.get(d.id);
    if (d.kind === "proposal" && d.stage === "signed" && was && was !== "signed") pipe.afterClientSigned(d.id);
  }
}

/** Enquiries from the public page arrive as new leads; reviews from review links. */
function foldNew(rows: NonNullable<Awaited<ReturnType<typeof latestDocs>>>) {
  const cloud = activeCloud();
  if (!cloud) return;
  cloud.absorb("leads", rows, (byId) => pipelineStore.set((p) => {
    const known = new Set(p.leads.map((l) => l.id));
    const added = [...byId].filter(([id]) => !known.has(id)).map(([, v]) => v as Lead);
    return { ...p, leads: [...added, ...p.leads.map((l) => (byId.get(l.id) as Lead | undefined) ?? l)] };
  }));
  cloud.absorb("reviews", rows, (byId) => reviewsStore.set((list) => {
    const known = new Set(list.map((r) => r.id));
    const added = [...byId].filter(([id]) => !known.has(id)).map(([, v]) => v as Review);
    return [...added, ...list.map((r) => (byId.get(r.id) as Review | undefined) ?? r)];
  }));
}

async function pull() {
  if (typeof document !== "undefined" && document.hidden) return;
  // Hand chat keys to client devices and teammates waiting for one (at most once a minute).
  void keepChatKeys();
  const scope = activeCloud();
  const [inbox, docs] = await Promise.all([inboxAction().catch(() => null), latestDocs().catch(() => null)]);
  if (scope !== activeCloud()) return;
  if (docs) { foldNew(docs); foldDocs(docs); }
  if (!inbox) return;
  unread = incomingThreads(inbox);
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
  const rt = realtimeClient("feed");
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

/** Everything that happened, newest first. On /demo it reads the sample paper trail and chats in this browser. */
export function useHappenings(): Happening[] {
  const live = usesServerData();
  const clients = clientsStore.use();
  const trail = usePipeline();
  const inbox = useSyncExternalStore(subscribe, () => unread, () => unread);
  const chats = demoChats.use();
  const demo = isDemo();
  const threads = useMemo(() => (demo ? demoThreads(chats) : inbox), [demo, chats, inbox]);
  useEffect(() => (live ? startPolling() : undefined), [live]);
  return useMemo(() => (live || demo ? happenings(trail, clients, threads) : []), [live, demo, trail, clients, threads]);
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
