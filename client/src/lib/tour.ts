import { useSyncExternalStore } from "react";
import { persisted } from "./store";
import type { TourMark, TourPage } from "@/data/tours";

/**
 * Which tours each person has seen, by user (the store is already per account; agency
 * teammates share an account, so the user id keeps one person's tours from another's).
 * Swap for a column on the user's profile once the backend lands.
 */
export const tourStore = persisted<Record<string, Record<string, TourMark>>>("verdant-tours:v1", {});

export const tourMarks = (all: Record<string, Record<string, TourMark>>, user: string) => all[user] ?? {};
export const markTour = (user: string, key: string, how: TourMark["how"], at = new Date().toISOString()) =>
  tourStore.set((all) => ({ ...all, [user]: { ...tourMarks(all, user), [key]: { how, at } } }));

/* What's on screen now (not saved): the page that hosts tours, and the live tour, if any. */
export type LiveTour = { key: string; phase: "ask" | "run"; step: number };
type State = { page: TourPage | null; live: LiveTour | null };
let state: State = { page: null, live: null };
const subs = new Set<() => void>();
const put = (next: Partial<State>) => { state = { ...state, ...next }; subs.forEach((f) => f()); };

export const tourUi = {
  get: () => state,
  setPage: (page: TourPage | null) => { if (state.page !== page) put({ page }); },
  ask: (key: string) => put({ live: { key, phase: "ask", step: 0 } }),
  /** Straight to the first step (after "Show me", or replayed from the profile menu). */
  start: (key: string) => put({ live: { key, phase: "run", step: 0 } }),
  go: (step: number) => { if (state.live) put({ live: { ...state.live, step } }); },
  close: () => put({ live: null }),
  use: () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => state),
};
