"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, History, Loader2, RotateCcw, Save } from "lucide-react";
import { loadPricing, savePricing } from "@/app/actions/pricing";
import { areaCls, fieldCls, GhostBtn, InkBtn, Label } from "@/components/portal/Forms";
import { Segmented, SectionHead, Switch } from "@/components/portal/Widgets";
import { ask } from "@/components/portal/ConfirmDialog";
import { DEFAULT_CARDS, PRICE_MAX, SITE_PLANS, YEAR_MONTHS, applyPricing, cleanEdits, type Audience, type PlanEdit, type PricingEdits } from "@/data/pricing";
import { Empty } from "./data";
import { Card, useToast } from "./Kit";

// Admin → Pricing (drizzle/0047_pricing.sql): the plan cards on /pricing, the landing page and
// Plan & billing. A new price applies to purchases from now on; what people already paid for stays.
// Limits (clients, storage, Lee answers, teammates) are not edited here: the database enforces them.

type Draft = { monthly: string; name: string; tag: string; base: string; features: string; pick: boolean };
const AUDIENCES: { id: Audience; label: string }[] = [{ id: "freelancer", label: "Freelancer plans" }, { id: "agency", label: "Agency plans" }];
const ids = (a: Audience) => SITE_PLANS[a].map((p) => p.id);
const rs = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function draftsFrom(edits: PricingEdits): Record<string, Draft> {
  return Object.fromEntries(Object.entries(DEFAULT_CARDS).map(([id, d]) => {
    const e: PlanEdit = edits[id] ?? {};
    return [id, { monthly: String(e.monthly ?? d.monthly), name: e.name ?? d.name, tag: e.tag ?? d.tag, base: e.base ?? d.base ?? "", features: (e.features ?? d.features).join("\n"), pick: e.pick ?? d.pick }];
  }));
}
function editsFrom(drafts: Record<string, Draft>): PricingEdits {
  return cleanEdits(Object.fromEntries(Object.entries(drafts).map(([id, d]) => [id, {
    monthly: Number(d.monthly), name: d.name, tag: d.tag, base: d.base, features: d.features.split("\n"), pick: d.pick,
  }])));
}
/** Why a card can't be saved, if it can't. */
function problem(id: string, d: Draft) {
  const n = Number(d.monthly);
  if (id !== "starter" && (d.monthly.trim() === "" || !Number.isInteger(n) || n < 0 || n > PRICE_MAX)) return "Type a price in whole rupees (0 makes it free).";
  if (!d.name.trim()) return "Give the plan a name.";
  if (d.name.trim().length > 30) return "Names up to 30 letters.";
  if (d.tag.length > 60 || d.base.length > 60) return "Short lines up to 60 letters.";
  const f = d.features.split("\n").map((x) => x.trim()).filter(Boolean);
  if (!f.length) return "Add at least one feature.";
  if (f.length > 12 || f.some((x) => x.length > 80)) return "Up to 12 features, 80 letters each.";
  return null;
}

export function PricingPage() {
  const [state, setState] = useState<Awaited<ReturnType<typeof loadPricing>> | undefined>(undefined);
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() => draftsFrom({}));
  const [who, setWho] = useState<Audience>("freelancer");
  const [busy, setBusy] = useState(false);
  const [toast, say] = useToast();
  const load = async () => {
    const s = await loadPricing();
    setState(s);
    if (s) setDrafts(draftsFrom(s.edits));
  };
  useEffect(() => { void load(); }, []);

  const saved = state?.edits ?? {};
  const next = useMemo(() => editsFrom(drafts), [drafts]);
  const changed = JSON.stringify(next) !== JSON.stringify(saved);
  const problems = Object.entries(drafts).map(([id, d]) => [id, problem(id, d)] as const).filter(([, p]) => p);
  const set = (id: string, patch: Partial<Draft>) => setDrafts((x) => ({ ...x, [id]: { ...x[id]!, ...patch } }));
  // One "Most picked" card per audience.
  const pickOne = (a: Audience, id: string, on: boolean) => setDrafts((x) => {
    const out = { ...x };
    for (const k of ids(a)) out[k] = { ...out[k]!, pick: on && k === id };
    return out;
  });

  const save = async () => {
    if (problems.length) return say(problems[0]![1]!);
    const prices = Object.keys(DEFAULT_CARDS).filter((id) => (next[id]?.monthly ?? DEFAULT_CARDS[id]!.monthly) !== (saved[id]?.monthly ?? DEFAULT_CARDS[id]!.monthly));
    const body = prices.length
      ? `New prices: ${prices.map((id) => `${drafts[id]!.name} ${Number(drafts[id]!.monthly) ? `${rs(Number(drafts[id]!.monthly))}/month` : "free (₹0)"}`).join(", ")}. They apply to purchases from now on; what people already paid for stays as it is.`
      : "The cards change on the website and in Plan & billing within a minute.";
    if (!(await ask({ title: "Publish these cards?", body, confirm: "Publish" }))) return;
    setBusy(true);
    const r = await savePricing(next).catch(() => ({ error: "Couldn't save the prices. Try again." }));
    setBusy(false);
    if ("error" in r) return say(r.error);
    applyPricing(r.edits);
    say("Published");
    void load();
  };

  const head = <SectionHead eyebrow="Founder" title="Pricing" sub="The plan cards on the website and in Plan & billing. Changes go live within a minute, no deploy needed." />;
  if (state === null) return <div>{head}<Empty title="Prices can't be read yet">Apply migration 0047 (bun run db:migrate), then reload.</Empty></div>;

  return (
    <div>
      {head}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented id="pricing-audience" size="sm" value={who} onChange={setWho} items={AUDIENCES} />
        <div className="flex flex-wrap gap-2">
          <GhostBtn disabled={!Object.keys(next).length} onClick={() => setDrafts(draftsFrom({}))}><RotateCcw className="h-4 w-4" />Original cards</GhostBtn>
          <GhostBtn disabled={!changed || busy} onClick={() => setDrafts(draftsFrom(saved))}>Undo changes</GhostBtn>
          <InkBtn disabled={!changed || busy || state === undefined} onClick={() => void save()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Publish</InkBtn>
        </div>
      </div>
      {changed && <p className="type-footnote mb-4 rounded-[12px] bg-primary/10 px-4 py-2.5">You have changes that aren't live yet. Press Publish to put them on the website.</p>}

      <div className="gap-g grid grid-cols-[minmax(0,1fr)] lg:grid-cols-3">
        {SITE_PLANS[who].map((p, i) => {
          const d = drafts[p.id]!, def = DEFAULT_CARDS[p.id]!, err = problem(p.id, d), n = Number(d.monthly);
          return (
            <Card key={p.id} i={i} title={d.name || def.name} sub={p.id === "starter" ? "Free plan" : `Default ${rs(def.monthly)} a month`}
              right={d.pick ? <span className="type-footnote rounded-full bg-ink px-2.5 py-1 font-semibold text-ink-foreground">Most picked</span> : null}>
              <div className="space-y-4">
                {p.id !== "starter" && (
                  <Label label="Price a month (₹)" hint={d.monthly.trim() === "" ? undefined : n > 0 ? `Yearly: ${rs(n * YEAR_MONTHS)} (${YEAR_MONTHS} months)` : "₹0: people get this plan by tapping, no payment and no Razorpay."}>
                    <input className={fieldCls} inputMode="numeric" value={d.monthly} onChange={(e) => set(p.id, { monthly: e.target.value.replace(/\D/g, "").slice(0, 6) })} />
                  </Label>
                )}
                <Label label="Name"><input className={fieldCls} value={d.name} maxLength={30} onChange={(e) => set(p.id, { name: e.target.value })} /></Label>
                <Label label="Short line"><input className={fieldCls} value={d.tag} maxLength={60} onChange={(e) => set(p.id, { tag: e.target.value })} /></Label>
                <Label label="Above the list (optional)"><input className={fieldCls} value={d.base} maxLength={60} onChange={(e) => set(p.id, { base: e.target.value })} placeholder="Everything in Starter, plus" /></Label>
                <Label label="Features" hint="One per line. List only what the app really does."><textarea className={areaCls} rows={6} value={d.features} onChange={(e) => set(p.id, { features: e.target.value })} /></Label>
                <div className="flex items-center justify-between gap-3">
                  <span className="type-callout">Show as “Most picked”</span>
                  <Switch label={`Most picked: ${d.name}`} on={d.pick} onChange={(on) => pickOne(who, p.id, on)} />
                </div>
                {err && <p role="alert" className="type-footnote text-destructive">{err}</p>}
              </div>
            </Card>
          );
        })}
      </div>

      <p className="type-footnote mt-4 text-muted-foreground">
        Limits (clients, projects, teammates, storage, Lee answers) and the comparison table aren't changed here: the database enforces the limits, so they change with a code update. Prices are whole rupees{" "}
        with nothing added on top while Quicklee has no GSTIN. A yearly plan costs {YEAR_MONTHS} months. A plan at ₹0 starts with one tap and runs for the month or year like a paid one.
      </p>

      {!!state?.log.length && (
        <div className="mt-[var(--gap)]">
          <Card i={4} title="Earlier versions" sub="Load one into the cards above, then Publish to put it back.">
            <ul className="divide-y divide-[var(--hairline)]">
              {state.log.map((l, i) => {
                const prices = Object.entries(l.plans).filter(([, e]) => e?.monthly !== undefined).map(([id, e]) => `${DEFAULT_CARDS[id] ? (e?.name ?? DEFAULT_CARDS[id]!.name) : id} ${rs(e!.monthly!)}`);
                return (
                  <li key={l.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="type-callout font-medium">{when(l.at)}{i === 0 ? " · live now" : ""}</p>
                      <p className="type-footnote truncate text-muted-foreground">{Object.keys(l.plans).length ? (prices.length ? prices.join(", ") : "Words changed, default prices") : "Original cards"}</p>
                    </div>
                    {i === 0 ? <Check className="h-4 w-4 text-primary" /> : <GhostBtn onClick={() => { setDrafts(draftsFrom(l.plans)); say("Loaded. Press Publish to put it back."); }}><History className="h-4 w-4" />Load</GhostBtn>}
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      )}
      {toast}
    </div>
  );
}
