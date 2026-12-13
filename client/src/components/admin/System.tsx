"use client";

import { CircleCheck, CircleX, GitCommitHorizontal } from "lucide-react";
import { SectionHead } from "@/components/portal/Widgets";
import { deploys, incidents, latency, pct, services, usage } from "@/data/admin";
import { LineChart, Meter } from "./Charts";
import { Card, Kpi, StatusChip } from "./Kit";

const hours = latency.map((_, i) => `${String(i).padStart(2, "0")}:00`);
const fmtUse = (n: number, unit: string) => (unit ? `${n} ${unit}` : n.toLocaleString("en-IN"));

export function SystemPage() {
  const degraded = services.filter((s) => s.status !== "ok");
  const avgUp = services.reduce((a, s) => a + s.uptime, 0) / services.length;
  const p95 = latency[latency.length - 1]!;
  return (
    <div>
      <SectionHead eyebrow="System" title={degraded.length ? `${degraded.length} service${degraded.length > 1 ? "s" : ""} degraded` : "All systems normal"}
        sub="Uptime over 30 days, live latency, incidents and releases" />

      <div className="gap-g grid grid-cols-2 xl:grid-cols-4">
        <Kpi i={0} label="Uptime, 30 days" value={pct(avgUp, 2)} note="across all services" />
        <Kpi i={1} label="API p95 latency" value={`${p95} ms`} goodWhenUp={false} delta={p95 / latency[0]! - 1} note="vs 24h ago" />
        <Kpi i={2} label="Error rate" value="0.08%" goodWhenUp={false} delta={-0.21} note="5xx responses" />
        <Kpi i={3} label="Open incidents" value={String(incidents.filter((x) => x.status !== "resolved").length)} note="monitoring" />
      </div>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 xl:grid-cols-3">
        {services.map((s, i) => (
          <Card key={s.id} i={i} inner="p-pad-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="type-callout font-semibold">{s.label}</p>
                <p className="type-footnote truncate text-muted-foreground">{s.note}</p>
              </div>
              <StatusChip status={s.status} />
            </div>
            <p className="type-footnote mt-4 text-muted-foreground"><span className="font-semibold text-foreground [font-feature-settings:'tnum']">{pct(s.uptime, 2)}</span> up in 30 days</p>
            <UptimeStrip seed={i} degraded={s.status !== "ok"} />
          </Card>
        ))}
      </div>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
        <Card i={1} className="lg:col-span-8" title="API latency, last 24 hours" sub="95th percentile, milliseconds">
          <LineChart data={latency} labels={hours} format={(n) => `${n} ms`} axisFormat={(n) => `${n}`} height={240} label="API p95 latency per hour, last 24 hours" />
        </Card>
        <Card i={2} className="lg:col-span-4" title="Limits" sub="This month's plan limits">
          <ul className="flex flex-col gap-4">
            {usage.map((u) => (
              <li key={u.id}>
                <div className="type-subhead mb-1.5 flex justify-between gap-3"><span>{u.label}</span><span className="text-muted-foreground [font-feature-settings:'tnum']"><span className="font-semibold text-foreground">{fmtUse(u.used, u.unit)}</span> / {fmtUse(u.cap, u.unit)}</span></div>
                <Meter value={u.used} cap={u.cap} />
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2">
        <Card i={3} title="Incidents">
          <ul className="flex flex-col gap-2">
            {incidents.map((x) => (
              <li key={x.id} className="flex items-center gap-3 rounded-[20px] bg-pane p-3">
                <span className="min-w-0 flex-1"><span className="type-callout block truncate font-medium">{x.title}</span><span className="type-footnote block text-muted-foreground">{x.started} · {x.impact}</span></span>
                <StatusChip status={x.status} />
              </li>
            ))}
          </ul>
        </Card>
        <Card i={4} title="Releases" sub="Every push to main deploys">
          <ul className="flex flex-col">
            {deploys.map((d) => (
              <li key={d.id} className="flex items-center gap-3 border-b border-[var(--hairline)] py-2.5 last:border-0">
                <GitCommitHorizontal className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1"><span className="type-callout block truncate">{d.msg}</span><span className="type-footnote block tabular-nums text-muted-foreground">{d.sha} · {d.at}</span></span>
                <span className="type-footnote inline-flex items-center gap-1.5 font-medium">
                  {d.ok ? <CircleCheck className="h-4 w-4" style={{ color: "var(--good)" }} /> : <CircleX className="h-4 w-4" style={{ color: "var(--crit)" }} />}{d.ok ? "Ready" : "Failed"}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

/** 30 thin day bars; a bad day is shorter and coloured, with a hover title. */
function UptimeStrip({ seed, degraded }: { seed: number; degraded: boolean }) {
  const bad = new Set([(seed * 7 + 3) % 30, ...(degraded ? [29] : [])]);
  return (
    <div className="admin-viz mt-3 flex h-7 items-end gap-[2px]" role="img" aria-label={`Daily uptime, last 30 days: ${bad.size} day${bad.size > 1 ? "s" : ""} with issues`}>
      {Array.from({ length: 30 }, (_, d) => (
        <span key={d} title={bad.has(d) ? `${30 - d} days ago: partial outage` : `${30 - d} days ago: no issues`}
          className="flex-1 rounded-[2px]" style={{ height: bad.has(d) ? "60%" : "100%", background: bad.has(d) ? (d === 29 ? "var(--serious)" : "var(--warn)") : "var(--good)", opacity: bad.has(d) ? 1 : 0.7 }} />
      ))}
    </div>
  );
}
