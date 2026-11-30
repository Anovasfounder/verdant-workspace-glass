import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

/**
 * App Store-style sheets. Each portal has one real page (/ and /client); every other
 * section is a sheet that slides up over it. The open sheet lives in the `sheet` search
 * param, so links, refresh and the back button all work.
 */
export type SheetDef = { id: string; title: string; eyebrow?: string; render: () => ReactNode };
type Ctx = { current: string | null; open: (id: string) => void; close: () => void };
const SheetCtx = createContext<Ctx>({ current: null, open: () => {}, close: () => {} });
export const useSheet = () => useContext(SheetCtx);

/** Light haptic tick on phones that support it. */
export const haptic = (ms = 8) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };

const spring = { type: "spring", stiffness: 320, damping: 34, mass: 0.9 } as const;

export function SheetProvider({ current, onNavigate, sheets, children }: {
  current: string | null;
  onNavigate: (id: string | null, opts: { replace: boolean }) => void;
  sheets: SheetDef[];
  children: ReactNode;
}) {
  const def = sheets.find((s) => s.id === current) ?? null;
  const pushed = useRef(false);
  const open = useCallback((id: string) => {
    haptic();
    if (id === current) return;
    onNavigate(id, { replace: current !== null });
    if (current === null) pushed.current = true;
  }, [current, onNavigate]);
  const close = useCallback(() => {
    if (pushed.current && typeof window !== "undefined") { pushed.current = false; window.history.back(); return; }
    onNavigate(null, { replace: true });
  }, [onNavigate]);
  const value = useMemo(() => ({ current: def ? def.id : null, open, close }), [def, open, close]);

  useEffect(() => {
    document.documentElement.classList.toggle("sheet-open", !!def);
    if (!def) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [def, close]);

  return (
    <SheetCtx.Provider value={value}>
      {children}
      <SheetHost def={def} onClose={close} />
    </SheetCtx.Provider>
  );
}

/** Wrap the page's <main>: it recedes (scales down, rounds its corners) while a sheet is open. */
export function SheetScene({ children, className = "" }: { children: ReactNode; className?: string }) {
  const { current } = useSheet();
  const [origin, setOrigin] = useState("50% 0px");
  useEffect(() => { if (current) setOrigin(`50% ${window.scrollY + window.innerHeight / 2}px`); }, [current]);
  return (
    <motion.main animate={current ? { scale: 0.94, opacity: 0.55, borderRadius: 36 } : { scale: 1, opacity: 1, borderRadius: 0 }}
      transition={spring} style={{ transformOrigin: origin }} className={className}>
      {children}
    </motion.main>
  );
}

function SheetHost({ def, onClose }: { def: SheetDef | null; onClose: () => void }) {
  const controls = useDragControls();
  const scroller = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); setScrolled(false); }, [def?.id]);

  return (
    <AnimatePresence>
      {def && (
        <>
          <motion.div key="sheet-backdrop" aria-hidden onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
            className="fixed inset-0 z-[55] bg-[oklch(0.2_0.004_260/0.28)]" />
          <motion.div key="sheet-panel" role="dialog" aria-modal="true" aria-label={def.title}
            initial={{ y: "104%" }} animate={{ y: 0 }} exit={{ y: "104%" }} transition={spring}
            drag="y" dragControls={controls} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, i) => { if (i.offset.y > 120 || i.velocity.y > 650) onClose(); }}
            className="fixed inset-x-0 bottom-0 top-[max(14px,env(safe-area-inset-top))] z-[60] mx-auto flex max-w-[1320px] flex-col overflow-hidden rounded-t-[30px] bg-background shadow-[0_-20px_60px_-20px_oklch(0.2_0_0/0.45)] md:left-[124px] md:right-8 md:top-7 md:rounded-t-[40px]">
            <div onPointerDown={(e) => controls.start(e)}
              className={`relative z-10 flex shrink-0 touch-none items-center gap-3 px-4 pb-2 pt-2.5 transition-shadow sm:px-6 ${scrolled ? "bg-background/90 shadow-[0_1px_0_oklch(0.2_0_0/0.07)]" : ""}`}>
              <span aria-hidden className="absolute left-1/2 top-2 h-[5px] w-10 -translate-x-1/2 rounded-full bg-foreground/15" />
              <motion.div key={def.id} initial={false} animate={{ opacity: scrolled ? 1 : 0, y: scrolled ? 0 : 6 }} transition={{ duration: 0.2 }} className="min-w-0 flex-1 pt-3" aria-hidden={!scrolled}>
                <p className="truncate text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">{def.eyebrow ?? "Workspace"}</p>
                <p className="truncate text-[15px] font-semibold tracking-[-0.01em]">{def.title}</p>
              </motion.div>
              <motion.button whileTap={{ scale: 0.88 }} onClick={onClose} aria-label="Close" className="gloss-btn mt-3 grid h-9 w-9 shrink-0 place-items-center rounded-full"><X className="h-4 w-4" /></motion.button>
            </div>
            <div ref={scroller} onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 70)} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-32 pt-1 sm:px-6 md:pb-12">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={def.id} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
                  {def.render()}
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
