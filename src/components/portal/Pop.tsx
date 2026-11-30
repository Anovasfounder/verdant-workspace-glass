import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * A popover that is a floating card under its trigger on desktop and a bottom action
 * sheet (drag down to dismiss) on phones. Place it next to its trigger inside a
 * `relative` wrapper: taps inside that wrapper don't count as "outside".
 */
export function Pop({ open, onClose, children, width = 340, align = "right", label }: {
  open: boolean; onClose: () => void; children: ReactNode; width?: number; align?: "left" | "right"; label: string;
}) {
  const [phone, setPhone] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    setPhone(window.innerWidth < 640);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    const onDown = (e: PointerEvent) => { if (window.innerWidth >= 640 && ref.current && !(ref.current.parentElement ?? ref.current).contains(e.target as Node)) onClose(); };
    window.addEventListener("keydown", onKey);
    const t = setTimeout(() => window.addEventListener("pointerdown", onDown), 0);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("pointerdown", onDown); clearTimeout(t); };
  }, [open, onClose]);

  const sheet = (
    <AnimatePresence>
      {open && phone && (
        <motion.div key="pop-phone" className="fixed inset-0 z-[80] flex items-end" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-[oklch(0.2_0.004_260/0.3)]" onClick={onClose} />
          <motion.div role="dialog" aria-label={label} initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", stiffness: 380, damping: 36 }}
            drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} onDragEnd={(_, i) => { if (i.offset.y > 90 || i.velocity.y > 500) onClose(); }}
            className="relative m-2 max-h-[85dvh] w-full overflow-y-auto rounded-[34px] bg-background p-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-20px_50px_-20px_oklch(0.2_0_0/0.5)]">
            <span aria-hidden className="mx-auto mb-2 block h-[5px] w-10 rounded-full bg-foreground/15" />
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
  return (
    <>
    {mounted && createPortal(sheet, document.body)}
    <AnimatePresence>
      {open && !phone && (
        <motion.div key="pop-desk" ref={ref} role="dialog" aria-label={label}
          initial={{ opacity: 0, scale: 0.92, y: -6 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: -4 }} transition={{ type: "spring", stiffness: 460, damping: 32 }}
          style={{ width, transformOrigin: align === "right" ? "top right" : "top left" }}
          className={`absolute top-[calc(100%+10px)] z-[50] rounded-[30px] bg-background p-2.5 shadow-[0_30px_60px_-24px_oklch(0.2_0_0/0.45),0_0_0_1px_oklch(0.2_0_0/0.06)] ${align === "right" ? "right-0" : "left-0"}`}>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
}
