import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSheet } from "./Sheet";

const useIsoLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;
const GAP = 10, EDGE = 12;

/**
 * Fade for frosted (pop-glass) surfaces. Browsers skip backdrop blur while any ANCESTOR is
 * partly transparent, so a wrapper that fades makes the glass pop in late. Fade the glass
 * element itself instead: wrappers use initial="hidden" animate="shown" exit="hidden" and
 * move only (transform), and the glass child takes these variants.
 */
export const glassFade = { hidden: { opacity: 0, transition: { duration: 0.14 } }, shown: { opacity: 1, transition: { duration: 0.18 } } };

/**
 * A popover that is a floating frosted card under its trigger on desktop and a bottom
 * action sheet (drag down to dismiss) on phones. Place it next to its trigger inside a
 * `relative` wrapper: taps inside that wrapper don't count as "outside".
 *
 * Both forms are portalled to <body> and fixed, so nothing on the page (sticky bar, glass
 * containers, the dock, the notch) can cover or clip them. They close on an outside tap,
 * on Escape, and when a sheet opens or closes.
 */
export function Pop({ open, onClose, children, width = 340, align = "right", label }: {
  open: boolean; onClose: () => void; children: ReactNode; width?: number; align?: "left" | "right"; label: string;
}) {
  const [phone, setPhone] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; w: number; maxH: number } | null>(null);
  useEffect(() => setMounted(true), []);
  const anchor = useRef<HTMLSpanElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const { current } = useSheet();
  const close = useRef(onClose);
  close.current = onClose;

  const place = useCallback(() => {
    const host = anchor.current?.parentElement;
    if (!host) return;
    const r = host.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    const w = Math.min(width, vw - EDGE * 2);
    const left = align === "right" ? Math.max(EDGE, Math.min(r.right - w, vw - EDGE - w)) : Math.max(EDGE, Math.min(r.left, vw - EDGE - w));
    const top = r.bottom + GAP;
    setPos({ top, left, w, maxH: Math.max(200, vh - top - 16) });
  }, [width, align]);

  // Measure before paint so the card appears in the right place on its first frame.
  useIsoLayout(() => {
    if (!open) return;
    const isPhone = window.innerWidth < 640;
    setPhone(isPhone);
    if (!isPhone) place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close.current(); };
    const onDown = (e: PointerEvent) => {
      if (window.innerWidth < 640) return; // the phone sheet has its own scrim
      const t = e.target as Node;
      if (card.current?.contains(t) || anchor.current?.parentElement?.contains(t)) return;
      close.current();
    };
    const onMove = () => { if (window.innerWidth >= 640) place(); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, { passive: true, capture: true });
    const t = setTimeout(() => window.addEventListener("pointerdown", onDown, true), 0);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, { capture: true });
      window.removeEventListener("pointerdown", onDown, true);
    };
  }, [open, place]);

  // A sheet opening or closing underneath means the popover's context is gone.
  const sheetAtOpen = useRef(current);
  useEffect(() => { if (open) sheetAtOpen.current = current; }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (open && current !== sheetAtOpen.current) close.current(); }, [current, open]);

  const layer = (
    <AnimatePresence>
      {open && phone && (
        <motion.div key="pop-phone" className="fixed inset-0 z-[90] flex items-end" initial="hidden" animate="shown" exit="hidden">
          <motion.div variants={glassFade} className="absolute inset-0 cursor-pointer bg-[oklch(0.2_0.004_260/0.28)]" onClick={onClose} />
          <motion.div role="dialog" aria-label={label} variants={{ hidden: { y: "100%" }, shown: { y: 0 } }} transition={{ type: "spring", stiffness: 380, damping: 36 }}
            drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} onDragEnd={(_, i) => { if (i.offset.y > 90 || i.velocity.y > 500) onClose(); }}
            className="pop-glass relative m-2 max-h-[85dvh] w-full overflow-y-auto rounded-[34px] p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            <span aria-hidden className="mx-auto mb-2 block h-[5px] w-10 rounded-full bg-foreground/15" />
            {children}
          </motion.div>
        </motion.div>
      )}
      {open && !phone && pos && (
        <motion.div key="pop-desk" ref={card} role="dialog" aria-label={label}
          initial={{ opacity: 0, scale: 0.94, y: -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96, y: -4, transition: { duration: 0.14 } }}
          transition={{ type: "spring", stiffness: 480, damping: 34 }}
          style={{ top: pos.top, left: pos.left, width: pos.w, maxHeight: pos.maxH, transformOrigin: align === "right" ? "top right" : "top left" }}
          className="pop-glass fixed z-[90] overflow-y-auto overscroll-contain rounded-[28px] p-2.5 [scrollbar-width:none]">
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
  return (
    <>
      <span ref={anchor} hidden />
      {mounted && createPortal(layer, document.body)}
    </>
  );
}
