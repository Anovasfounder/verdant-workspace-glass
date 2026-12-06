"use client";

import { AnimatePresence } from "framer-motion";
import { useMemo, useState } from "react";
import { Briefcase, CalendarPlus, Gift, Mail, Search } from "lucide-react";
import { SectionHead, Segmented } from "@/components/portal/Widgets";
import { GhostBtn, InkBtn, Modal } from "@/components/portal/Forms";
import { healthBand, healthScore, inrFull, inrShort, workspaces, type Workspace } from "@/data/admin";
import { Ring } from "./Charts";
import { Card, PlanTag, StatusChip, useToast } from "./Kit";

type Filter = "all" | "agency" | "freelancer" | "risk" | "trial";
type Sort = "mrr" | "health" | "gmv";
const bandColor = { healthy: "var(--good)", watch: "var(--warn)", risk: "var(--crit)" } as const;

export function WorkspacesPage() {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("mrr");
  const [open, setOpen] = useState<Workspace | null>(null);
  const [toast, say] = useToast();
  const scored = useMemo(() => workspaces.map((w) => ({ w, score: healthScore(w) })), []);
  const bands = { healthy: 0, watch: 0, risk: 0 };
  scored.forEach((s) => { bands[healthBand(s.score)] += 1; });
  const atRiskMrr = scored.filter((s) => healthBand(s.score) === "risk").reduce((a, s) => a + s.w.mrr, 0);
  const list = scored
    .filter(({ w, score }) => filter === "all" || (filter === "risk" ? healthBand(score) === "risk" : filter === "trial" ? w.plan === "trial" : w.kind === filter))
    .filter(({ w }) => !q.trim() || `${w.name} ${w.owner} ${w.email} ${w.city}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (sort === "health" ? a.score - b.score : sort === "gmv" ? b.w.gmv - a.w.gmv : b.w.mrr - a.w.mrr));

  return (
    <div>
      <SectionHead eyebrow="Workspaces" title="Customers" sub="Every freelancer and agency on Quicklee, with a health score from the last 30 days"
        right={<label className="capsule flex h-10 w-[min(320px,80vw)] items-center gap-2 rounded-full px-4">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, city" aria-label="Search workspaces" className="type-subhead min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground" />
        </label>} />

      <div className="gap-g grid grid-cols-[minmax(0,1fr)] md:grid-cols-3">
        {(["healthy", "watch", "risk"] as const).map((b, i) => (
          <Card key={b} i={i} inner="p-pad-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <StatusChip status={b} />
                <p className="t-num mt-2 font-semibold">{bands[b]}</p>
                <p className="type-footnote text-muted-foreground">{b === "healthy" ? "Used Quicklee most days" : b === "watch" ? "Slipping: fewer invoices and logins" : `${inrFull(atRiskMrr)} MRR likely to churn`}</p>
              </div>
              <Ring value={bands[b] / scored.length} size={56} stroke={5} color={bandColor[b]} label={`${Math.round((bands[b] / scored.length) * 100)}% of workspaces`}>
                <span className="type-footnote font-semibold">{Math.round((bands[b] / scored.length) * 100)}%</span>
              </Ring>
            </div>
          </Card>
        ))}
      </div>

      <div className="mt-[var(--gap)] flex flex-wrap items-center justify-between gap-3">
        <Segmented id="ws-filter" value={filter} onChange={setFilter} items={[
          { id: "all", label: "All" }, { id: "agency", label: "Agencies" }, { id: "freelancer", label: "Freelancers" }, { id: "risk", label: `At risk ${bands.risk}` }, { id: "trial", label: "Trials" },
        ]} />
        <Segmented id="ws-sort" size="sm" value={sort} onChange={setSort} items={[{ id: "mrr", label: "By MRR" }, { id: "health", label: "Riskiest first" }, { id: "gmv", label: "By money processed" }]} />
      </div>

      <div key={`${filter}-${sort}`} className="gap-g mt-4 grid grid-cols-[minmax(0,1fr)] sm:grid-cols-2 xl:grid-cols-3 min-[2000px]:grid-cols-4">
        {list.map(({ w, score }, i) => (
          <div key={w.id} className="group relative">
            <Card i={i} inner="p-pad-sm" className="h-full transition-transform group-hover:-translate-y-0.5">
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-pane text-[15px] font-semibold">{w.name[0]}</span>
                <span className="min-w-0 flex-1">
                  <span className="type-callout block truncate font-semibold">{w.name}</span>
                  <span className="type-footnote block truncate text-muted-foreground">{w.owner} · {w.city}</span>
                </span>
                <Ring value={score / 100} color={bandColor[healthBand(score)]} label={`Health ${score} of 100`}><span className="type-footnote font-semibold">{score}</span></Ring>
              </div>
              <div className="mt-4 flex items-center gap-2">
                <PlanTag plan={w.plan} />
                <span className="type-footnote text-muted-foreground">{w.kind === "agency" ? `${w.seats} seats` : "Freelancer"}</span>
                <span className="type-footnote ml-auto text-muted-foreground">Active {w.lastActive}</span>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-[16px] bg-pane px-3 py-2"><dt className="type-footnote text-muted-foreground">MRR</dt><dd className="type-callout font-semibold [font-feature-settings:'tnum']">{w.mrr ? inrFull(w.mrr) : "—"}</dd></div>
                <div className="rounded-[16px] bg-pane px-3 py-2"><dt className="type-footnote text-muted-foreground">Processed, 30d</dt><dd className="type-callout font-semibold [font-feature-settings:'tnum']">{inrShort(w.gmv)}</dd></div>
              </dl>
            </Card>
            <button type="button" onClick={() => setOpen(w)} aria-label={`Open ${w.name}`} className="absolute inset-0 rounded-[34px] outline-none focus-visible:ring-2 focus-visible:ring-primary/40" />
          </div>
        ))}
        {!list.length && <p className="type-subhead col-span-full grid min-h-[160px] place-items-center text-muted-foreground">No workspaces match.</p>}
      </div>

      <AnimatePresence>{open && <Detail w={open} onClose={() => setOpen(null)} onAct={(m) => { say(m); setOpen(null); }} />}</AnimatePresence>
      {toast}
    </div>
  );
}

function Detail({ w, onClose, onAct }: { w: Workspace; onClose: () => void; onAct: (msg: string) => void }) {
  const score = healthScore(w);
  const rows: [string, string][] = [
    ["Owner", `${w.owner} · ${w.email}`], ["Type", w.kind === "agency" ? `Agency · ${w.seats} seats` : "Freelancer"], ["City", w.city], ["Customer since", w.joined],
    ["Active days, 30d", `${w.activeDays} of 30`], ["Invoices sent, 30d", String(w.invoices)], ["Client portal logins, 30d", String(w.portalLogins)],
    ["Money processed, 30d", inrFull(w.gmv)], ["Open queries", String(w.tickets)], ["MRR", w.mrr ? inrFull(w.mrr) : "None yet"],
  ];
  return (
    <Modal label={w.name} title={w.name} sub={`${w.plan === "trial" ? "Trial" : w.plan === "free" ? "Free" : "Paying"} · health ${score}/100`} icon={<Briefcase />} size="md" onClose={onClose}
      footer={<>
        <GhostBtn onClick={() => { window.location.href = `mailto:${w.email}`; }}><Mail className="h-4 w-4" />Email owner</GhostBtn>
        <span className="flex-1" />
        {w.plan === "trial"
          ? <InkBtn onClick={() => onAct(`Trial extended 7 days for ${w.name}`)}><CalendarPlus className="h-4 w-4" />Extend trial</InkBtn>
          : <InkBtn onClick={() => onAct(`One free month credited to ${w.name}`)}><Gift className="h-4 w-4" />Credit a month</InkBtn>}
      </>}>
      <div className="admin-viz">
        <div className="mb-5 flex items-center gap-4 rounded-[16px] bg-pane p-4">
          <Ring value={score / 100} size={64} stroke={6} color={bandColor[healthBand(score)]} label={`Health ${score} of 100`}><span className="type-headline">{score}</span></Ring>
          <div className="min-w-0">
            <StatusChip status={healthBand(score)} />
            <p className="type-subhead mt-1.5 text-muted-foreground">
              {healthBand(score) === "risk" ? "Barely used this month. Reach out before the next renewal." : healthBand(score) === "watch" ? "Using Quicklee less than before. A check-in could help." : "Uses Quicklee most days. A good candidate for a review or referral."}
            </p>
          </div>
        </div>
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
