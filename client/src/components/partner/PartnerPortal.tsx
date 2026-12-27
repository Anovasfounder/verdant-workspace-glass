"use client";

import { useEffect, useState } from "react";
import { Banknote, Copy, Link2, Loader2, LogOut, Mail, Share2, Wallet } from "lucide-react";
import { partnerLeaveAction, partnerPayoutAction, partnerViewAction } from "@/app/actions/partner";
import { Card, Kpi, useToast } from "@/components/admin/Kit";
import { Chips, fieldCls, GhostBtn, InkBtn, Label } from "@/components/portal/Forms";
import { SectionHead } from "@/components/portal/Widgets";
import { HOLD_DAYS, MIN_PAYOUT, methodLabel, rupeesOf } from "@/data/coupons";
import { planOf } from "@/data/billing";
import { copyText } from "@/lib/copy";
import type { PartnerView } from "@/server/affiliates";

// The affiliate's one-page portal (/partner): their referral link, what they've earned, and
// withdrawals. Customers are never named here, only the plan and the amount.

const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const pill = "type-footnote inline-flex shrink-0 items-center rounded-full px-2.5 py-1 font-medium";
const payoutLook = { requested: { label: "Waiting", cls: "tag tag-sky" }, paid: { label: "Paid", cls: "capsule-done" }, rejected: { label: "Not paid", cls: "tag tag-rose" } } as const;

export function PartnerPortal({ initial }: { initial: PartnerView }) {
  const [v, setV] = useState(initial);
  const [toast, say] = useToast();
  const [origin, setOrigin] = useState("https://www.quicklee.pro");
  useEffect(() => { setOrigin(window.location.origin); }, []);
  const link = `${origin}/go/${v.code}`;
  const share = `I use Quicklee to run my freelance work: clients, projects, invoices and a client portal in one place. Try it: ${link}`;

  // Fresh numbers when the tab comes back.
  useEffect(() => {
    const again = () => { if (!document.hidden) void partnerViewAction().then((n) => { if (n) setV(n); }); };
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, []);

  const waiting = v.payouts.find((p) => p.status === "requested");
  return (
    <main className="mx-auto min-h-dvh max-w-[960px] px-4 pb-16 pt-8 sm:px-6">
      <SectionHead eyebrow={v.test ? "Partner · test mode" : "Partner"} title={`Hi, ${v.name.split(" ")[0]}`}
        sub={`You earn ${v.pct}% of every payment from people who sign up through your link, for as long as they stay.`}
        right={<GhostBtn label="Sign out" onClick={() => void partnerLeaveAction()}><LogOut className="h-4 w-4" />Sign out</GhostBtn>} />

      <Card i={0} title="Your referral link" sub="Anyone who opens it and signs up within 30 days counts as yours.">
        <p className="type-callout flex items-center gap-2 break-all rounded-[14px] bg-pane px-4 py-3 font-medium"><Link2 className="h-4 w-4 shrink-0" />{link}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <GhostBtn onClick={() => void copyText(link).then((ok) => say(ok ? "Link copied" : "Couldn't copy. Select the link and copy it."))}><Copy className="h-4 w-4" />Copy link</GhostBtn>
          <GhostBtn onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(share)}`, "_blank", "noopener,noreferrer")}><Share2 className="h-4 w-4" />WhatsApp</GhostBtn>
          <GhostBtn onClick={() => { window.location.href = `mailto:?subject=${encodeURIComponent("Try Quicklee")}&body=${encodeURIComponent(share)}`; }}><Mail className="h-4 w-4" />Email</GhostBtn>
        </div>
      </Card>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-2 lg:grid-cols-4">
        <Kpi i={1} label="Ready to withdraw" value={rupeesOf(v.money.available)} note={v.money.asked ? `${rupeesOf(v.money.asked)} asked for` : "after the 7-day hold"} />
        <Kpi i={2} label="On hold" value={rupeesOf(v.money.pending)} note={`ready ${HOLD_DAYS} days after each payment`} />
        <Kpi i={3} label="Paid to you" value={rupeesOf(v.money.paid)} note={`${rupeesOf(v.money.earned)} earned in all`} />
        <Kpi i={4} label="People you brought" value={String(v.signups)} note={`${v.customers} paying · ${v.clicks} visits this month`} />
      </div>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Withdraw v={v} waiting={!!waiting} onDone={(n) => { if (n) setV(n); say("Request sent. We'll pay it within a few days."); }} />
        <Card i={6} title="Payouts" sub="Newest first">
          {!v.payouts.length ? <p className="type-subhead grid min-h-[120px] place-items-center text-center text-muted-foreground">No payouts yet.</p> : (
            <ul className="divide-y divide-[var(--hairline)]">
              {v.payouts.map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="type-callout font-semibold tabular-nums">{rupeesOf(p.amount)}</p>
                    <p className="type-footnote truncate text-muted-foreground">{methodLabel(p.method)} · asked {day(p.requested)}{p.decided ? ` · ${p.status === "paid" ? "paid" : "answered"} ${day(p.decided)}` : ""}</p>
                    {p.reference && <p className="type-footnote text-muted-foreground">{p.status === "paid" ? "Reference" : "Why"}: {p.reference}</p>}
                  </div>
                  <span className={`${pill} ${payoutLook[p.status].cls}`}>{payoutLook[p.status].label}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-[var(--gap)]">
        <Card i={7} title="What you've earned" sub="One line per payment. Customers stay private.">
          {!v.earnings.length ? <p className="type-subhead grid min-h-[120px] place-items-center text-center text-muted-foreground">Nothing yet. Share your link: when someone you brought pays for a plan, it shows here.</p> : (
            <ul className="divide-y divide-[var(--hairline)]">
              {v.earnings.map((e, i) => {
                const ready = new Date(e.ready).getTime() <= Date.now();
                return (
                  <li key={e.at + i} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="type-callout font-medium">{planOf(e.plan).name} plan · {rupeesOf(e.base)} paid</p>
                      <p className="type-footnote text-muted-foreground">{day(e.at)} · {e.pct}%{e.reversed ? " · refunded, not counted" : ready ? "" : ` · ready ${day(e.ready)}`}</p>
                    </div>
                    <span className={`type-callout shrink-0 font-semibold tabular-nums ${e.reversed ? "text-muted-foreground line-through" : ""}`}>+{rupeesOf(e.amount)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
      {toast}
    </main>
  );
}

function Withdraw({ v, waiting, onDone }: { v: PartnerView; waiting: boolean; onDone: (n: PartnerView | null) => void }) {
  const saved = v.payout;
  const [method, setMethod] = useState<"upi" | "bank">(saved?.method ?? "upi");
  const [upi, setUpi] = useState(saved?.method === "upi" ? saved.upi : "");
  const [name, setName] = useState(saved?.method === "bank" ? saved.name : "");
  const [account, setAccount] = useState(saved?.method === "bank" ? saved.account : "");
  const [ifsc, setIfsc] = useState(saved?.method === "bank" ? saved.ifsc : "");
  const [amount, setAmount] = useState(String(Math.floor(v.money.available / 100)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const can = v.money.available >= MIN_PAYOUT && !waiting;

  const send = async () => {
    const paise = Math.round(Number(amount.replace(/[^\d.]/g, "")) * 100);
    if (!paise || paise < MIN_PAYOUT) return setError("The smallest withdrawal is ₹500.");
    if (paise > v.money.available) return setError(`You can withdraw up to ${rupeesOf(v.money.available)}.`);
    setBusy(true); setError("");
    const r = await partnerPayoutAction({ amount: paise, method: method === "upi" ? { method, upi } : { method, name, account, ifsc } })
      .catch(() => ({ ok: false as const, message: "Couldn't send the request. Try again." }));
    setBusy(false);
    if (!r.ok) setError(r.message); else onDone(r.view);
  };

  return (
    <Card i={5} title="Withdraw" sub={waiting ? "Your request is waiting. We'll pay it within a few days." : `From ₹500. Earnings are ready ${HOLD_DAYS} days after each payment.`}>
      {!can ? (
        <p className="type-subhead flex min-h-[140px] flex-col items-center justify-center gap-2 text-center text-muted-foreground">
          <Wallet className="h-6 w-6" />{waiting ? "You can ask again once this one is paid." : `You have ${rupeesOf(v.money.available)} ready. Withdraw once it reaches ₹500.`}
        </p>
      ) : (
        <div className="space-y-4">
          <Label label="Amount (₹)" hint={`Up to ${rupeesOf(v.money.available)}`}><input className={fieldCls} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, "").slice(0, 10))} /></Label>
          <Label label="Pay me by" group><Chips<"upi" | "bank"> items={[{ id: "upi", label: "UPI" }, { id: "bank", label: "Bank transfer" }]} value={method} onChange={setMethod} /></Label>
          {method === "upi"
            ? <Label label="UPI ID"><input className={fieldCls} value={upi} maxLength={130} autoComplete="off" onChange={(e) => setUpi(e.target.value)} placeholder="name@okaxis" /></Label>
            : <>
                <Label label="Account holder's name"><input className={fieldCls} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="As on the bank account" /></Label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Label label="Account number"><input className={fieldCls} inputMode="numeric" value={account} maxLength={20} autoComplete="off" onChange={(e) => setAccount(e.target.value.replace(/\D/g, ""))} /></Label>
                  <Label label="IFSC"><input className={`${fieldCls} uppercase`} value={ifsc} maxLength={11} autoComplete="off" onChange={(e) => setIfsc(e.target.value.toUpperCase())} placeholder="HDFC0001234" /></Label>
                </div>
              </>}
          {error && <p role="alert" className="type-footnote text-destructive">{error}</p>}
          <InkBtn full disabled={busy} onClick={() => void send()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Banknote className="h-4 w-4" />}Ask to be paid</InkBtn>
        </div>
      )}
    </Card>
  );
}
