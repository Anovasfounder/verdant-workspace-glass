"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Trash2, X } from "lucide-react";
import { Layer } from "@/components/portal/Widgets";

/**
 * The app's own confirm popup, in place of the browser's confirm(). Call `ask()` anywhere and
 * await the answer; <ConfirmHost /> (mounted once in the root layout) draws it.
 *
 *   if (!(await ask({ title: "Delete Online store?", body: "…", confirm: "Delete", danger: true }))) return;
 */
export type Ask = { title: string; body?: ReactNode; confirm?: string; cancel?: string; danger?: boolean };
type Pending = Ask & { id: number; resolve: (ok: boolean) => void };

let current: Pending | null = null;
let seq = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function ask(opts: Ask): Promise<boolean> {
  current?.resolve(false);
  return new Promise((resolve) => {
    current = { ...opts, id: ++seq, resolve };
    emit();
  });
}

function settle(ok: boolean) {
  if (!current) return;
  const p = current;
  current = null;
  emit();
  p.resolve(ok);
}

export function ConfirmHost() {
  const q = useSyncExternalStore(
    (f) => { subs.add(f); return () => subs.delete(f); },
    () => current,
    () => null,
  );
  return <AnimatePresence>{q && <Dialog key={q.id} q={q} />}</AnimatePresence>;
}

function Dialog({ q }: { q: Pending }) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const okRef = useRef<HTMLButtonElement>(null);
  // Destructive asks start on Cancel so a stray Enter can't delete anything.
  useEffect(() => { (q.danger ? cancelRef : okRef).current?.focus(); }, [q.danger]);
  return (
    <Layer onClose={() => settle(false)}>
      <motion.div className="modal-scrim fixed inset-0 z-[120] grid place-items-center p-4"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}
        onClick={() => settle(false)}>
        <motion.div role="alertdialog" aria-modal="true" aria-labelledby="ql-confirm-title" aria-describedby={q.body ? "ql-confirm-body" : undefined}
          onClick={(e) => e.stopPropagation()}
          initial={{ y: 16, scale: 0.96, opacity: 0, filter: "blur(6px)" }}
          animate={{ y: 0, scale: 1, opacity: 1, filter: "blur(0px)" }}
          exit={{ y: 8, scale: 0.98, opacity: 0, filter: "blur(4px)" }}
          transition={{ type: "spring", stiffness: 420, damping: 32 }}
          className="modal-card edge-lit relative w-[min(420px,100%)] rounded-[28px] p-6">
          <h2 id="ql-confirm-title" className="type-headline pr-2">{q.title}</h2>
          {q.body && <p id="ql-confirm-body" className="type-subhead mt-2 text-muted-foreground">{q.body}</p>}
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <motion.button ref={cancelRef} type="button" whileTap={{ scale: 0.96 }} onClick={() => settle(false)}
              className="action-pill type-subhead inline-flex h-11 items-center gap-3 rounded-full py-1.5 pl-4 pr-1.5 font-medium">
              {q.cancel ?? "Cancel"}
              <span className="action-chip grid h-8 w-8 place-items-center rounded-full"><X className="h-4 w-4" strokeWidth={2.4} /></span>
            </motion.button>
            <motion.button ref={okRef} type="button" whileTap={{ scale: 0.96 }} onClick={() => settle(true)}
              className={`action-pill ${q.danger ? "action-pill-danger" : "action-pill-primary"} type-subhead inline-flex h-11 items-center gap-3 rounded-full py-1.5 pl-4 pr-1.5 font-medium`}>
              {q.confirm ?? "OK"}
              <span className="action-chip grid h-8 w-8 place-items-center rounded-full">
                {q.danger ? <Trash2 className="h-4 w-4" strokeWidth={2.2} /> : <Check className="h-4 w-4" strokeWidth={2.4} />}
              </span>
            </motion.button>
          </div>
        </motion.div>
      </motion.div>
    </Layer>
  );
}
