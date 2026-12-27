"use client";

import { AnimatePresence, animate, motion, useMotionValue } from "framer-motion";
import { useReducedMotion } from "@/lib/motion-pref";
import { ArrowRight } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Lee } from "@/components/brand/Brand";
import { placeTip, shouldAsk, spotBox, stepLabel, targetIds, tourFor, type TourDef, type TourMark, type TourPage, type TourStep } from "@/data/tours";
import { useSession } from "@/lib/session";
import { markTour, tourMarks, tourStore, tourUi } from "@/lib/tour";
import { isDemo } from "@/lib/store";
import { haptic, useSheet } from "./Sheet";
import { LEE_INTRO, LeeIntro } from "./LeeIntro";

/*
 * First-visit product tour (spec: DESIGN_SYSTEM.md §11, steps: data/tours.ts).
 * On the first visit to a page or sheet that has a tour, a small card asks whether you'd like
 * one. "Show me" dims the screen and walks a lit spot from element to element, with a tip
 * card beside it. Any answer (finished, skipped, "Not now", walking away) counts: it never
 * asks there again. The profile menu's "Take the tour" replays it.
 */

const ASK_DELAY = 1500, RETRY = 600, TRIES = 12, TIP_W = 340;
const spring = { type: "spring", stiffness: 380, damping: 36 } as const;

/** The element a step points at, if it's on screen in the right layer (the page or the open sheet). */
function findTarget(step: TourStep, inSheet: boolean): HTMLElement | null {
  const panel = inSheet ? document.querySelector<HTMLElement>(".sheet-panel:not([data-closing])") : null;
  for (const id of targetIds(step)) {
    for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${id}"]`)) {
      if (inSheet ? !panel?.contains(el) : !!el.closest(".sheet-panel")) continue;
      const r = el.getBoundingClientRect();
      if (r.width >= 4 && r.height >= 4) return el;
    }
  }
  return null;
}

/** Signed-in person (not who an owner is viewing as): tours are personal. */
function useTourUser() {
  const s = useSession();
  return s?.userId ?? s?.email ?? "me";
}

/** The tour for wherever you are now, for the profile menu's "Take the tour". */
export function useTourHere(): { def: TourDef; start: () => void } | null {
  const { page } = tourUi.use();
  const { current } = useSheet();
  const def = tourFor(page, current);
  return def ? { def, start: () => tourUi.start(def.key) } : null;
}

/**
 * Mount once per page (Home, client Overview). It covers the page and every sheet opened on it.
 * `blocked` holds the question back while something else should go first (the welcome kit).
 */
export function Tour({ page, blocked = false }: { page: TourPage; blocked?: boolean }) {
  const { current } = useSheet();
  const { live } = tourUi.use();
  const user = useTourUser();
  const def = tourFor(page, current);
  const key = def?.key ?? null;
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => { tourUi.setPage(page); return () => { tourUi.setPage(null); tourUi.close(); }; }, [page]);

  const end = useCallback((how: TourMark["how"]) => {
    const k = tourUi.get().live?.key;
    if (k) markTour(user, k, how);
    tourUi.close();
  }, [user]);

  // Moving to another page or sheet ends the tour (or the question) for the one you left.
  useEffect(() => {
    if (live && live.key !== key) end(live.phase === "ask" ? "declined" : "skipped");
  }, [key, live, end]);

  // Something more important opened (the welcome kit): put the question away; it asks again later.
  useEffect(() => { if (blocked && tourUi.get().live?.phase === "ask") tourUi.close(); }, [blocked]);

  // First visit: once the page has settled and its parts are on screen, ask.
  useEffect(() => {
    if (!def || blocked || tourUi.get().live) return;
    if (!shouldAsk(tourMarks(tourStore.get(), user), def.key)) return;
    const inSheet = !!current;
    let tries = 0;
    let t = 0;
    const attempt = () => {
      // A form or a document is open: wait for it to close instead of asking on top of it.
      if (document.querySelector(".modal-scrim")) { t = window.setTimeout(attempt, RETRY); return; }
      const html = document.documentElement;
      const found = def.steps.filter((s) => findTarget(s, inSheet)).length;
      const calm = !html.classList.contains("layer-open") && document.visibilityState === "visible";
      if (calm && found >= Math.min(2, def.steps.length)) { tourUi.ask(def.key); return; }
      if (++tries < TRIES) t = window.setTimeout(attempt, RETRY);
    };
    t = window.setTimeout(attempt, ASK_DELAY);
    return () => window.clearTimeout(t);
  }, [def, current, blocked, user]);

  if (!mounted) return null;
  const showing = def && live?.key === def.key ? live : null;
  return createPortal(
    <>
      <AnimatePresence>
        {def && showing?.phase === "ask" && <AskCard key="ask" def={def} onYes={() => { haptic(); tourUi.start(def.key); }} onNo={() => end("declined")} />}
        {def && showing?.phase === "run" && <Spotlight key="run" def={def} inSheet={!!current} step={showing.step} onStep={tourUi.go} onEnd={end} />}
      </AnimatePresence>
      {page === "home" && <LeeIntro user={user} />}
      {page === "home" && <RefreshHint user={user} />}
    </>,
    document.body,
  );
}

const HINT = "hint:refresh", HINT_W = 300, HINT_DELAY = 1200;
const refreshStep: TourStep = { target: "refresh", title: "", body: "" };

/**
 * One-time hint for the top bar's Refresh button (one control, so no tour of its own). On Home,
 * once the Home tour has been answered and nothing else is open, a small card under the button
 * points up at it and says what it's for. Like the ask card it doesn't dim or take focus.
 * "Got it", Esc or tapping Refresh puts it away for good (per person, saved with the tours).
 */
function RefreshHint({ user }: { user: string }) {
  const { live } = tourUi.use();
  const { current } = useSheet();
  const marks = tourMarks(tourStore.use(), user);
  // The demo keeps both sides in step by itself, so there is nothing to refresh.
  // After "Meet Lee", so the two never show at once.
  const due = !isDemo() && !marks[HINT] && !!marks["home"] && !!marks[LEE_INTRO] && !live && !current;
  const reduce = useReducedMotion();
  const [at, setAt] = useState<{ top: number; left: number; caret: number } | null>(null);
  const done = useCallback(() => { markTour(user, HINT, "done"); setAt(null); }, [user]);

  useEffect(() => {
    if (!due) { setAt(null); return; }
    let el: HTMLElement | null = null, raf = 0, t = 0, tries = 0;
    // Under the button, the caret on the button's centre; hidden while the button is scrolled away.
    const place = () => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.bottom < 8) { setAt(null); return; }
      const w = Math.min(HINT_W, window.innerWidth - 24);
      const cx = r.left + r.width / 2;
      const left = Math.max(12, Math.min(cx - w / 2, window.innerWidth - w - 12));
      setAt({ top: r.bottom + 14, left, caret: Math.max(28, Math.min(cx - left, w - 28)) });
    };
    const follow = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(place); };
    const attempt = () => {
      const calm = !document.documentElement.classList.contains("layer-open") && document.visibilityState === "visible";
      el = calm ? findTarget(refreshStep, false) : null;
      if (!el) { if (++tries < TRIES) t = window.setTimeout(attempt, RETRY); return; }
      place();
      el.addEventListener("click", done);
      window.addEventListener("resize", follow);
      window.addEventListener("scroll", follow, { passive: true, capture: true });
    };
    t = window.setTimeout(attempt, HINT_DELAY);
    return () => {
      window.clearTimeout(t); cancelAnimationFrame(raf);
      el?.removeEventListener("click", done);
      window.removeEventListener("resize", follow);
      window.removeEventListener("scroll", follow, { capture: true });
    };
  }, [due, done]);

  return (
    <AnimatePresence>
      {due && at && (
        // The card and its caret are siblings, so each one's glass blurs the page behind it.
        <motion.div key="refresh-hint" role="dialog" aria-modal="false" aria-labelledby="refresh-hint-title" aria-describedby="refresh-hint-body"
          onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); done(); } }}
          initial={{ opacity: 0, y: reduce ? 0 : -8 }} animate={{ opacity: 1, y: 0, transition: spring }} exit={{ opacity: 0, y: reduce ? 0 : -6, transition: { duration: 0.15 } }}
          style={{ top: at.top, left: at.left, width: `min(${HINT_W}px, calc(100vw - 24px))` }}
          className="ui-scale fixed z-[90]">
          <span aria-hidden style={{ left: at.caret }}
            className="pop-glass absolute -top-[7px] h-3.5 w-3.5 -translate-x-1/2 rotate-45 rounded-tl-[4px] [clip-path:polygon(0_0,100%_0,0_100%)]" />
          <div className="pop-glass rounded-[28px] p-4">
            <p id="refresh-hint-title" className="type-headline">Refresh for the latest</p>
            <p id="refresh-hint-body" className="type-subhead mt-1 text-muted-foreground">Changes don&apos;t show up live yet. Tap here to pull in the newest updates.</p>
            <div className="mt-4 flex justify-end">
              <motion.button whileTap={{ scale: 0.96 }} onClick={done} className="type-subhead h-10 rounded-full bg-ink px-4 font-medium text-ink-foreground">Got it</motion.button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** The question. Doesn't take focus or dim anything: the page stays usable around it. */
function AskCard({ def, onYes, onNo }: { def: TourDef; onYes: () => void; onNo: () => void }) {
  const n = def.steps.length;
  return (
    // Esc means "Not now" only when you're in the card: elsewhere it still closes whatever you're using.
    <motion.div role="dialog" aria-modal="false" aria-labelledby="tour-ask-title" aria-describedby="tour-ask-body"
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); onNo(); } }}
      initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0, transition: { ...spring, delay: 0.05 } }} exit={{ opacity: 0, y: 10, transition: { duration: 0.15 } }}
      className="pop-glass ui-scale fixed inset-x-3 bottom-[calc(84px+env(safe-area-inset-bottom))] z-[80] rounded-[28px] p-4 sm:inset-x-auto sm:left-6 sm:w-[372px] md:bottom-8 md:left-[124px]">
      <div className="flex items-start gap-3">
        <Lee mood="hello" size={40} still className="mt-0.5 shrink-0" />
        <div className="min-w-0" aria-live="polite">
          <p id="tour-ask-title" className="type-headline">Want a quick tour?</p>
          <p id="tour-ask-body" className="type-subhead mt-0.5 text-muted-foreground">{n} stops around {def.name}, about {Math.max(20, n * 6)} seconds.</p>
        </div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button onClick={onNo} className="type-subhead h-10 rounded-full px-4 font-medium text-muted-foreground transition-colors hover:text-foreground">Not now</button>
        <motion.button whileTap={{ scale: 0.96 }} onClick={onYes} className="type-subhead flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 font-medium text-ink-foreground">
          Show me<ArrowRight className="h-4 w-4" />
        </motion.button>
      </div>
    </motion.div>
  );
}

type Geo = { spot: ReturnType<typeof spotBox>; radius: number; tip: { top: number; left: number } };

/** The walkthrough: a dimmed screen with a lit spot on the step's element and the tip card beside it. */
function Spotlight({ def, inSheet, step, onStep, onEnd }: { def: TourDef; inSheet: boolean; step: number; onStep: (i: number) => void; onEnd: (how: TourMark["how"]) => void }) {
  const reduce = useReducedMotion();
  // Only the steps that can be shown to this person, on this screen size, right now.
  const [steps] = useState(() => def.steps.filter((s) => findTarget(s, inSheet)));
  const i = Math.min(step, Math.max(0, steps.length - 1));
  const s = steps[i];
  const last = i === steps.length - 1;
  const card = useRef<HTMLDivElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const [geo, setGeo] = useState<Geo | null>(null);
  const placed = useRef(false);

  // Spot and tip positions are motion values: they glide between steps and track scrolling exactly.
  const sx = useMotionValue(0), sy = useMotionValue(0), sw = useMotionValue(0), sh = useMotionValue(0);
  const tx = useMotionValue(0), ty = useMotionValue(0);

  const next = useCallback(() => { haptic(); if (last) onEnd("done"); else onStep(i + 1); }, [last, i, onEnd, onStep]);
  const back = useCallback(() => { if (i > 0) { haptic(); onStep(i - 1); } }, [i, onStep]);

  useEffect(() => { if (!steps.length) onEnd("skipped"); }, [steps.length, onEnd]);

  // Measure the target and the card, and move the spot and the tip. `glide` animates (a new
  // step); otherwise they jump (scrolling, resizing), so they stay glued to the element.
  const measure = useCallback((glide: boolean) => {
    if (!s) return;
    const el = findTarget(s, inSheet);
    if (!el) return;
    const view = { w: window.innerWidth, h: window.innerHeight };
    const spot = spotBox(el.getBoundingClientRect(), view);
    const w = Math.min(TIP_W, view.w - 24);
    const h = card.current?.offsetHeight ?? 180;
    const tip = placeTip(spot, { w, h }, view);
    const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 16;
    const radius = Math.min(r + 8, spot.height / 2, spot.width / 2);
    const to: [typeof sx, number][] = [[sx, spot.left], [sy, spot.top], [sw, spot.width], [sh, spot.height], [tx, tip.left], [ty, tip.top]];
    // A follow-up measure while it's still gliding (the card resized, a scroll) re-aims the glide instead of cutting it short.
    if (placed.current && !reduce) to.forEach(([v, n]) => { if (glide || v.isAnimating()) animate(v, n, spring); else v.jump(n); });
    else to.forEach(([v, n]) => v.jump(n));
    placed.current = true;
    setGeo({ spot, radius, tip });
  }, [s, inSheet, reduce, sx, sy, sw, sh, tx, ty]);

  // New step: bring the element into view, then light it.
  useLayoutEffect(() => {
    if (!s) return;
    const el = findTarget(s, inSheet);
    if (!el) { if (last) onEnd("done"); else onStep(i + 1); return; } // gone since the start: skip it
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    if (r.top < 88 || r.bottom > vh - 120) el.scrollIntoView({ block: r.height > vh - 220 ? "start" : "center", inline: "nearest", behavior: reduce ? "auto" : "smooth" });
    measure(true);
    primary.current?.focus({ preventScroll: true });
  }, [s]); // eslint-disable-line react-hooks/exhaustive-deps

  // Follow the element while anything scrolls, the window resizes, or the element or card changes size.
  useEffect(() => {
    let raf = 0;
    const follow = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => measure(false)); };
    window.addEventListener("resize", follow);
    window.addEventListener("scroll", follow, { passive: true, capture: true });
    const el = s ? findTarget(s, inSheet) : null;
    const ro = new ResizeObserver(follow);
    if (el) ro.observe(el);
    if (card.current) ro.observe(card.current);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener("resize", follow); window.removeEventListener("scroll", follow, { capture: true }); };
  }, [s, inSheet, measure]);

  // Keyboard: Esc skips (and only the tour closes, not the sheet under it), arrows step,
  // Tab stays inside the card. The handlers change per step, so they're read through a ref.
  const keys = useRef({ next, back, onEnd });
  keys.current = { next, back, onEnd };
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const html = document.documentElement;
    html.classList.add("layer-open"); // pauses Lee and the avatar loops, like any modal layer
    const onKey = (e: KeyboardEvent) => {
      const k = keys.current;
      if (e.key === "Escape") { e.stopImmediatePropagation(); e.preventDefault(); k.onEnd("skipped"); return; }
      if (e.key === "ArrowRight") { e.preventDefault(); k.next(); return; }
      if (e.key === "ArrowLeft") { e.preventDefault(); k.back(); return; }
      if (e.key !== "Tab" || !card.current) return;
      const f = [...card.current.querySelectorAll<HTMLElement>("button:not([disabled])")];
      if (!f.length) return;
      const at = f.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus();
    };
    window.addEventListener("keydown", onKey, true);
    // Focus goes back where it was when the tour ends.
    return () => { window.removeEventListener("keydown", onKey, true); html.classList.remove("layer-open"); before?.focus?.({ preventScroll: true }); };
  }, []);

  if (!s) return null;
  // The wrapper never fades (a fading parent makes the glass card's blur pop in late); the spot and the card fade themselves.
  const fade = { hidden: { opacity: 0, transition: { duration: 0.16 } }, shown: { opacity: 1, transition: { duration: 0.22 } } };
  return (
    <motion.div className="ui-scale fixed inset-0 z-[90]" initial="hidden" animate={geo ? "shown" : "hidden"} exit="hidden">
      {/* Tap outside the card to leave the tour; the dim is the spot's own shadow. */}
      <div aria-hidden className="absolute inset-0 cursor-pointer" onClick={() => onEnd("skipped")} />
      <motion.div aria-hidden variants={fade} className="tour-spot pointer-events-none absolute left-0 top-0" style={{ x: sx, y: sy, width: sw, height: sh, borderRadius: geo?.radius ?? 16 }} />
      <motion.div ref={card} variants={fade} role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-body"
        style={{ x: tx, y: ty, width: `min(${TIP_W}px, calc(100vw - 24px))` }}
        className="pop-glass absolute left-0 top-0 rounded-[28px] p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="type-footnote font-medium text-muted-foreground [font-feature-settings:'tnum']">{stepLabel(i, steps.length)}</p>
          {!last && <button onClick={() => onEnd("skipped")} className="type-footnote -my-3 -mr-3 h-10 rounded-full px-3 font-medium text-muted-foreground transition-colors hover:text-foreground">Skip tour</button>}
        </div>
        <div aria-live="polite">
          <motion.p key={`t${i}`} id="tour-title" initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }} className="type-headline mt-2">{s.title}</motion.p>
          <motion.p key={`b${i}`} id="tour-body" initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, delay: 0.03 }} className="type-subhead mt-1 text-muted-foreground">{s.body}</motion.p>
        </div>
        <div className="mt-5 flex items-center gap-2">
          <span aria-hidden className="flex flex-1 items-center gap-1.5">
            {steps.map((x, j) => <span key={x.title} className={`h-1.5 rounded-full ${j === i ? "w-4 bg-foreground" : "w-1.5 bg-foreground/20"}`} />)}
          </span>
          {i > 0 && <button onClick={back} className="gloss-btn type-subhead h-10 rounded-full px-4 font-medium">Back</button>}
          <motion.button ref={primary} whileTap={{ scale: 0.96 }} onClick={next} className="type-subhead flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 font-medium text-ink-foreground">
            {last ? "Done" : <>Next<ArrowRight className="h-4 w-4" /></>}
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}
