"use client";

import { useState } from "react";
import { ChevronUp } from "lucide-react";
import { HoldButton, SectionHead, Segmented } from "@/components/portal/Widgets";
import { accountRequests, featureRequests, inrFull, inrShort, requestKind, requestWeight, workspaces, type AccountRequest, type FeatureRequest, type FeatureStatus } from "@/data/admin";
import { Card, StatusChip, useToast } from "./Kit";

const steps: { id: FeatureStatus; label: string }[] = [
  { id: "review", label: "In review" }, { id: "planned", label: "Planned" }, { id: "building", label: "Building" }, { id: "shipped", label: "Shipped" },
];

export function RequestsPage() {
  const [tab, setTab] = useState<"features" | "account">("account");
  return (
    <div>
      <SectionHead eyebrow="Requests" title={tab === "account" ? "Account requests" : "Feature requests"}
        sub={tab === "account" ? "Refunds, plan changes, GST fixes and exports waiting for you" : "What customers ask for, and how much revenue is asking"}
        right={<Segmented id="req-tab" value={tab} onChange={setTab} items={[{ id: "account", label: `Account ${accountRequests.length}` }, { id: "features", label: "Features" }]} />} />
      {tab === "account" ? <AccountRequests /> : <Features />}
    </div>
  );
}

/* ---------- Feature requests ---------- */

function Features() {
  const [rank, setRank] = useState<"revenue" | "votes">("revenue");
  const [list, setList] = useState(featureRequests);
  const weighted = list.map((r) => ({ r, weight: requestWeight(r, workspaces) }));
  const sorted = [...weighted].sort((a, b) => (rank === "votes" ? b.r.votes - a.r.votes : b.weight - a.weight));
  const maxW = Math.max(...weighted.map((x) => x.weight)) || 1;
  const advance = (id: string, to: FeatureStatus) => setList((l) => l.map((r) => (r.id === id ? { ...r, status: to } : r)));
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="type-subhead max-w-[68ch] text-muted-foreground">Votes count people; <span className="font-semibold text-foreground">MRR asking</span> adds up what the workspaces behind a request pay each month.</p>
        <Segmented id="req-rank" size="sm" value={rank} onChange={setRank} items={[{ id: "revenue", label: "By MRR asking" }, { id: "votes", label: "By votes" }]} />
      </div>
      <ol key={rank} className="gap-g grid grid-cols-[minmax(0,1fr)] xl:grid-cols-2">
        {sorted.map(({ r, weight }, i) => <Feature key={r.id} r={r} weight={weight} share={weight / maxW} rank={i + 1} i={i} onMove={(to) => advance(r.id, to)} />)}
      </ol>
    </>
  );
}

function Feature({ r, weight, share, rank, i, onMove }: { r: FeatureRequest; weight: number; share: number; rank: number; i: number; onMove: (to: FeatureStatus) => void }) {
  const at = steps.findIndex((s) => s.id === r.status);
  return (
    <li>
      <Card i={i} inner="p-pad-sm" className="h-full">
        <div className="flex items-start gap-4">
          <span className="flex w-12 shrink-0 flex-col items-center rounded-[16px] bg-pane py-2">
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
            <span className="type-callout font-semibold [font-feature-settings:'tnum']">{r.votes}</span>
          </span>
          <div className="min-w-0 flex-1">
            <p className="type-footnote text-muted-foreground">#{rank} · {r.tag}</p>
            <h3 className="type-callout mt-0.5 font-semibold">{r.title}</h3>
            <p className="type-subhead mt-1 text-muted-foreground">{r.detail}</p>
          </div>
        </div>
        <div className="mt-4">
          <div className="type-footnote mb-1.5 flex justify-between text-muted-foreground"><span>MRR asking</span><span className="font-semibold text-foreground [font-feature-settings:'tnum']">{inrFull(weight)} · {r.voters.length} paying</span></div>
          <span className="block h-2 overflow-hidden rounded-full bg-pane"><span className="block h-full rounded-full" style={{ width: `${share * 100}%`, background: "var(--s1)" }} /></span>
        </div>
        {/* Status: tap a step to move the request there. */}
        <div role="radiogroup" aria-label={`Status of ${r.title}`} className="mt-4 grid grid-cols-4 gap-1">
          {steps.map((s, k) => (
            <button key={s.id} type="button" role="radio" aria-checked={k === at} onClick={() => onMove(s.id)}
              className={`type-footnote flex flex-col gap-1.5 rounded-[10px] px-1 py-1.5 text-left transition-colors hover:bg-pane ${k === at ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
              <span className={`h-1 rounded-full ${k <= at ? "bg-ink" : "bg-foreground/10"}`} />
              <span className="truncate px-0.5">{s.label}</span>
            </button>
          ))}
        </div>
      </Card>
    </li>
  );
}

/* ---------- Account requests ---------- */

function AccountRequests() {
  const [pending, setPending] = useState(accountRequests);
  const [done, setDone] = useState<(AccountRequest & { outcome: "done" | "declined" })[]>([]);
  const [toast, say] = useToast();
  const finish = (r: AccountRequest, outcome: "done" | "declined") => {
    setPending((l) => l.filter((x) => x.id !== r.id));
    setDone((d) => [{ ...r, outcome }, ...d]);
    say(outcome === "declined" ? `Declined · ${r.workspace} notified` : `${requestKind[r.kind].label} done for ${r.workspace}`);
  };
  return (
    <div className="gap-g grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
      <div className="flex min-w-0 flex-col gap-3 lg:col-span-8">
        {pending.length === 0 && <Card inner="p-pad"><p className="type-subhead grid min-h-[140px] place-items-center text-muted-foreground">Inbox zero. Nothing is waiting on you.</p></Card>}
        {pending.map((r, i) => {
          const risky = r.kind === "refund" || r.kind === "delete";
          return (
            <Card key={r.id} i={i} inner="p-pad-sm">
              <div className="flex flex-wrap items-center gap-4">
                <div className="min-w-[min(100%,260px)] flex-1">
                  <p className="type-footnote text-muted-foreground"><span className="font-semibold text-foreground">{requestKind[r.kind].label}</span> · {r.at}</p>
                  <p className="type-callout mt-0.5 font-semibold">{r.workspace}{r.amount !== undefined && <span className="ml-2 font-medium text-muted-foreground [font-feature-settings:'tnum']">{r.amount < 0 ? `−${inrShort(-r.amount)} MRR` : r.kind === "refund" ? inrFull(r.amount) : `+${inrShort(r.amount)} MRR`}</span>}</p>
                  <p className="type-subhead mt-1 text-muted-foreground">{r.note}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button type="button" onClick={() => finish(r, "declined")} className="gloss-btn type-subhead h-10 rounded-full px-4 font-medium">Decline</button>
                  {risky
                    ? <HoldButton label={`Hold to ${requestKind[r.kind].verb.toLowerCase()}`} doneLabel="Done" done={false} onDone={() => finish(r, "done")} className="h-10" />
                    : <button type="button" onClick={() => finish(r, "done")} className="type-subhead h-10 rounded-full bg-ink px-4 font-medium text-ink-foreground">{requestKind[r.kind].verb}</button>}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
      <Card i={2} className="lg:col-span-4" title="Handled today" sub={done.length ? `${done.length} closed` : "Requests you close show up here"}>
        <ul className="flex flex-col">
          {done.map((r) => (
            <li key={r.id} className="rise-in flex items-center gap-3 border-b border-[var(--hairline)] py-2.5 last:border-0">
              <span className="min-w-0 flex-1"><span className="type-callout block truncate font-medium">{r.workspace}</span><span className="type-footnote block text-muted-foreground">{requestKind[r.kind].label}</span></span>
              <StatusChip status={r.outcome === "done" ? "resolved" : "refunded"} label={r.outcome === "done" ? "Done" : "Declined"} />
            </li>
          ))}
        </ul>
      </Card>
      {toast}
    </div>
  );
}
