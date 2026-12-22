import { AnimatePresence, animate, motion, useMotionValue } from "framer-motion";
import { useReducedMotion } from "@/lib/motion-pref";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, Check } from "lucide-react";
import { haptic } from "./Sheet";
import { reveal } from "./reveal";

export const ease = [0.22, 1, 0.36, 1] as const;
export const springy = { type: "spring", stiffness: 380, damping: 30 } as const;
/** Same as reveal(): kept as `rise` for the home and client sections that already import it. */
export const rise = reveal;

/** Apple-style widget: soft outer shell + crisp inner card. `footer` sits in the shell under the card. */
export function Widget({ children, footer, className = "", innerClassName = "p-5", i = 0 }: { children: ReactNode; footer?: ReactNode; className?: string; innerClassName?: string; i?: number }) {
  return (
    <section className={`rise-in widget ${className}`} style={{ animationDelay: `${0.04 * Math.min(i, 12)}s` }}>
      <div className={`widget-inner ${innerClassName}`}>{children}</div>
      {footer}
    </section>
  );
}

/* ---------- Container in container (DESIGN_SYSTEM.md §7) ----------
 * A card split into a header and a recessed inner panel, like an iOS Live Activity:
 *   <article className="nest-card glass …">  header (p-pad)  <Groove/>  <NestSlot>…</NestSlot>  </article>
 * The slot's panel hugs the card's lower corners concentrically: its radius is the card's
 * radius (--card-r) minus the slot gap (--nest-gap), both set by .nest-card. */

/** Engraved divider across the full card width: a dark line with a lit line under it. */
export function Groove({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`groove ${className}`} />;
}

/** The recessed inner panel, inset by --nest-gap from the card edge. */
export function NestSlot({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className="nest-slot"><div className={`nest ${className}`}>{children}</div></div>;
}

/** Pill button carrying a round chip at its end (pill in pill, concentric). */
export function ActionPill({ label, onClick, icon, tone = "glass", className = "", disabled }: { label: ReactNode; onClick?: () => void; icon?: ReactNode; tone?: "glass" | "primary"; className?: string; disabled?: boolean }) {
  return (
    <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={() => { haptic(); onClick?.(); }} disabled={disabled}
      className={`action-pill ${tone === "primary" ? "action-pill-primary" : ""} type-subhead inline-flex h-11 shrink-0 items-center gap-3 rounded-full py-1.5 pl-4 pr-1.5 font-medium disabled:opacity-50 ${className}`}>
      <span className="truncate">{label}</span>
      <span className="action-chip grid h-8 w-8 shrink-0 place-items-center rounded-full">{icon ?? <ArrowUpRight className="h-4 w-4" strokeWidth={2.4} />}</span>
    </motion.button>
  );
}

/** Flip-calendar countdown tile: "16 / DAYS". Stays black with a light rim in both themes. */
export function CountTile({ days, size = 64 }: { days: number; size?: number }) {
  const late = days < 0;
  const unit = days === 0 ? "Today" : late ? "Late" : Math.abs(days) === 1 ? "Day" : "Days";
  return (
    <span className="count-tile ink-fixed shrink-0" style={{ width: size, height: size + 6 }} aria-label={days === 0 ? "Due today" : late ? `${-days} days late` : `${days} days left`}>
      <span className="count-face">
        <span aria-hidden className="count-hanger" />
        <span className={`count-num display-num ${late ? "text-[oklch(0.78_0.16_25)]" : ""}`} style={{ fontSize: size * 0.44 }}>{Math.abs(days)}</span>
        <span className="count-unit" style={{ fontSize: Math.max(9, size * 0.15) }}>{unit}</span>
      </span>
    </span>
  );
}

/** A fanned stack of up to three rounded thumbnails with light rims (deliveries, galleries). */
export function ThumbStack({ fills, size = 56 }: { fills: string[]; size?: number }) {
  const tilt = [-10, 2, 12], shift = [0, 0.42, 0.84];
  return (
    <span aria-hidden className="relative shrink-0" style={{ width: size * (1 + 0.42 * (fills.slice(0, 3).length - 1)), height: size * 1.05 }}>
      {fills.slice(0, 3).map((f, i) => (
        <span key={i} className="thumb-card absolute top-0" style={{ left: size * shift[i]!, width: size, height: size, background: f, transform: `rotate(${tilt[i]}deg) translateY(${i === 1 ? size * 0.06 : 0}px)`, zIndex: i }} />
      ))}
    </span>
  );
}

/**
 * The one segmented filter used on every page (Leads, Clients, Tools, Documents, Messages,
 * Marketing…): a capsule track with an ink ball that glides to the picked option.
 * Same size, spring and colours everywhere; `fill` stretches the options to equal widths.
 *
 * The ball is one element inside the track, placed from the picked option's offsetLeft/width,
 * so it only ever slides left ↔ right. Don't switch it back to a framer `layoutId`: that tracks
 * screen position, so a scroll, a sheet sliding up, content above changing height or two
 * controls sharing an id made the ball fly in from above or below.
 */
export const segSpring = { type: "spring", stiffness: 420, damping: 34 } as const;
export function Segmented<T extends string | number>({ value, onChange, items, size = "md", fill, className = "" }: {
  value: T; onChange: (v: T) => void; items: { id: T; label: ReactNode }[]; id: string; size?: "sm" | "md"; fill?: boolean; className?: string;
}) {
  // When the options don't fit (narrow columns, phones) the track scrolls sideways. Keep every
  // option reachable: the picked one scrolls into view, the mouse wheel scrolls sideways, arrow
  // keys move between options, and the edges fade while there is more to see.
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ l: false, r: false });
  const measure = () => {
    const el = track.current; if (!el) return;
    const l = el.scrollLeft > 2, r = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setEdges((e) => (e.l === l && e.r === r ? e : { l, r }));
  };
  useEffect(() => {
    const el = track.current; if (!el) return;
    measure();
    const ro = new ResizeObserver(measure); ro.observe(el);
    const wheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault(); el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => { ro.disconnect(); el.removeEventListener("wheel", wheel); };
  }, []);
  useEffect(() => {
    const el = track.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    el?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [value]);
  // The ink ball: horizontal position and width only, measured inside the track.
  const reduce = useReducedMotion();
  const ballX = useMotionValue(0), ballW = useMotionValue(0);
  const [ballOn, setBallOn] = useState(false);
  const placed = useRef(false);
  const placeBall = (glide: boolean) => {
    const el = track.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!el) { setBallOn(false); return; }
    const x = el.offsetLeft, w = el.offsetWidth;
    if (glide && placed.current && !reduce) { animate(ballX, x, segSpring); animate(ballW, w, segSpring); }
    else { ballX.jump(x); ballW.jump(w); }
    placed.current = true; setBallOn(true);
  };
  const placeRef = useRef(placeBall); placeRef.current = placeBall;
  useLayoutEffect(() => { placeBall(true); }); // every render: a new pick glides, anything else is a no-op move
  useEffect(() => {
    const el = track.current; if (!el) return;
    const ro = new ResizeObserver(() => placeRef.current(false)); // fonts, resizes: snap, never glide
    el.querySelectorAll("button").forEach((b) => ro.observe(b));
    return () => ro.disconnect();
  }, [items.length]);
  const pick = (v: T) => { if (v !== value) { haptic(); onChange(v); } };
  const onKey = (e: ReactKeyboardEvent) => {
    const at = items.findIndex((it) => it.id === value);
    const to = e.key === "ArrowRight" ? at + 1 : e.key === "ArrowLeft" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : -1;
    if (to < 0 || to >= items.length || e.key.length === 1) return;
    e.preventDefault(); pick(items[to]!.id);
    requestAnimationFrame(() => track.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
  };
  const fade = edges.l || edges.r ? `linear-gradient(90deg, ${edges.l ? "transparent, #000 28px" : "#000"}, ${edges.r ? "#000 calc(100% - 28px), transparent" : "#000"})` : undefined;
  return (
    <div className={`capsule min-w-0 max-w-full p-1 ${className}`}>
    <div ref={track} role="tablist" onScroll={measure} onKeyDown={onKey}
      className="relative flex gap-1 overflow-x-auto rounded-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ maskImage: fade, WebkitMaskImage: fade }}>
      <motion.span aria-hidden className="ink-ball pointer-events-none absolute inset-y-0 left-0 rounded-full" style={{ x: ballX, width: ballW, opacity: ballOn ? 1 : 0 }} />
      {items.map((it) => {
        const on = value === it.id;
        return (
          <button key={String(it.id)} type="button" role="tab" aria-selected={on} tabIndex={on ? 0 : -1} onClick={() => pick(it.id)}
            className={`relative rounded-full font-medium transition-colors ${size === "sm" ? "h-8 text-[12px]" : "h-9 text-[12.5px]"} ${fill ? "min-w-fit flex-1 px-2.5" : size === "sm" ? "shrink-0 px-3" : "shrink-0 px-4"} ${on ? "text-ink-foreground" : "text-muted-foreground hover:text-foreground"}`}>
            <span className="relative flex items-center justify-center gap-1.5 whitespace-nowrap">{it.label}</span>
          </button>
        );
      })}
    </div>
    </div>
  );
}

/**
 * The one header every section uses: a quiet eyebrow, a large title, one line of context,
 * and an optional action slot on the right. Sizes follow the fluid home-page scale.
 */
export function SectionHead({ eyebrow, title, sub, right }: { eyebrow: string; title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <header className="rise-in mb-[clamp(24px,2vw,44px)] flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 max-w-[min(88ch,100%)]">
        <p className="t-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">{eyebrow}</p>
        <h1 className="mt-[clamp(4px,0.4vw,10px)] text-[clamp(28px,1.5vw+8px,50px)] font-semibold leading-[1.05] tracking-[-0.03em]">{title}</h1>
        {sub && <div className="t-md mt-[clamp(6px,0.5vw,12px)] text-muted-foreground">{sub}</div>}
      </div>
      {right && <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">{right}</div>}
    </header>
  );
}

/** iOS-style switch. */
export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => { haptic(); onChange(!on); }}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-300 ${on ? "bg-[oklch(0.68_0.17_148)]" : "bg-[oklch(0.88_0.003_260)] dark:bg-[oklch(0.4_0.006_286)]"}`}>
      <motion.span layout transition={{ type: "spring", stiffness: 600, damping: 34 }} className={`absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_oklch(0.2_0_0/0.08),0_0_0_0.5px_var(--hairline)] ${on ? "right-[2px]" : "left-[2px]"}`} />
    </button>
  );
}

/**
 * Puts a modal (dialog, drawer, lightbox) on <body>, above every sheet and floating bar.
 * Anything `position: fixed` rendered inside a sheet is trapped by the sheet panel's
 * transform: its scrim becomes a box inside the scroll area and the card gets clipped.
 * Escape closes only this layer, not the sheet underneath.
 */
export function Layer({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  const [mounted, setMounted] = useState(false);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && close.current) { e.stopImmediatePropagation(); close.current(); } };
    window.addEventListener("keydown", onKey, true);
    document.documentElement.classList.add("layer-open");
    return () => { window.removeEventListener("keydown", onKey, true); document.documentElement.classList.remove("layer-open"); };
  }, []);
  return mounted ? createPortal(<div className="ui-scale contents">{children}</div>, document.body) : null;
}

/** Small floating confirmation that drops in from the top and leaves on its own. */
export function Toast({ msg, onDone }: { msg: string | null; onDone: () => void }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => { if (!msg) return; const t = setTimeout(onDone, 2200); return () => clearTimeout(t); }, [msg, onDone]);
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {msg && (
        <motion.div key={msg} initial={{ y: -60, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: -40, opacity: 0, scale: 0.95 }} transition={springy}
          className="pointer-events-none fixed left-1/2 top-4 z-[90] flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-[13px] font-medium text-ink-foreground shadow-[0_16px_30px_-12px_oklch(0.2_0_0/0.2)] dark:bg-[oklch(0.27_0.006_286/0.92)] dark:text-foreground dark:shadow-[0_16px_34px_-12px_oklch(0_0_0/0.6),inset_0_0_0_1px_oklch(1_0_0/0.1)] dark:backdrop-blur-xl">
          <span className="bg-success grid h-5 w-5 place-items-center rounded-full"><Check className="h-3 w-3" strokeWidth={3} /></span>{msg}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Week strip calendar used by calendar widgets. Days with a `mark` get a coloured tile. */
export function WeekCalendar({ start, today, marks, onPick, picked }: {
  start: Date; today: number; marks: Record<number, string>; onPick?: (d: number) => void; picked?: number;
}) {
  const days = Array.from({ length: 14 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  return (
    <div className="grid grid-cols-7 gap-y-1.5 text-center">
      {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i} className="text-[12px] font-semibold">{d}</span>)}
      {days.map((d) => {
        const key = d.getMonth() * 100 + d.getDate();
        const mark = marks[key];
        const isToday = key === today;
        const isPicked = key === picked;
        return (
          <motion.button key={key} type="button" whileTap={{ scale: 0.85 }} onClick={() => onPick?.(key)} disabled={!onPick}
            className={`relative mx-auto grid h-8 w-8 place-items-center rounded-[10px] text-[13px] transition-colors ${isPicked ? "ring-2 ring-ink" : ""} ${mark ? "font-semibold text-white" : isToday ? "bg-ink font-semibold text-ink-foreground" : key < today ? "text-muted-foreground/60" : ""}`}
            style={mark ? { background: mark } : {}}>
            {d.getDate()}
            {isToday && mark && <span className="absolute -bottom-1 h-1 w-1 rounded-full bg-ink" />}
          </motion.button>
        );
      })}
    </div>
  );
}

/** Coloured-bar event row (calendar widgets). */
export function EventRow({ color, title, sub, right, done }: { color: string; title: string; sub: string; right?: ReactNode; done?: boolean }) {
  return (
    <div className="widget rounded-[28px] p-1.5">
      <div className="widget-inner flex flex-row items-center gap-3 rounded-[22px] px-4 py-3">
        <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: color }} />
        <div className="min-w-0 flex-1">
          <p className={`truncate text-[14px] font-medium ${done ? "text-muted-foreground line-through" : ""}`}>{title}</p>
          <p className="truncate text-[12px] text-muted-foreground">{sub}</p>
        </div>
        {right}
      </div>
    </div>
  );
}

/** "‹ Page 1/5 ›" pill under long lists. Hidden when everything fits on one page. */
export function Pager({ page, pages, onChange, className = "" }: { page: number; pages: number; onChange: (p: number) => void; className?: string }) {
  if (pages <= 1) return null;
  const go = (p: number) => { if (p >= 1 && p <= pages && p !== page) { haptic(); onChange(p); } };
  return (
    <nav aria-label="Pages" className={`glass-thin pill-glass mx-auto flex h-11 w-fit items-center gap-1 rounded-full px-1.5 shadow-soft ${className}`}>
      <button type="button" onClick={() => go(page - 1)} disabled={page <= 1} aria-label="Previous page" className="grid h-8 w-8 place-items-center rounded-full text-[18px] leading-none disabled:opacity-30 hover:bg-foreground/[0.06]">‹</button>
      <span className="min-w-[78px] text-center text-[13px] tabular-nums" aria-live="polite">Page {page}/{pages}</span>
      <button type="button" onClick={() => go(page + 1)} disabled={page >= pages} aria-label="Next page" className="grid h-8 w-8 place-items-center rounded-full text-[18px] leading-none disabled:opacity-30 hover:bg-foreground/[0.06]">›</button>
    </nav>
  );
}
