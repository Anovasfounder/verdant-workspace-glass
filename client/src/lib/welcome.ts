import { useSyncExternalStore } from "react";
import { persisted } from "./store";
import { clampPage, emptyWelcome, type WelcomeState } from "@/data/welcome";

/** Per client (by client id): how far they got through the welcome kit and which moments they've unwrapped. */
export const welcomeStore = persisted<Record<string, WelcomeState>>("verdant-welcome:v1", {});

export const welcomeOf = (all: Record<string, WelcomeState>, id: string): WelcomeState => all[id] ?? emptyWelcome;
const patch = (id: string, f: (w: WelcomeState) => WelcomeState) => welcomeStore.set((all) => ({ ...all, [id]: f(welcomeOf(all, id)) }));

export const welcome = {
  setPage: (id: string, page: number) => patch(id, (w) => ({ ...w, page: clampPage(page) })),
  /** Finished or skipped: the kit won't open by itself again. Keeps the first time it was opened. */
  finish: (id: string, at = new Date().toISOString()) => patch(id, (w) => ({ ...w, opened: true, openedAt: w.openedAt ?? at, page: 0 })),
  unwrap: (id: string, phaseId: string) => patch(id, (w) => (w.moments.includes(phaseId) ? w : { ...w, moments: [...w.moments, phaseId] })),
};

export const useWelcome = (id: string) => welcomeOf(welcomeStore.use(), id);

/* Whether the kit layer is showing (not saved: opened by the first visit, the hero pill or the profile menu). */
let showing = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
export const kitUi = {
  open: () => { showing = true; emit(); },
  close: () => { showing = false; emit(); },
  use: () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => showing, () => false),
};
