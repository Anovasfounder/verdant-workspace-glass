"use client";

/*
 * Chart kit for the founder console. Drawn in real pixels (measured width), so lines stay
 * 2px and dots stay round at every size. Every chart has a hover/focus readout; values a
 * tooltip shows are also reachable as text (direct labels or the table views on each page).
 */
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    // Measure now (first paint), then follow resizes.
    setW(Math.round(el.getBoundingClientRect().width));
    const ro = new ResizeObserver(([e]) => setW(Math.round(e!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Round axis ticks: 0 and 3–4 clean steps up to at least `max`. */
export function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0];
  const raw = max / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => +(i * step).toFixed(6));
}

function Tip({ x, y, w, children }: { x: number; y: number; w: number; children: ReactNode }) {
  // Flip to the left of the pointer near the right edge.
  const right = x > w - 170;
  return (
    <div className="viz-tip type-footnote absolute z-10 px-3 py-2" style={{ left: right ? undefined : x + 12, right: right ? w - x + 12 : undefined, top: Math.max(0, y - 52) }}>
      {children}
    </div>
  );
}

/** Marks arrive in reading order; the last one starts by 0.32s however many there are. */
const vizDelay = (i: number, n: number) => `${(i * Math.min(0.04, 0.32 / Math.max(1, n - 1))).toFixed(3)}s`;

/* ---------- Line + area (one series, optional dashed goal line) ---------- */

export function LineChart({ data, labels, format, height = 220, goal, goalLabel, axisFormat = format, label }: {
  data: number[]; labels: readonly string[]; format: (n: number) => string; height?: number; goal?: number; goalLabel?: string; axisFormat?: (n: number) => string; label: string;
}) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const gid = useId().replace(/:/g, "");
  const padL = 52, padR = 16, padT = 12, padB = 28;
  const ticks = niceTicks(Math.max(...data, goal ?? 0) * 1.04);
  const top = ticks[ticks.length - 1]!;
  const iw = Math.max(1, w - padL - padR), ih = height - padT - padB;
  const x = (i: number) => padL + (data.length === 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (v: number) => padT + ih - (v / top) * ih;
  const line = data.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const lastI = data.length - 1;
  const pick = (clientX: number, el: SVGSVGElement) => {
    const r = el.getBoundingClientRect();
    const i = Math.round(((clientX - r.left - padL) / iw) * lastI);
    setHover(Math.max(0, Math.min(lastI, i)));
  };
  return (
    <div ref={ref} className="admin-viz relative w-full" style={{ height }}>
      {w > 0 && (
        <svg width={w} height={height} role="img" aria-label={label} tabIndex={0} className="cursor-pointer block outline-none focus-visible:rounded-[12px] focus-visible:ring-2 focus-visible:ring-primary/30"
          onPointerMove={(e) => pick(e.clientX, e.currentTarget)} onPointerLeave={() => setHover(null)}
          onKeyDown={(e) => { if (e.key === "ArrowRight") setHover((h) => Math.min(lastI, (h ?? -1) + 1)); if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? lastI + 1) - 1)); }}
          onBlur={() => setHover(null)}>
          <defs><linearGradient id={gid} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--primary)" stopOpacity="0.16" /><stop offset="1" stopColor="var(--primary)" stopOpacity="0.02" /></linearGradient></defs>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={w - padR} y1={y(t)} y2={y(t)} style={{ stroke: "var(--grid)" }} />
              <text x={padL - 10} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[11px] [font-feature-settings:'tnum']">{axisFormat(t)}</text>
            </g>
          ))}
          {labels.map((l, i) => (data.length <= 12 || i % 3 === 0 || i === lastI) && (
            <text key={i} x={x(i)} y={height - 8} textAnchor="middle" className="fill-muted-foreground text-[11px]">{l}</text>
          ))}
          {goal !== undefined && <>
            <line x1={padL} x2={w - padR} y1={y(goal)} y2={y(goal)} strokeDasharray="4 4" style={{ stroke: "var(--muted-foreground)", opacity: 0.6 }} />
            {goalLabel && <text x={w - padR} y={y(goal) - 6} textAnchor="end" className="fill-muted-foreground text-[11px] font-medium">{goalLabel}</text>}
          </>}
          <path d={`${line} L${x(lastI)},${y(0)} L${x(0)},${y(0)} Z`} fill={`url(#${gid})`} className="viz-fade" />
          <path d={line} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--primary)" }} pathLength={1} className="viz-draw" />
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={padT} y2={padT + ih} style={{ stroke: "var(--muted-foreground)", opacity: 0.35 }} />}
          <circle cx={x(hover ?? lastI)} cy={y(data[hover ?? lastI]!)} r={5} strokeWidth={2} className="viz-fade" style={{ fill: "var(--primary)", stroke: "var(--mark-ring)" }} />
        </svg>
      )}
      {hover !== null && w > 0 && (
        <Tip x={x(hover)} y={y(data[hover]!)} w={w}>
          <p className="text-[14px] font-semibold [font-feature-settings:'tnum']">{format(data[hover]!)}</p>
          <p className="text-muted-foreground">{labels[hover]}{hover > 0 && <> · {fmtDelta(data[hover]! / data[hover - 1]! - 1)}</>}</p>
        </Tip>
      )}
    </div>
  );
}

const fmtDelta = (d: number) => `${d >= 0 ? "+" : "−"}${Math.abs(d * 100).toFixed(1)}%`;

/* ---------- Columns (one series; the current period in the accent) ---------- */

export function Columns({ data, labels, format, height = 180, label, axisFormat = format, sub }: {
  data: number[]; labels: readonly string[]; format: (n: number) => string; height?: number; label: string; axisFormat?: (n: number) => string; sub?: (i: number) => ReactNode;
}) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const padL = 58, padR = 4, padT = 22, padB = 26;
  const ticks = niceTicks(Math.max(...data) * 1.05, 3);
  const top = ticks[ticks.length - 1]!;
  const iw = Math.max(1, w - padL - padR), ih = height - padT - padB;
  const band = iw / data.length, bw = Math.min(24, band * 0.62);
  const y = (v: number) => padT + ih - (v / top) * ih;
  const lastI = data.length - 1;
  return (
    <div ref={ref} className="admin-viz relative w-full" style={{ height }}>
      {w > 0 && (
        <svg width={w} height={height} role="img" aria-label={label} onPointerLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={w - padR} y1={y(t)} y2={y(t)} style={{ stroke: "var(--grid)" }} />
              <text x={padL - 10} y={y(t)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[11px] [font-feature-settings:'tnum']">{axisFormat(t)}</text>
            </g>
          ))}
          {data.map((v, i) => {
            const cx = padL + band * i + band / 2, h = Math.max(2, (v / top) * ih), r = Math.min(4, h / 2);
            const x0 = cx - bw / 2, y0 = padT + ih - h;
            const d = `M${x0},${padT + ih} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + bw - r} Q${x0 + bw},${y0} ${x0 + bw},${y0 + r} V${padT + ih} Z`;
            const on = hover === i;
            return (
              <g key={i}>
                <path d={d} style={{ fill: i === lastI ? "var(--primary)" : "var(--seq-2)", opacity: hover === null || on ? 1 : 0.55, animationDelay: vizDelay(i, data.length) }} className="viz-rise transition-opacity" />
                {(data.length <= 12 || i % 2 === lastI % 2) && <text x={cx} y={height - 8} textAnchor="middle" className="fill-muted-foreground text-[11px]">{labels[i]}</text>}
                {i === lastI && <text x={cx} y={y0 - 7} textAnchor="middle" className="viz-fade fill-foreground text-[11px] font-semibold [font-feature-settings:'tnum']">{axisFormat(v)}</text>}
                {/* hit target: the whole band */}
                <rect x={padL + band * i} y={padT} width={band} height={ih} fill="transparent" tabIndex={0} aria-label={`${labels[i]}: ${format(v)}`}
                  onPointerEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} className="cursor-pointer outline-none" />
              </g>
            );
          })}
        </svg>
      )}
      {hover !== null && w > 0 && (
        <Tip x={padL + band * hover + band / 2} y={y(data[hover]!)} w={w}>
          <p className="text-[14px] font-semibold [font-feature-settings:'tnum']">{format(data[hover]!)}</p>
          <p className="text-muted-foreground">{labels[hover]}{sub && <> · {sub(hover)}</>}</p>
        </Tip>
      )}
    </div>
  );
}

/* ---------- Bridge (waterfall): start, ups, downs, end ---------- */

export type BridgeStep = { label: string; value: number; kind: "total" | "up" | "down" };
export function Bridge({ steps, format, height = 240, label }: { steps: BridgeStep[]; format: (n: number) => string; height?: number; label: string }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const padT = 28, padB = 44, padX = 8;
  // Running level for each step.
  let run = 0;
  const bars = steps.map((s) => {
    if (s.kind === "total") { run = s.value; return { from: 0, to: s.value }; }
    const from = run; run += s.kind === "up" ? s.value : -s.value; return { from, to: run };
  });
  const lo = Math.min(...bars.map((b) => Math.min(b.from, b.to)).filter((v) => v > 0)) * 0.9;
  const hi = Math.max(...bars.map((b) => Math.max(b.from, b.to))) * 1.02;
  const ih = height - padT - padB;
  // The axis starts near the lowest level, so small moves stay visible; totals are marked as cut.
  const y = (v: number) => padT + ih - ((Math.max(v, lo) - lo) / (hi - lo)) * ih;
  const band = (w - padX * 2) / steps.length, bw = Math.min(56, band * 0.56);
  const fill = (k: BridgeStep["kind"]) => (k === "total" ? "var(--foreground)" : k === "up" ? "var(--s3)" : "var(--s2)");
  return (
    <div ref={ref} className="admin-viz relative w-full" style={{ height }}>
      {w > 0 && (
        <svg width={w} height={height} role="img" aria-label={label} onPointerLeave={() => setHover(null)}>
          <line x1={padX} x2={w - padX} y1={padT + ih} y2={padT + ih} style={{ stroke: "var(--grid)" }} />
          {steps.map((s, i) => {
            const b = bars[i]!, cx = padX + band * i + band / 2;
            const yTop = y(Math.max(b.from, b.to)), yBot = y(Math.min(b.from, b.to));
            const h = Math.max(3, yBot - yTop);
            const next = bars[i + 1];
            return (
              <g key={s.label} opacity={hover === null || hover === i ? 1 : 0.55} className="transition-opacity">
                <rect x={cx - bw / 2} y={yTop} width={bw} height={h} rx={4} className={s.kind === "down" ? "viz-drop" : "viz-rise"} style={{ fill: fill(s.kind), opacity: s.kind === "total" ? 0.86 : 1, animationDelay: vizDelay(i, steps.length) }} />
                {s.kind === "total" && <path d={`M${cx - bw / 2 - 3},${padT + ih - 10} l${bw + 6},-6 M${cx - bw / 2 - 3},${padT + ih - 4} l${bw + 6},-6`} strokeWidth={3} style={{ stroke: "var(--surface)" }} />}
                {next && <line x1={cx + bw / 2} x2={cx + band - bw / 2} y1={y(b.to)} y2={y(b.to)} strokeDasharray="2 3" style={{ stroke: "var(--muted-foreground)", opacity: 0.5 }} />}
                <text x={cx} y={yTop - 8} textAnchor="middle" className="fill-foreground text-[12px] font-semibold [font-feature-settings:'tnum']">{s.kind === "down" ? "−" : s.kind === "up" ? "+" : ""}{format(s.value)}</text>
                <text x={cx} y={height - 24} textAnchor="middle" className="fill-muted-foreground text-[11px] font-medium">{s.label}</text>
                <rect x={padX + band * i} y={0} width={band} height={height} fill="transparent" tabIndex={0} aria-label={`${s.label}: ${format(s.value)}`} className="cursor-pointer outline-none"
                  onPointerEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} />
              </g>
            );
          })}
        </svg>
      )}
      <div className="type-footnote absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-muted-foreground">
        <Key color="var(--s3)">Added</Key><Key color="var(--s2)">Lost</Key><Key color="var(--foreground)">Total (axis cut)</Key>
      </div>
    </div>
  );
}

export function Key({ color, children }: { color: string; children: ReactNode }) {
  return <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: color }} />{children}</span>;
}

/* ---------- Tall segmented bar (plan mix) ---------- */

export function SegBar({ parts, format, label }: { parts: { id: string; label: string; value: number; color: string }[]; format: (n: number) => string; label: string }) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  const [hover, setHover] = useState<string | null>(null);
  return (
    <div className="admin-viz">
      <div role="img" aria-label={`${label}: ${parts.map((p) => `${p.label} ${format(p.value)} (${Math.round((p.value / total) * 100)}%)`).join(", ")}`} className="flex h-7 w-full gap-[2px]">
        {parts.filter((p) => p.value > 0).map((p) => {
          const share = p.value / total;
          return (
            <div key={p.id} onPointerEnter={() => setHover(p.id)} onPointerLeave={() => setHover(null)}
              className="cursor-pointer relative flex min-w-0 items-center rounded-[4px] px-2 transition-opacity" style={{ flexBasis: `${share * 100}%`, background: p.color, opacity: hover && hover !== p.id ? 0.55 : 1 }}>
              {share > 0.12 && <span className="type-footnote truncate font-semibold text-white">{Math.round(share * 100)}%</span>}
            </div>
          );
        })}
      </div>
      <div className="type-footnote mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-muted-foreground">
        {parts.map((p) => <span key={p.id} className={hover === p.id ? "text-foreground" : ""}><Key color={p.color}>{p.label} · <span className="[font-feature-settings:'tnum']">{format(p.value)}</span></Key></span>)}
      </div>
    </div>
  );
}

/* ---------- Heatmap (cohort retention) ---------- */

const seqStep = (v: number) => (v >= 0.95 ? 6 : v >= 0.88 ? 5 : v >= 0.82 ? 4 : v >= 0.78 ? 3 : v >= 0.74 ? 2 : 1);

export function Cohorts({ rows }: { rows: { month: string; size: number; kept: number[] }[] }) {
  const cols = Math.max(...rows.map((r) => r.kept.length));
  const [tip, setTip] = useState<string | null>(null);
  return (
    <div className="admin-viz">
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: `minmax(64px,auto) repeat(${cols}, minmax(0,1fr))` }}>
        <span className="type-caption text-muted-foreground">Cohort</span>
        {Array.from({ length: cols }, (_, i) => <span key={i} className="type-caption text-center text-muted-foreground">M{i}</span>)}
        {rows.map((r) => (
          <div key={r.month} className="contents">
            <span className="type-footnote flex flex-col justify-center pr-2"><span className="font-medium text-foreground">{r.month}</span><span className="text-muted-foreground">{r.size} paid</span></span>
            {Array.from({ length: cols }, (_, i) => {
              const v = r.kept[i];
              if (v === undefined) return <span key={i} className="h-11 rounded-[8px] bg-pane" />;
              const s = seqStep(v);
              const text = `${r.month} cohort, month ${i}: ${Math.round(v * 100)}% still paying (${Math.round(v * r.size)} of ${r.size})`;
              return (
                <span key={i} tabIndex={0} aria-label={text} title={text} onPointerEnter={() => setTip(text)} onPointerLeave={() => setTip(null)} onFocus={() => setTip(text)} onBlur={() => setTip(null)}
                  className="cursor-pointer type-footnote grid h-11 place-items-center rounded-[8px] font-semibold outline-none [font-feature-settings:'tnum'] focus-visible:ring-2 focus-visible:ring-primary/40"
                  style={{ background: `var(--seq-${s})`, color: s >= 4 ? "#fff" : "#0e1b2c" }}>
                  {Math.round(v * 100)}%
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <p className="type-footnote mt-3 min-h-[1.35em] text-muted-foreground" aria-live="polite">{tip ?? "Darker means more of the cohort still paying. Hover a cell for counts."}</p>
    </div>
  );
}

/* ---------- Horizontal bars (sources, cities, funnel) ---------- */

export function HBars({ items, format, color = "var(--s1)", label }: { items: { id: string; label: string; value: number; note?: ReactNode }[]; format: (n: number) => string; color?: string; label: string }) {
  const max = Math.max(...items.map((i) => i.value)) || 1;
  return (
    <ul aria-label={label} className="admin-viz flex flex-col gap-3">
      {items.map((it, i) => (
        <li key={it.id} className="rise-in grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1.5" style={{ animationDelay: `${0.04 * Math.min(i, 8)}s` }}>
          <span className="type-subhead truncate">{it.label}</span>
          <span className="type-subhead font-semibold [font-feature-settings:'tnum']">{format(it.value)}{it.note && <span className="type-footnote ml-2 font-normal text-muted-foreground">{it.note}</span>}</span>
          <span className="col-span-2 h-2 overflow-hidden rounded-full bg-pane">
            <span className="viz-grow block h-full rounded-full" style={{ width: `${(it.value / max) * 100}%`, background: color, animationDelay: vizDelay(i, items.length) }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ---------- Meter (usage against a cap; fill carries severity) ---------- */

export function Meter({ value, cap }: { value: number; cap: number }) {
  const r = Math.min(1, value / cap);
  const tone = r >= 0.9 ? "var(--crit)" : r >= 0.75 ? "var(--warn)" : "var(--s1)";
  return (
    <span className="admin-viz block h-2 overflow-hidden rounded-full bg-pane" role="meter" aria-valuenow={Math.round(r * 100)} aria-valuemin={0} aria-valuemax={100}>
      <span className="block h-full rounded-full" style={{ width: `${r * 100}%`, background: tone }} />
    </span>
  );
}

/* ---------- Ring (score / SLA) ---------- */

export function Ring({ value, size = 44, stroke = 4, color = "var(--primary)", children, label }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode; label?: string }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, value));
  return (
    <span className="admin-viz relative grid shrink-0 place-items-center" style={{ width: size, height: size }} role={label ? "img" : undefined} aria-label={label}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} style={{ stroke: "var(--pane)" }} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${c * v} ${c}`} style={{ stroke: color, transition: "stroke-dasharray 0.8s cubic-bezier(0.22,1,0.36,1)" }} />
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
}

/* ---------- Sparkline (stat tiles) ---------- */

export function Spark({ data, up = true, className = "" }: { data: number[]; up?: boolean; className?: string }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const h = 36, max = Math.max(...data), min = Math.min(...data);
  const pts = data.map((d, i) => [(i / (data.length - 1)) * (w - 8) + 4, h - 5 - ((d - min) / (max - min || 1)) * (h - 10)] as const);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const end = pts[pts.length - 1];
  return (
    <div ref={ref} className={`admin-viz h-9 w-full ${className}`} aria-hidden>
      {w > 0 && end && (
        <svg width={w} height={h}>
          <path d={line} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ stroke: "var(--muted-foreground)", opacity: 0.45 }} />
          <circle cx={end[0]} cy={end[1]} r={4} strokeWidth={2} style={{ fill: up ? "var(--primary)" : "var(--s2)", stroke: "var(--mark-ring)" }} />
        </svg>
      )}
    </div>
  );
}
