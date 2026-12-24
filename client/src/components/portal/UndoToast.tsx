"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Undo2, X } from "lucide-react";
import { playSound } from "@/lib/chime";
import { ask } from "./ConfirmDialog";
import { haptic } from "./Sheet";

/**
 * How every delete of a saved thing works: the glossy confirm (`ask`), then a small
 * "Deleted · Undo" toast in the bottom corner.
 *
 *   void removeWithUndo({ title: "Delete Spring sale?", done: "Ad deleted",
 *     remove: () => drop(id), undo: () => putBack(ad) });
 *
 * `remove` takes the thing off the screen at once. `undo` puts it back. `commit`, when given,
 * is the part that can't be taken back (a server delete): it runs only once the toast is gone,
 * so Undo never has to re-create anything. Without `undo` the toast just says what happened.
 */
export type Removal = {
  /** The question in the confirm popup. Leave out (with `ask: false`) for small quick removals. */
  title?: string;
  body?: ReactNode;
  confirm?: string;
  /** Skip the confirm popup; still shows the Undo toast. */
  ask?: boolean;
  /** What the toast says, e.g. "Project deleted". */
  done: string;
  remove: () => void;
  undo?: () => void;
  commit?: () => unknown;
};

const SHOW_MS = 6000;

type Pending = { id: number; text: string; undo: (() => void) | undefined; commit: (() => unknown) | undefined };
let current: Pending | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let seq = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** Ends the toast. `undone` puts the thing back; otherwise its commit (if any) runs now. */
function finish(undone: boolean) {
  const p = current;
  if (!p) return;
  clearTimeout(timer);
  current = null;
  emit();
  if (undone) { p.undo?.(); haptic(8); }
  else void Promise.resolve().then(p.commit);
}

export function showUndo(text: string, undo?: () => void, commit?: () => unknown) {
  finish(false); // one toast at a time: the one it replaces is kept deleted
  current = { id: ++seq, text, undo, commit };
  timer = setTimeout(() => finish(false), SHOW_MS);
  emit();
}

export async function removeWithUndo(r: Removal): Promise<boolean> {
  if (r.ask !== false && !(await ask({ title: r.title ?? "Delete this?", body: r.body, confirm: r.confirm ?? "Delete", danger: true }))) return false;
  r.remove();
  playSound("delete");
  haptic(14);
  showUndo(r.done, r.undo, r.commit);
  return true;
}

// Leaving the page keeps what was deleted deleted.
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => finish(false));
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") finish(false); });
}

/** Mounted once, next to ConfirmHost. Bottom-left of the page on desktop, above the tab bar on phones. */
export function UndoToastHost() {
  const reduced = useReducedMotion();
  const t = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => current, () => null);
  useEffect(() => {
    if (!t) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "z" && t.undo) {
        const el = document.activeElement;
        if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el as HTMLElement | null)?.isContentEditable) return;
        e.preventDefault();
        finish(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [t]);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[125] flex justify-center px-3 md:inset-x-auto md:bottom-6 md:left-[calc(var(--side)+16px)] md:justify-start md:px-0">
      <AnimatePresence>
        {t && (
          <motion.div key={t.id} role="status" aria-live="polite"
            initial={reduced ? { opacity: 0 } : { y: 18, opacity: 0, scale: 0.94, filter: "blur(6px)" }}
            animate={{ y: 0, opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={reduced ? { opacity: 0 } : { y: 10, opacity: 0, scale: 0.97, filter: "blur(4px)" }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="menu-glass pointer-events-auto relative flex max-w-[calc(100vw-24px)] items-center gap-2 overflow-hidden rounded-full py-1.5 pl-4 pr-1.5">
            <span className="type-subhead min-w-0 truncate font-medium">{t.text}</span>
            {t.undo && (
              <button type="button" onClick={() => finish(true)}
                className="action-pill type-subhead ml-1 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 font-semibold">
                <Undo2 className="h-4 w-4" strokeWidth={2.4} />Undo
              </button>
            )}
            <button type="button" onClick={() => finish(false)} aria-label="Dismiss"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
            {!reduced && (
              <motion.span aria-hidden className="absolute inset-x-4 bottom-0 h-[2px] origin-left rounded-full bg-foreground/25"
                initial={{ scaleX: 1 }} animate={{ scaleX: 0 }} transition={{ duration: SHOW_MS / 1000, ease: "linear" }} />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
