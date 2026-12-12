"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Copy, Loader2, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Pop } from "./Pop";

/*
 * Edit and delete for your own messages (DESIGN_SYSTEM.md §9, §11).
 * - MessageMenu: a quiet "…" beside the bubble (shown on hover or focus on desktop, always on
 *   touch screens) that opens the shared Pop: a glass menu on desktop, an action sheet on phones.
 *   Delete asks in the same menu instead of a browser confirm.
 * - MessageEditor: the bubble turns into a field in place. Enter saves, Shift+Enter adds a line,
 *   Esc cancels. Its text stays 16px+ on touch screens so iOS doesn't zoom the page.
 */

const row = "type-callout flex min-h-11 w-full items-center gap-3 rounded-[18px] px-3 text-left transition-colors hover:bg-foreground/[0.06] focus-visible:bg-foreground/[0.06] outline-hidden";

export function MessageMenu({ text, onEdit, onDelete, align = "right" }: {
  text?: string | undefined;
  onEdit?: (() => void) | undefined;
  onDelete: () => void;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const close = () => { setOpen(false); setConfirm(false); };
  const copy = async () => {
    close();
    try { await navigator.clipboard.writeText(text ?? ""); toast.success("Copied"); } catch { toast.error("Couldn't copy that message"); }
  };
  return (
    <span className={`relative shrink-0 self-center transition-opacity duration-150 ${open ? "opacity-100" : "opacity-0 focus-within:opacity-100 group-hover/msg:opacity-100 [@media(hover:none)]:opacity-100"}`}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-label="Message options" aria-haspopup="dialog" aria-expanded={open}
        className="grid h-10 w-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground sm:h-8 sm:w-8">
        <MoreHorizontal className="h-4 w-4" />
      </button>
      <Pop open={open} onClose={close} width={260} align={align} label="Message options">
        <AnimatePresence initial={false} mode="wait">
          {confirm ? (
            <motion.div key="confirm" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16 }} className="p-2">
              <p className="type-headline">Delete this message?</p>
              <p className="type-footnote mt-1 text-muted-foreground">It's removed for everyone in this chat.</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setConfirm(false)} className="gloss-btn type-subhead h-11 rounded-full font-medium sm:h-10">Cancel</button>
                <button type="button" onClick={() => { close(); onDelete(); }} className="type-subhead h-11 rounded-full bg-destructive font-medium text-white sm:h-10">Delete</button>
              </div>
            </motion.div>
          ) : (
            <motion.ul key="menu" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }}>
              {onEdit && <li><button type="button" className={row} onClick={() => { close(); onEdit(); }}><Pencil className="h-4 w-4 text-muted-foreground" />Edit</button></li>}
              {text && <li><button type="button" className={row} onClick={() => void copy()}><Copy className="h-4 w-4 text-muted-foreground" />Copy text</button></li>}
              <li><button type="button" className={`${row} text-destructive`} onClick={() => setConfirm(true)}><Trash2 className="h-4 w-4" />Delete</button></li>
            </motion.ul>
          )}
        </AnimatePresence>
      </Pop>
    </span>
  );
}

export function MessageEditor({ text, onSave, onCancel }: { text: string; onSave: (text: string) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(text);
  const [saving, setSaving] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 208)}px`;
  }, [draft]);
  // Focus with the caret at the end, without scrolling the page to the field.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  const clean = draft.trim();
  const changed = !!clean && clean !== text.trim();
  const save = () => {
    if (!clean) return;
    if (!changed) { onCancel(); return; }
    setSaving(true);
    onSave(clean);
  };
  return (
    <motion.form initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      onSubmit={(e) => { e.preventDefault(); save(); }}
      className="msg-editor composer w-full rounded-[22px]">
      <textarea ref={ref} rows={1} value={draft} maxLength={4000} aria-label="Edit message"
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") { e.preventDefault(); onCancel(); }
          else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); save(); }
        }}
        className="type-body block max-h-52 min-h-[48px] w-full resize-none bg-transparent px-4 pb-1 pt-3 outline-hidden" />
      <div className="flex items-center gap-1.5 px-2 pb-2 pt-1">
        <span className="type-caption hidden px-2 text-muted-foreground/80 sm:inline">Esc to cancel · Enter to save</span>
        <span className="flex-1" />
        <button type="button" onClick={onCancel} className="type-footnote h-10 rounded-full px-3.5 font-medium text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground sm:h-8">Cancel</button>
        <button type="submit" disabled={!clean || saving} className="type-footnote flex h-10 min-w-[64px] items-center justify-center rounded-full bg-ink px-3.5 font-medium text-ink-foreground transition-opacity disabled:opacity-40 sm:h-8">
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save"}
        </button>
      </div>
    </motion.form>
  );
}

/** A failed change or an unreachable chat, just above the composer, with a retry. */
export function ChatProblem({ error, retry }: { error: string; retry: (() => unknown) | null }) {
  return (
    <AnimatePresence initial={false}>{error && (
      <motion.div role="alert" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 4, transition: { duration: 0.14 } }}
        className="type-footnote mx-3 mt-2 flex items-center gap-2 rounded-[16px] bg-destructive/10 py-1.5 pl-3.5 pr-1.5 text-destructive sm:mx-6">
        <AlertCircle className="h-4 w-4 shrink-0" /><span className="min-h-8 min-w-0 flex-1 content-center">{error}</span>
        {retry && <button type="button" onClick={() => void retry()} className="h-8 shrink-0 rounded-full bg-ink px-3.5 font-medium text-ink-foreground">Try again</button>}
      </motion.div>
    )}</AnimatePresence>
  );
}
