"use client";

import { AnimatePresence } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { Briefcase, Gift, Loader2, Mail } from "lucide-react";
import { Chips, GhostBtn, InkBtn, Label, Modal, fieldCls } from "@/components/portal/Forms";
import { endGift, givePlan, loadWorkspacePlan, resetOwnerTwoFactor, type WorkspacePlan } from "@/app/actions/founder";
import { planOf } from "@/data/billing";
import { SearchBox } from "@/components/portal/SearchBox";
import { SectionHead, Segmented } from "@/components/portal/Widgets";
import { ago, healthBand, healthScore, inrFull, inrShort, workspaceKind, type Workspace } from "@/data/admin";
import { Ring } from "./Charts";
import { useFounder } from "./data";
import { Card, StatusChip } from "./Kit";
import { ask } from "@/components/portal/ConfirmDialog";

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
      footer={<><TurnOffTwoFactor email={w.email} /><GhostBtn onClick={() => { window.location.href = `mailto:${w.email}`; }}><Mail className="h-4 w-4" />Email owner</GhostBtn></>}>
      <div className="admin-viz">
        <dl className="type-subhead">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 border-b border-[var(--hairline)] py-2.5 last:border-0">
              <dt className="text-muted-foreground">{k}</dt><dd className="truncate text-right font-medium [font-feature-settings:'tnum']">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <GivePlan workspace={w.id} studio={w.studio} />
    </Modal>
  );
}

/** For an owner who lost their phone. Only after checking it's really them. */
function TurnOffTwoFactor({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | string>("idle");
  async function go() {
    const sure = await ask({ title: "Turn off 2FA for this owner?", body: `Only do this once ${email} has written to support from that address. Every authenticator app on the account is removed, so signing in needs only the password until they turn it on again.`, confirm: "Turn off 2FA", danger: true });
    if (!sure) return;
    setState("busy");
    const r = await resetOwnerTwoFactor(email);
    setState(r.ok ? "done" : r.error ?? "Couldn't turn 2FA off.");
  }
  return (
    <span className="mr-auto flex items-center gap-2">
      <GhostBtn disabled={state === "busy" || state === "done"} onClick={() => void go()}>{state === "done" ? "2FA turned off" : state === "busy" ? "Please wait…" : "Turn off 2FA"}</GhostBtn>
      {state !== "idle" && state !== "busy" && state !== "done" && <span role="alert" className="type-footnote text-destructive">{state}</span>}
    </span>
  );
}

const GIFT_PLANS = ["pro", "pro-plus", "studio", "agency", "scale"] as const;
type GiftPlan = (typeof GIFT_PLANS)[number];
const LENGTHS = [{ id: 30, label: "1 month" }, { id: 90, label: "3 months" }, { id: 180, label: "6 months" }, { id: 365, label: "1 year" }] as const;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** Admin → Workspaces → a workspace → Give a plan (free, for a set time; app.founder_give_plan). */
function GivePlan({ workspace, studio }: { workspace: string; studio: string }) {
  const [now, setNow] = useState<WorkspacePlan | null | undefined>(undefined);
  const [plan, setPlan] = useState<GiftPlan>("pro");
  const [days, setDays] = useState<number>(30);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { let live = true; loadWorkspacePlan(workspace).then((p) => { if (live) setNow(p); }); return () => { live = false; }; }, [workspace]);

  const give = async () => {
    setBusy(true); setMsg(null);
    const r = await givePlan({ workspace, plan, days, ...(note.trim() ? { note: note.trim() } : {}) }).catch(() => ({ ok: false as const, error: "Couldn't give the plan. Try again." }));
    setBusy(false);
    if (r.ok) { setNow(r.plan); setNote(""); setMsg(`${studio} now has ${planOf(plan).name} until ${r.plan.ends ? day(r.plan.ends) : "later"}.`); }
    else setMsg(r.error);
  };
  const end = async () => {
    if (!now?.id) return;
    setBusy(true); setMsg(null);
    const ok = await endGift(now.id).catch(() => false);
    const fresh = ok ? await loadWorkspacePlan(workspace).catch(() => null) : null;
    setBusy(false);
    if (ok) { setNow(fresh); setMsg("Gift ended."); } else setMsg("Couldn't end the gift. Try again.");
  };

  return (
    <section className="mt-5 rounded-[20px] bg-pane p-4" aria-label="Give a plan">
      <div className="flex items-center justify-between gap-3">
        <p className="type-callout flex items-center gap-2 font-semibold"><Gift className="h-4 w-4" />Give a plan</p>
        <span className="type-footnote text-muted-foreground">
          {now === undefined ? "Loading…" : now === null ? "Plan unknown" : now.plan === "starter" ? "Now on Starter (free)"
            : `Now on ${planOf(now.plan).name}${now.gift ? " (gift)" : ""}${now.ends ? ` until ${day(now.ends)}` : ""}`}
        </span>
      </div>
      <p className="type-footnote mt-1 text-muted-foreground">Free, for a set time. Not a payment: nothing goes through Razorpay and it isn&apos;t counted as revenue. When it ends they go back to Starter. A new gift replaces one still running.</p>
      <div className="mt-3 space-y-3">
        <Chips<GiftPlan> items={GIFT_PLANS.map((id) => ({ id, label: planOf(id).name }))} value={plan} onChange={setPlan} />
        <Chips<string> items={LENGTHS.map((l) => ({ id: String(l.id), label: l.label }))} value={String(days)} onChange={(v) => setDays(Number(v))} />
        <Label label="Note (only founders see it)">
          <input className={fieldCls} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Testing account, early user" />
        </Label>
        <div className="flex flex-wrap items-center gap-2">
          <InkBtn disabled={busy || now === undefined} onClick={give}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />}Give {planOf(plan).name} for {LENGTHS.find((l) => l.id === days)?.label}</InkBtn>
          {now?.gift && <GhostBtn disabled={busy} onClick={end}>End gift now</GhostBtn>}
        </div>
        {msg && <p role="status" className="type-footnote">{msg}</p>}
      </div>
    </section>
  );
}
