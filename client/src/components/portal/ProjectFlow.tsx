import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, LayoutList, MonitorSmartphone, Palette, Rocket, ScanSearch, ShoppingCart, Sparkles, ZoomIn, ZoomOut } from "lucide-react";
import { phaseLabel, phaseProgress, type Phase } from "@/data/clientProjects";
import { clampPan, flowLayout } from "@/lib/flow";
import { haptic } from "./Sheet";

/*
 * Project timeline as a flow canvas: phase cards on a dotted board, joined by curved
 * connectors, a status tag pinned to each card, the person a phase is waiting on attached
 * as an avatar, and a floating toolbar (ask, zoom, list view, focus).
 * Pan and zoom write transforms straight to the DOM (no re-render while dragging).
 */
const look: Record<string, { Icon: typeof Palette; tile: string }> = {
  p1: { Icon: Palette, tile: "oklch(0.66 0.16 255)" },
  p2: { Icon: MonitorSmartphone, tile: "oklch(0.72 0.14 300)" },
  p3: { Icon: ShoppingCart, tile: "oklch(0.8 0.15 65)" },
  p4: { Icon: Rocket, tile: "oklch(0.84 0.17 145)" },
};
const GREEN = "oklch(0.6 0.15 150)";
const GREY = "oklch(0.78 0.004 260)";

function Tag({ p }: { p: Phase }) {
  const v = phaseProgress(p);
  if (p.status === "done") return (
    <span className="flex items-center gap-1.5 rounded-[9px] bg-[oklch(0.93_0.19_115)] py-1 pl-1 pr-2.5 text-[12px] font-semibold text-[oklch(0.2_0.004_260)] shadow-[0_4px_10px_-4px_oklch(0.5_0.15_115/0.6)] dark:bg-[oklch(0.9_0.17_115/0.14)] dark:text-[oklch(0.9_0.15_115)] dark:shadow-none dark:ring-1 dark:ring-[oklch(0.9_0.17_115/0.22)]">
      <span className="grid h-4 w-4 place-items-center rounded-[4px] bg-[oklch(0.2_0.004_260)] dark:bg-[oklch(0.9_0.15_115)]"><Check className="h-3 w-3 text-white dark:text-[oklch(0.2_0.004_260)]" strokeWidth={3} /></span>{phaseLabel(p)}{p.when && ` · ${p.when}`}
    </span>
  );
  if (p.status === "current") return (
    <span className="flex items-center gap-1.5 rounded-[9px] bg-[oklch(0.86_0.16_150)] px-2.5 py-1 text-[12px] font-semibold text-[oklch(0.2_0.004_260)] shadow-[0_4px_10px_-4px_oklch(0.5_0.15_150/0.6)] dark:bg-[oklch(0.78_0.16_150/0.16)] dark:text-[oklch(0.84_0.15_150)] dark:shadow-none dark:ring-1 dark:ring-[oklch(0.78_0.16_150/0.25)]">
      <span className="anim-pulse h-1.5 w-1.5 rounded-full bg-[oklch(0.2_0.004_260)] dark:bg-[oklch(0.84_0.15_150)]" />{phaseLabel(p)} · {v}%
    </span>
  );
  return <span className="rounded-[9px] border border-dashed border-foreground/25 bg-background px-2.5 py-1 text-[12px] font-semibold text-muted-foreground">{phaseLabel(p)}{p.when && ` · ${p.when}`}</span>;
}

function Avatar({ who }: { who: "arjun" | "you" }) {
  return who === "arjun" ? (
    <span className="relative grid h-12 w-12 place-items-center rounded-full bg-background shadow-[0_0_0_1px_var(--hairline),0_6px_14px_-6px_oklch(0.2_0_0/0.14)]">
      <span className="bg-success grid h-10 w-10 place-items-center rounded-full text-[15px] font-semibold text-primary-foreground">A</span>
      <span className="absolute right-0 top-0 h-3 w-3 rounded-full border-2 border-background bg-[oklch(0.62_0.17_150)]" />
    </span>
  ) : (
    <span className="grid h-12 w-12 place-items-center rounded-full border-[5px] border-[oklch(0.66_0.27_345)] bg-background text-[12px] font-bold shadow-[0_6px_14px_-6px_oklch(0.5_0.25_345/0.6)]">You</span>
  );
}

export function ProjectFlow({ phases, selected, onSelect, onAsk, onList, askLabel = "Ask your studio" }: {
  phases: Phase[]; selected: string; onSelect: (id: string) => void; onAsk: () => void; onList: () => void;
  /** Who "Ask …" messages, e.g. the project lead's first name. */
  askLabel?: string;
}) {
  const view = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const t = useRef({ x: 0, y: 0, s: 1 });
  const drag = useRef<{ px: number; py: number; x: number; y: number; moved: boolean } | null>(null);
  const [width, setWidth] = useState(0);
  const [focused, setFocused] = useState(false);

  useLayoutEffect(() => {
    const el = view.current; if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const L = useMemo(() => flowLayout(phases.length, width || 640), [phases.length, width]);

  const apply = useCallback((animate: boolean) => {
    const { x, y, s } = t.current; const l = layer.current; const v = view.current; if (!l || !v) return;
    l.style.transition = animate ? "transform 0.4s var(--ios-ease)" : "none";
    l.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${s})`;
    v.style.backgroundPosition = `${x}px ${y}px`;
    v.style.backgroundSize = `${18 * s}px ${18 * s}px`;
  }, []);
  const set = useCallback((x: number, y: number, s: number, animate = true) => {
    const v = view.current; if (!v) return;
    t.current = { ...clampPan(x, y, s, { w: v.clientWidth, h: v.clientHeight }, { w: L.width, h: L.height }), s };
    apply(animate);
  }, [L.width, L.height, apply]);

  const zoom = (f: number) => {
    haptic(); const v = view.current; if (!v) return;
    const { x, y, s } = t.current; const ns = Math.min(1.6, Math.max(0.6, +(s * f).toFixed(2)));
    const cx = v.clientWidth / 2, cy = v.clientHeight / 2;
    set(cx - ((cx - x) * ns) / s, cy - ((cy - y) * ns) / s, ns);
  };
  const focus = () => {
    haptic(); const v = view.current; if (!v) return;
    if (focused) { setFocused(false); set(0, 0, 1); return; }
    const i = Math.max(0, phases.findIndex((p) => p.current ?? p.status === "current")); const n = L.nodes[i]!; const s = 1.2;
    setFocused(true); onSelect(phases[i]!.id);
    set(v.clientWidth / 2 - (n.x + L.nodeW / 2) * s, v.clientHeight / 2 - (n.y + L.nodeH / 2) * s - 30, s);
  };
  useEffect(() => { set(t.current.x, t.current.y, t.current.s, false); }, [set]);

  // Drag the board to pan (mouse / pen anywhere; touch pans sideways, vertical swipes scroll the page).
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, x: t.current.x, y: t.current.y, moved: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.px, dy = e.pointerType === "touch" ? 0 : e.clientY - d.py;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    d.moved = true; set(d.x + dx, d.y + dy, t.current.s, false);
  };
  const onUp = () => { drag.current = null; };

  return (
    <div ref={view} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      className="flow-board relative cursor-grab overflow-hidden rounded-[24px] active:cursor-grabbing" style={{ height: L.height, touchAction: "pan-y" }}>
      <div ref={layer} className="absolute left-0 top-0 origin-top-left" style={{ width: L.width, height: L.height }}>
        <svg className="pointer-events-none absolute inset-0 overflow-visible" width={L.width} height={L.height} aria-hidden>
          {L.paths.map((d, i) => {
            // A connector is solid green only once the stage it leaves is finished.
            const reached = phases[i]!.status === "done";
            const c = reached ? GREEN : GREY;
            return (
              <g key={i}>
                <path d={d} fill="none" stroke={c} strokeWidth={2.5} strokeLinecap="round" pathLength={1}
                  className={reached ? "flow-draw" : "flow-fade"} strokeDasharray={reached ? undefined : "0.02 0.02"} style={{ animationDelay: `${0.15 + i * 0.18}s` }} />
                {[L.starts[i]!, L.ends[i]!].map((p, k) => <circle key={k} cx={p.x} cy={p.y} r={5.5} fill="white" stroke={c} strokeWidth={2.5} className="flow-fade" style={{ animationDelay: `${0.15 + i * 0.18}s` }} />)}
              </g>
            );
          })}
          {!L.compact && phases.map((p, i) => p.owner && (
            <g key={p.id} className="flow-fade" style={{ animationDelay: `${0.4 + i * 0.1}s` }}>
              <line x1={L.nodes[i]!.x + L.nodeW} y1={L.nodes[i]!.y + L.nodeH / 2} x2={L.nodes[i]!.x + L.nodeW + 18} y2={L.nodes[i]!.y + L.nodeH / 2} stroke={GREY} strokeWidth={2} />
              <circle cx={L.nodes[i]!.x + L.nodeW} cy={L.nodes[i]!.y + L.nodeH / 2} r={5} fill="white" stroke={GREY} strokeWidth={2} />
            </g>
          ))}
        </svg>

        {phases.map((p, i) => {
          const n = L.nodes[i]!; const k = look[p.id] ?? look["p1"]!; const on = p.id === selected; const v = p.status === "done" ? 100 : phaseProgress(p);
          return (
            <div key={p.id} className="flow-node absolute" style={{ left: n.x, top: n.y, width: L.nodeW, height: L.nodeH, animationDelay: `${i * 0.12}s` }}>
              <button onClick={() => { if (drag.current?.moved) return; haptic(); onSelect(p.id); }} aria-pressed={on}
                className={`flex h-full w-full flex-col justify-start gap-1 rounded-[22px] border bg-surface p-3.5 pt-5 text-left transition-[box-shadow,border-color] duration-200 ${on ? "border-ink shadow-[0_14px_30px_-14px_oklch(0.2_0_0/0.18)] dark:border-foreground/30 dark:shadow-[0_0_0_3px_oklch(1_0_0/0.06)]" : "border-foreground/12 shadow-[0_6px_16px_-12px_oklch(0.2_0_0/0.12)] hover:border-foreground/25"} ${p.status === "next" ? "opacity-80" : ""}`}>
                <span className="flex items-start gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px]" style={{ background: k.tile }}>
                    <span className="grid h-7 w-7 place-items-center rounded-full border-[1.5px] border-ink/80"><k.Icon className="h-3.5 w-3.5 text-ink" strokeWidth={2.4} /></span>
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] text-muted-foreground">{p.headline === p.name ? `Stage ${i + 1} of ${phases.length}` : p.name}</span>
                    <span className="line-clamp-2 block text-[14.5px] font-semibold leading-snug tracking-[-0.01em]">{p.headline}</span>
                  </span>
                </span>
                {<span className="mt-auto block h-1.5 overflow-hidden rounded-full bg-muted"><span className="bg-progress block h-full rounded-full" style={{ width: `${v}%` }} /></span>}
              </button>
              <span className="pointer-events-none absolute -left-2.5 -top-4"><Tag p={p} /></span>
              {p.owner && (
                L.compact ? (
                  <span className="pointer-events-none absolute -top-5 right-2 origin-center scale-[0.8]" title={p.owner === "arjun" ? "Working" : "You approve"}>
                    <Avatar who={p.owner} />
                  </span>
                ) : (
                  <span className="pointer-events-none absolute flex flex-col items-center gap-1" style={{ left: L.nodeW + 20, top: L.nodeH / 2 - 24 }}>
                    <Avatar who={p.owner} />
                    <span className="whitespace-nowrap rounded-full bg-background/90 px-1.5 text-[10.5px] font-medium text-muted-foreground">{p.owner === "arjun" ? "Working" : "You approve"}</span>
                  </span>
                )
              )}
            </div>
          );
        })}
      </div>

      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center rounded-[18px] border border-foreground/10 bg-background/95 p-1 shadow-[0_12px_28px_-14px_oklch(0.2_0_0/0.16)]">
        <button onClick={() => { haptic(); onAsk(); }} className="flex h-10 items-center gap-1.5 rounded-[14px] border border-foreground/10 px-3 text-[13.5px] font-medium text-[oklch(0.6_0.24_345)] transition-colors hover:bg-muted/60">
          <Sparkles className="h-4 w-4" /><span className={`whitespace-nowrap ${L.compact ? "sr-only" : ""}`}>{askLabel}</span>
        </button>
        <span className="mx-1 h-7 w-px bg-border" />
        <button onClick={() => zoom(1.2)} aria-label="Zoom in" className="grid h-10 w-10 place-items-center rounded-[14px] transition-colors hover:bg-muted/60"><ZoomIn className="h-[18px] w-[18px]" /></button>
        <button onClick={() => zoom(1 / 1.2)} aria-label="Zoom out" className="grid h-10 w-10 place-items-center rounded-[14px] transition-colors hover:bg-muted/60"><ZoomOut className="h-[18px] w-[18px]" /></button>
        <span className="mx-1 h-7 w-px bg-border" />
        <button onClick={() => { haptic(); onList(); }} aria-label="List view" className="grid h-10 w-10 place-items-center rounded-[14px] transition-colors hover:bg-muted/60"><LayoutList className="h-[18px] w-[18px]" /></button>
        <button onClick={focus} aria-label={focused ? "Show everything" : "Focus on current step"} aria-pressed={focused} className={`grid h-10 w-10 place-items-center rounded-[14px] transition-colors ${focused ? "bg-ink text-ink-foreground" : "hover:bg-muted/60"}`}><ScanSearch className="h-[18px] w-[18px]" /></button>
      </div>
    </div>
  );
}
