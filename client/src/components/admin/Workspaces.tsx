"use client";

import { AnimatePresence } from "framer-motion";
import { useMemo, useState } from "react";
import { Briefcase, Mail } from "lucide-react";
import { GhostBtn, Modal } from "@/components/portal/Forms";
import { SearchBox } from "@/components/portal/SearchBox";
import { SectionHead, Segmented } from "@/components/portal/Widgets";
import { ago, healthBand, healthScore, inrFull, inrShort, workspaceKind, type Workspace } from "@/data/admin";
import { Ring } from "./Charts";
import { useFounder } from "./data";
import { Card, StatusChip } from "./Kit";

type Filter = "all" | "agency" | "freelancer" | "risk";
type Sort = "new" | "health" | "gmv";
const bandColor = { healthy: "var(--good)", watch: "var(--warn)", risk: "var(--crit)" } as const;
const joined = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function WorkspacesPage() {
  const { overview } = useFounder();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("new");
  const [open, setOpen] = useState<Workspace | null>(null);
  const scored = useMemo(() => overview.workspaces.map((w) => ({ w, score: healthScore(w, overview.measuredSince) })), [overview]);
  const bands = { healthy: 0, watch: 0, risk: 0 };
  scored.forEach((s) => { bands[healthBand(s.score)] += 1; });
  const share = (n: number) => (scored.length ? n / scored.length : 0);
  const list = scored
    .filter(({ w, score }) => filter === "all" || (filter === "risk" ? healthBand(score) === "risk" : workspaceKind(w) === filter))
    .filter(({ w }) => !q.trim() || `${w.studio} ${w.owner} ${w.email}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (sort === "health" ? a.score - b.score : sort === "gmv" ? b.w.gmv - a.w.gmv : Date.parse(b.w.joined) - Date.parse(a.w.joined)));

  return (
    <div>
      <SectionHead eyebrow="Workspaces" title="Customers" sub="Every freelancer and agency on Quicklee, with a health score from the last 30 days"
        right={<SearchBox className="w-[min(320px,80vw)]" value={q} onChange={setQ} label="Search workspaces" placeholder="Search name or email" suggestions={scored.map(({ w }) => ({ label: w.studio, hint: w.owner }))} />} />

      <div className="gap-g grid grid-cols-[minmax(0,1fr)] md:grid-cols-3">
        {(["healthy", "watch", "risk"] as const).map((b, i) => (
          <Card key={b} i={i} inner="p-pad-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <StatusChip status={b} />
                <p className="t-num mt-2 font-semibold">{bands[b]}</p>
                <p className="type-footnote text-muted-foreground">{b === "healthy" ? "Using Quicklee often" : b === "watch" ? "Using it now and then" : "Barely using it"}</p>
              </div>
              <Ring value={share(bands[b])} size={56} stroke={5} color={bandColor[b]} label={`${Math.round(share(bands[b]) * 100)}% of workspaces`}>
                <span className="type-footnote font-semibold">{Math.round(share(bands[b]) * 100)}%</span>
              </Ring>
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-[var(--gap)] flex flex-wrap items-center justify-between gap-3">
        <Segmented id="ws-filter" value={filter} onChange={setFilter} items={[
          { id: "all", label: "All" }, { id: "agency", label: "Agencies" }, { id: "freelancer", label: "Freelancers" }, { id: "risk", label: `At risk ${bands.risk}` },
        ]} />
        <Segmented id="ws-sort" size="sm" value={sort} onChange={setSort} items={[{ id: "new", label: "Newest" }, { id: "health", label: "Riskiest first" }, { id: "gmv", label: "By money recorded" }]} />
      </div>

      <div key={`${filter}-${sort}`} className="gap-g mt-4 grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 xl:grid-cols-3 min-[2000px]:grid-cols-4">
        {list.map(({ w, score }, i) => (
          <div key={w.id} className="group relative">
            <Card i={i} inner="p-pad-sm" className="h-full transition-transform group-hover:-translate-y-0.5">
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-pane text-[15px] font-semibold">{w.studio[0]}</span>
                <span className="min-w-0 flex-1">
                  <span className="type-callout block truncate font-semibold">{w.studio}</span>
                  <span className="type-footnote block truncate text-muted-foreground">{w.owner}</span>
                </span>
                <Ring value={score / 100} color={bandColor[healthBand(score)]} label={`Health ${score} of 100`}><span className="type-footnote font-semibold">{score}</span></Ring>
              </div>
              <div className="type-footnote mt-4 flex justify-between gap-2 text-muted-foreground">
                <span>{workspaceKind(w) === "agency" ? `${w.seats} seats` : "Freelancer"}</span>
                <span suppressHydrationWarning>Active {ago(w.lastActive)}</span>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2">
                <div className="rounded-[16px] bg-pane px-3 py-2"><dt className="type-footnote text-muted-foreground">Invoices, 30d</dt><dd className="type-callout font-semibold [font-feature-settings:'tnum']">{w.invoices}</dd></div>
                <div className="rounded-[16px] bg-pane px-3 py-2"><dt className="type-footnote text-muted-foreground">Recorded, 30d</dt><dd className="type-callout font-semibold [font-feature-settings:'tnum']">{inrShort(w.gmv)}</dd></div>
              </dl>
            </Card>
            <button type="button" onClick={() => setOpen(w)} aria-label={`Open ${w.studio}`} className="absolute inset-0 rounded-[34px] outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
          </div>
        ))}
        {!list.length && <p className="type-subhead col-span-full grid min-h-[160px] place-items-center text-muted-foreground">{scored.length ? "No workspaces match." : "No one has signed up yet."}</p>}
      </div>

      <AnimatePresence>{open && <Detail w={open} score={healthScore(open, overview.measuredSince)} onClose={() => setOpen(null)} />}</AnimatePresence>
    </div>
  );
}

function Detail({ w, score, onClose }: { w: Workspace; score: number; onClose: () => void }) {
  const rows: [string, string][] = [
    ["Owner", `${w.owner} · ${w.email}`], ["Type", workspaceKind(w) === "agency" ? `Agency · ${w.seats} seats` : "Freelancer"], ["Signed up", joined(w.joined)],
    ["Active days, 30d", String(w.activeDays)], ["Clients", String(w.clients)], ["Projects", String(w.projects)], ["Invoices sent, 30d", String(w.invoices)],
    ["Client portals opened, 30d", String(w.portalDevices)], ["Recorded as received, 30d", inrFull(w.gmv)], ["Open requests", String(w.tickets)],
  ];
  return (
    <Modal label={w.studio} title={w.studio} sub={`Health ${score}/100`} icon={<Briefcase />} size="md" onClose={onClose}
      footer={<GhostBtn onClick={() => { window.location.href = `mailto:${w.email}`; }}><Mail className="h-4 w-4" />Email owner</GhostBtn>}>
      <div className="admin-viz">
        <dl className="type-subhead">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 border-b border-[var(--hairline)] py-2.5 last:border-0">
              <dt className="text-muted-foreground">{k}</dt><dd className="truncate text-right font-medium [font-feature-settings:'tnum']">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Modal>
  );
}
