// The Marketing workspace's records: a real account saves them with the workspace; /demo
// edits a sample copy that lives only until the tab is reloaded.
import { useSyncExternalStore } from "react";
import type { Workboard } from "@/data/marketing";
import { useWorkspaceData } from "@/data/workspace";
import { marketingStore } from "@/lib/session";

/** The demo studio's "today", the same day the other sample screens use. */
const DEMO_NOW = new Date(2026, 10, 30);

let sample: Workboard | null = null;
const subs = new Set<() => void>();
const watch = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export function useIsDemo() {
  return !!useWorkspaceData().marketing.page.url;
}

export function useBoard() {
  const demo = useIsDemo();
  const seed = useWorkspaceData().marketing.board;
  const own = marketingStore.use();
  const edited = useSyncExternalStore(watch, () => sample, () => null);
  const board: Workboard = demo ? (edited ?? seed) : own;
  const update = (patch: (b: Workboard) => Partial<Workboard>) => {
    if (demo) { sample = { ...(sample ?? seed), ...patch(sample ?? seed) }; subs.forEach((f) => f()); }
    else marketingStore.set((m) => ({ ...m, ...patch(m) }));
  };
  return { board, update, demo, now: demo ? DEMO_NOW : new Date() };
}

export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
/** A list with `item` replacing the one with its id, or added at the end. */
export const upsert = <T extends { id: string }>(list: T[], item: T) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]);
/** Puts a deleted item back at its old place (Undo). */
export const putBack = <T extends { id: string }>(list: T[], item: T, at: number) => (list.some((x) => x.id === item.id) ? list : at < 0 ? [...list, item] : [...list.slice(0, at), item, ...list.slice(at)]);
