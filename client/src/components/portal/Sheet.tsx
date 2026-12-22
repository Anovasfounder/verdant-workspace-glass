import { reduceMotion } from "@/lib/motion-pref";
import { intent } from "./formIntent";
import { createContext, startTransition, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { SectionBoundary, Skeleton } from "./Skeleton";

/**
 * App Store-style sheets. Each portal has one real page (/ and /client); every other
 * section is a sheet that slides up over it. The open sheet lives in the `sheet` search
 * param, so links, refresh and the back button all work.
 *
 * Performance: every moving part is a CSS animation of transform/opacity (runs on the
 * compositor, never waits for React), blur is paused on the page behind while a sheet is
 * up, and the sheet's content mounts once the slide-in has finished (a skeleton of that
 * section shows meanwhile), so the slide never competes with rendering.
 */
/** `skeleton` picks the loading layout in Skeleton.tsx (defaults to `id`). */
export type SheetDef = { id: string; title: string; eyebrow?: string; skeleton?: string; render: () => ReactNode; preload?: () => unknown };
type Ctx = { current: string | null; open: (id: string) => void; close: () => void };
const SheetCtx = createContext<Ctx>({ current: null, open: () => {}, close: () => {} });
export const useSheet = () => useContext(SheetCtx);

/** Light haptic tick on phones that support it. */
export const haptic = (ms = 8) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };

const CLOSE_MS = 300;

export function SheetProvider({ current, onNavigate, sheets, toolbar, children }: {
  current: string | null;
  onNavigate: (id: string | null, opts: { replace: boolean }) => void;
  sheets: SheetDef[];
  /** The page's top bar (search, new, bell, profile), repeated in every sheet's header so it's always in reach. */
  toolbar?: ReactNode;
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

  // Warm up every sheet's code once the page is idle, so the first open is instant.
  useEffect(() => {
    const run = () => sheets.forEach((s) => s.preload?.());
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    const t = w.requestIdleCallback ? w.requestIdleCallback(run) : window.setTimeout(run, 1200);
    return () => { if (!w.requestIdleCallback) clearTimeout(t); };
  }, [sheets]);

  // Page-behind state lives on <html> as classes so the transition is pure CSS.
  const isOpen = !!def;
  useEffect(() => {
    const el = document.documentElement;
    if (isOpen) {
      el.style.setProperty("--scene-origin", `50% ${window.scrollY + window.innerHeight / 2}px`);
      el.classList.add("sheet-open", "sheet-anim");
      return;
    }
    if (!el.classList.contains("sheet-open")) return;
    el.classList.remove("sheet-open");
    const t = setTimeout(() => el.classList.remove("sheet-anim"), 460);
    return () => clearTimeout(t);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, close]);

  return (
    <SheetCtx.Provider value={value}>
      {children}
      <SheetHost def={def} onClose={close} toolbar={toolbar} />
    </SheetCtx.Provider>
  );
}

/** Wrap the page's main content: it recedes (scales down, dims) while a sheet is open. */
export function SheetScene({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <main className={`sheet-scene origin-[var(--scene-origin,50%_0)] ${className}`}>{children}</main>;
}

function SheetHost({ def, onClose, toolbar }: { def: SheetDef | null; onClose: () => void; toolbar?: ReactNode }) {
  const [shown, setShown] = useState<SheetDef | null>(def);
  const [closing, setClosing] = useState(false);
  const [direct, setDirect] = useState(false);
  const [ready, setReady] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; t: number; dy: number } | null>(null);

  // Own presence: keep the panel mounted while it animates out.
  useEffect(() => {
    if (def) {
      setShown(def);
      setClosing(false);
      // Shortcuts open a dialog above this section. Mount both together and
      // skip the underlying slide. Reduced motion has no animationend event.
      const immediate = intent.opensForm() || reduceMotion();
      setDirect(immediate);
      if (immediate) setReady(def.id);
      return;
    }
    if (!shown) return;
    setClosing(true);
    const t = setTimeout(() => { setShown(null); setClosing(false); setReady(null); }, CLOSE_MS);
    return () => clearTimeout(t);
  }, [def]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mount the (heavy) content once the slide-in is done: on a fresh open that's the end of
  // the panel animation; when switching sheets the panel is already up, so two frames.
  const id = shown?.id ?? null;
  const mount = useCallback((which: string) => startTransition(() => setReady(which)), []);
  useEffect(() => {
    if (!id) return;
    scroller.current?.scrollTo({ top: 0 });
    setScrolled(false);
  }, [id]);
  useEffect(() => {
    if (!id || ready === id) return;
    if (ready === null) { const t = setTimeout(() => mount(id), 520); return () => clearTimeout(t); }
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => mount(id)); });
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
  }, [id, mount, ready]);

  const content = useMemo(() => (shown && ready === shown.id ? shown.render() : null), [shown, ready]);

  // Drag the handle down to dismiss (plain pointer events; transform only).
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button, input, a, [data-no-drag]")) return;
    const el = panel.current; if (!el) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, t: performance.now(), dy: 0 };
    el.dataset["dragging"] = "";
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; const el = panel.current; if (!d || !el) return;
    const raw = e.clientY - d.y;
    d.dy = raw > 0 ? raw : raw / 6; // resist upward
    el.style.transform = `translate3d(0, ${d.dy}px, 0)`;
  };
  const onUp = () => {
    const d = drag.current; const el = panel.current; if (!d || !el) return;
    drag.current = null;
    delete el.dataset["dragging"];
    const v = d.dy / Math.max(1, performance.now() - d.t);
    if (d.dy > 120 || (d.dy > 30 && v > 0.6)) { el.style.setProperty("--drag", `${d.dy}px`); el.style.transform = ""; onClose(); }
    else el.style.transform = "";
  };

  if (!shown) return null;
  return (
    <>
      <div aria-hidden onClick={onClose} data-closing={closing ? "" : undefined} className="sheet-backdrop fixed inset-0 z-[55] bg-[oklch(0.2_0.004_260/0.28)]" />
      <div ref={panel} data-open={ready !== null ? "" : undefined} role="dialog" aria-modal="true" aria-label={shown.title} data-closing={closing ? "" : undefined}
        onAnimationEnd={(e) => { if (e.target !== e.currentTarget || closing) return; if (id) mount(id); }}
        className="sheet-panel fixed inset-x-0 bottom-0 top-[max(14px,env(safe-area-inset-top))] z-[60] mx-auto flex max-w-[1320px] flex-col md:max-w-[1960px] overflow-hidden rounded-t-[30px] bg-background shadow-[0_-20px_60px_-20px_oklch(0.2_0_0/0.18)] md:left-[124px] md:right-8 md:top-7 md:rounded-t-[40px]">
        <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
          className={`sheet-head relative z-10 flex shrink-0 cursor-grab touch-none items-center gap-3 px-4 pb-2 pt-2.5 transition-[background-color,box-shadow] duration-200 active:cursor-grabbing sm:px-6 ${scrolled ? "bg-background/90 shadow-[0_1px_0_oklch(0.2_0_0/0.07)]" : ""}`}>
          <span aria-hidden className="sheet-grab absolute left-1/2 top-2 h-[5px] w-10 -translate-x-1/2 rounded-full bg-foreground/15" />
          <div aria-hidden={!scrolled} className={`min-w-0 flex-1 pt-3 transition-[opacity,transform] duration-200 ${toolbar ? "max-sm:hidden" : ""} ${scrolled ? "translate-y-0 opacity-100" : "translate-y-1.5 opacity-0"}`}>
            <p className="truncate text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">{shown.eyebrow ?? "Workspace"}</p>
            <p className="truncate text-[15px] font-semibold tracking-[-0.01em]">{shown.title}</p>
          </div>
          {/* on phones the theme switch sits in the top-left corner, so the bar starts after it */}
          {toolbar && <div data-no-drag className="mt-3 flex min-w-0 flex-1 justify-end max-sm:pl-[66px] sm:flex-none">{toolbar}</div>}
          <button onClick={onClose} aria-label="Close" className="gloss-btn mt-3 grid h-9 w-9 shrink-0 place-items-center rounded-full transition-transform duration-150 active:scale-[0.88]"><X className="h-4 w-4" /></button>
        </div>
        <div ref={scroller} onScroll={(e) => { const s = e.currentTarget.scrollTop > 70; if (s !== scrolled) setScrolled(s); }}
          className="sheet-body min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-gutter:auto] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden px-4 pb-36 pt-1 sm:px-6 md:px-[clamp(28px,2.6vw,72px)] md:pb-24">
          <div className="ui-scale mx-auto w-full max-w-[1760px]">
            {content ? <SectionBoundary key={shown.id} onRetry={shown.preload}><div className="sheet-content" data-direct={direct || undefined}>{content}</div></SectionBoundary> : <Skeleton id={shown.skeleton ?? shown.id} />}
          </div>
        </div>
      </div>
    </>
  );
}
