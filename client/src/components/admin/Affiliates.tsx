"use client";

import { useEffect, useState } from "react";
import { Check, Copy, KeyRound, Link2, Loader2, Mail, Power, Share2, UserPlus, X } from "lucide-react";
import { decidePartnerDevice, decidePayout, loadAffiliates, makeAffiliate, updateAffiliate, type Affiliate, type AffiliateData, type AffiliatePayout } from "@/app/actions/affiliates";
import { Chips, fieldCls, GhostBtn, InkBtn, Label } from "@/components/portal/Forms";
import { SectionHead } from "@/components/portal/Widgets";
import { ask } from "@/components/portal/ConfirmDialog";
import { cleanRef, methodLabel, rupeesOf } from "@/data/coupons";
import { copyText } from "@/lib/copy";
import { Empty } from "./data";
import { Card, Kpi, useToast } from "./Kit";

// Admin → Affiliates (drizzle/0045_coupons_affiliates.sql). Add a partner, send them their sign-in
// link (/a/<token>), allow their browser when it asks (the 4-digit code shows on both screens),
// and pay their withdrawal requests. Their referral link is /go/<code>.

const PCTS = [10, 20, 30] as const;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const pill = "type-footnote inline-flex shrink-0 items-center rounded-full px-2.5 py-1 font-medium";
const iconBtn = "gloss-btn grid h-10 w-10 place-items-center rounded-full";
const origin = () => window.location.origin;
const signInLink = (token: string) => `${origin()}/a/${token}`;
const refLink = (code: string) => `${origin()}/go/${code}`;
const invite = (a: Pick<Affiliate, "name">, token: string) =>
  `Hi ${a.name.split(" ")[0]}, here's your Quicklee partner page. Open it and tap Continue, and we'll let you in: ${signInLink(token)}`;

export function AffiliatesPage() {
  const [data, setData] = useState<AffiliateData | null | undefined>(undefined);
  const [toast, say] = useToast();
  const refresh = () => loadAffiliates().then(setData);
  useEffect(() => { void refresh(); }, []);
  // A partner's browser waits up to 15 minutes for an answer: look for new requests while this is open.
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) void refresh(); }, 5000);
    return () => clearInterval(t);
  }, []);

  const head = <SectionHead eyebrow="Founder" title="Affiliates" sub="People who bring customers. They get a referral link and earn a share of every payment from the people they bring." />;
  if (data === null) return <div>{head}<Empty title="Affiliates can't be read yet">Apply migration 0045 (bun run db:migrate), then reload.</Empty></div>;
  const list = data?.affiliates ?? [];
  const asks = list.flatMap((a) => a.devices.filter((d) => d.status === "pending").map((d) => ({ a, d })));
  const waiting = (data?.payouts ?? []).filter((p) => p.status === "requested");

  return (
    <div>
      {head}
      {data?.test && <p className="type-footnote mb-3 rounded-[12px] bg-foreground/[0.05] px-4 py-2.5 text-muted-foreground">Test mode: earnings and payouts here come from test payments only.</p>}
      <div className="gap-g grid grid-cols-2 lg:grid-cols-4">
        <Kpi i={0} label="Affiliates" value={String(list.filter((a) => !a.off).length)} note={`${list.reduce((s, a) => s + a.signups, 0)} sign-ups brought`} />
        <Kpi i={1} label="Earned by them" value={rupeesOf(list.reduce((s, a) => s + a.money.earned, 0))} note="in all" />
        <Kpi i={2} label="Paid out" value={rupeesOf(list.reduce((s, a) => s + a.money.paid, 0))} note="marked paid" />
        <Kpi i={3} label="Waiting to be paid" value={rupeesOf(waiting.reduce((s, p) => s + p.amount, 0))} note={`${waiting.length} request${waiting.length === 1 ? "" : "s"}`} />
      </div>

      {!!asks.length && (
        <div className="mt-[var(--gap)]">
          <Card i={1} title="Wants to sign in" sub="Check the code with them before you allow it.">
            <ul className="space-y-3">
              {asks.map(({ a, d }) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-pane p-4">
                  <div className="min-w-0">
                    <p className="type-callout font-semibold">{a.name} · code <span className="tabular-nums tracking-[0.2em]">{d.code}</span></p>
                    <p className="type-footnote text-muted-foreground">{[d.label, d.place].filter(Boolean).join(" · ")} · asked {new Date(d.created).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</p>
                  </div>
                  <div className="flex gap-2">
                    <GhostBtn onClick={() => void decidePartnerDevice(d.id, "deny").then((ok) => { say(ok ? "Not allowed" : "That request has ended"); void refresh(); })}><X className="h-4 w-4" />Deny</GhostBtn>
                    <InkBtn onClick={() => void decidePartnerDevice(d.id, "allow").then((ok) => { say(ok ? `${a.name} is in` : "That request has ended"); void refresh(); })}><Check className="h-4 w-4" />Allow</InkBtn>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {!!waiting.length && (
        <div className="mt-[var(--gap)]">
          <Card i={2} title="Payout requests" sub="Send the money yourself (UPI or bank), then mark it paid with the reference.">
            <ul className="space-y-3">{waiting.map((p) => <PayoutRow key={p.id} p={p} onDone={(m) => { say(m); void refresh(); }} />)}</ul>
          </Card>
        </div>
      )}

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <AddAffiliate onMade={(a, token) => { void refresh(); say(`${a} added`); return token; }} />
        <Card i={4} title="Your affiliates" sub="Newest first">
          {data === undefined ? <p className="type-subhead text-muted-foreground">Loading…</p>
            : !list.length ? <p className="type-subhead grid min-h-[160px] place-items-center text-muted-foreground">No affiliates yet. Add one on the left.</p>
            : <ul className="space-y-3">{list.map((a) => <AffiliateRow key={a.id} a={a} say={say} refresh={refresh} />)}</ul>}
        </Card>
      </div>

      {!!(data?.payouts ?? []).filter((p) => p.status !== "requested").length && (
        <div className="mt-[var(--gap)]">
          <Card i={5} title="Past payouts">
            <ul className="divide-y divide-[var(--hairline)]">
              {(data?.payouts ?? []).filter((p) => p.status !== "requested").map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="type-callout font-medium">{p.affiliate} · {rupeesOf(p.amount)}</p>
                    <p className="type-footnote truncate text-muted-foreground">{methodLabel(p.method)} · {p.decided ? day(p.decided) : ""}{p.reference ? ` · ${p.reference}` : ""}</p>
                  </div>
                  <span className={`${pill} ${p.status === "paid" ? "capsule-done" : "tag tag-rose"}`}>{p.status === "paid" ? "Paid" : "Rejected"}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
      {toast}
    </div>
  );
}

function PayoutRow({ p, onDone }: { p: AffiliatePayout; onDone: (msg: string) => void }) {
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const decide = async (paid: boolean) => {
    if (!paid && !(await ask({ title: `Reject ${rupeesOf(p.amount)} for ${p.affiliate}?`, body: "The money goes back to what they can withdraw. Write why in the box, they'll see it.", confirm: "Reject", danger: true }))) return;
    setBusy(true);
    const ok = await decidePayout(p.id, paid, ref);
    setBusy(false);
    onDone(ok ? (paid ? "Marked paid" : "Rejected") : "Already answered");
  };
  return (
    <li className="rounded-[20px] bg-pane p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="type-callout font-semibold">{p.affiliate} · {rupeesOf(p.amount)}</p>
          <p className="type-footnote mt-0.5 break-all text-muted-foreground">{methodLabel(p.method, true)} · asked {day(p.requested)}</p>
        </div>
        <button type="button" className={iconBtn} title="Copy payout details" aria-label="Copy payout details"
          onClick={() => void copyText(p.method.method === "upi" ? p.method.upi : `${p.method.name}\n${p.method.account}\n${p.method.ifsc}`)}><Copy className="h-4 w-4" /></button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <input className={`${fieldCls} min-w-[180px] flex-1`} value={ref} maxLength={120} onChange={(e) => setRef(e.target.value)} placeholder="UTR / transaction id (or why not)" aria-label="Reference" />
        <GhostBtn disabled={busy} onClick={() => void decide(false)}>Reject</GhostBtn>
        <InkBtn disabled={busy || !ref.trim()} onClick={() => void decide(true)}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}Mark paid</InkBtn>
      </div>
    </li>
  );
}

function Share({ name, token, say }: { name: string; token: string; say: (m: string) => void }) {
  const text = invite({ name }, token);
  return (
    <div className="flex flex-wrap gap-2">
      <GhostBtn onClick={() => void copyText(signInLink(token)).then((ok) => { if (ok) say("Sign-in link copied"); })}><Copy className="h-4 w-4" />Copy link</GhostBtn>
      <GhostBtn onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer")}><Share2 className="h-4 w-4" />WhatsApp</GhostBtn>
      <GhostBtn onClick={() => { window.location.href = `mailto:?subject=${encodeURIComponent("Your Quicklee partner page")}&body=${encodeURIComponent(text)}`; }}><Mail className="h-4 w-4" />Email</GhostBtn>
    </div>
  );
}

function AddAffiliate({ onMade }: { onMade: (name: string, token: string) => string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [touched, setTouched] = useState(false);
  const [pct, setPct] = useState("20");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [made, setMade] = useState<{ name: string; token: string } | null>(null);
  const [toast, say] = useToast();
  const link = touched ? code : cleanRef(name);

  const add = async () => {
    setBusy(true); setError("");
    const r = await makeAffiliate({ name: name.trim(), ...(email.trim() && { email: email.trim() }), code: link, pct: Number(pct) || 20, ...(note.trim() && { note: note.trim() }) })
      .catch(() => ({ error: "Couldn't add them. Try again." }));
    setBusy(false);
    if ("error" in r) return setError(r.error);
    setMade({ name: name.trim(), token: onMade(name.trim(), r.token) });
    setName(""); setEmail(""); setCode(""); setTouched(false); setNote("");
  };

  return (
    <Card i={3} title="Add an affiliate" sub="They sign in with a link you send, no password.">
      <div className="space-y-4">
        <Label label="Name"><input className={fieldCls} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Riya Kapoor" /></Label>
        <Label label="Email (optional)"><input className={fieldCls} type="email" value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} placeholder="riya@example.com" /></Label>
        <Label label="Link name" hint={`Their link: /go/${link || "…"}`}><input className={fieldCls} value={link} maxLength={32} onChange={(e) => { setTouched(true); setCode(cleanRef(e.target.value)); }} placeholder="riya" /></Label>
        <Label label="Commission" hint="Share of every payment from the people they bring" group>
          <Chips<string> items={PCTS.map((p) => ({ id: String(p), label: `${p}%` }))} value={PCTS.includes(Number(pct) as (typeof PCTS)[number]) ? pct : ""} onChange={setPct} />
          <input className={`${fieldCls} mt-2`} inputMode="numeric" aria-label="Commission percent" value={pct} onChange={(e) => setPct(e.target.value.replace(/\D/g, "").slice(0, 2))} />
        </Label>
        <Label label="Note (only founders see it)"><input className={fieldCls} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="e.g. YouTube, design tips" /></Label>
        {error && <p role="alert" className="type-footnote text-destructive">{error}</p>}
        <InkBtn full disabled={busy || !name.trim() || link.length < 3} onClick={() => void add()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}Add and make their link</InkBtn>
        {made && (
          <div className="rounded-[20px] bg-pane p-4" role="status">
            <p className="type-callout font-semibold">Send {made.name} their sign-in link</p>
            <p className="type-footnote mt-1 break-all text-muted-foreground">{signInLink(made.token)}</p>
            <p className="type-footnote mt-1 text-muted-foreground">When they open it and tap Continue, a request shows at the top of this page. Allow it and they're in.</p>
            <div className="mt-3"><Share name={made.name} token={made.token} say={say} /></div>
          </div>
        )}
      </div>
      {toast}
    </Card>
  );
}

function AffiliateRow({ a, say, refresh }: { a: Affiliate; say: (m: string) => void; refresh: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [pct, setPct] = useState(String(a.pct));
  const allowed = a.devices.filter((d) => d.status === "approved");
  const update = async (u: { pct?: number; newLink?: boolean; off?: boolean }, done: string) => {
    if (!(await updateAffiliate({ id: a.id, ...u }))) return say("Couldn't save. Try again.");
    say(done); await refresh();
  };
  return (
    <li className="rounded-[20px] bg-pane p-4">
      <button type="button" className="flex w-full flex-wrap items-start justify-between gap-3 text-left" onClick={() => setOpen((x) => !x)} aria-expanded={open}>
        <div className="min-w-0">
          <p className="type-callout font-semibold">{a.name} · {a.pct}%</p>
          <p className="type-footnote mt-0.5 text-muted-foreground">/go/{a.code} · {a.clicks} visits · {a.signups} sign-ups · {a.customers.filter((c) => c.paid > 0).length} paying{a.note ? ` · ${a.note}` : ""}</p>
        </div>
        <div className="text-right">
          <p className="type-callout font-semibold tabular-nums">{rupeesOf(a.money.earned)}</p>
          <p className="type-footnote text-muted-foreground">{a.off ? "Turned off" : `${rupeesOf(a.money.available)} to withdraw`}</p>
        </div>
      </button>
      {open && (
        <div className="mt-4 space-y-4 border-t border-[var(--hairline)] pt-4">
          <div className="flex flex-wrap gap-2">
            <GhostBtn onClick={() => void copyText(refLink(a.code)).then((ok) => { if (ok) say("Referral link copied"); })}><Link2 className="h-4 w-4" />Copy referral link</GhostBtn>
            {a.token && !a.off && <Share name={a.name} token={a.token} say={say} />}
          </div>
          <Label label="Commission" hint="Applies to payments from now on">
            <div className="flex gap-2">
              <input className={`${fieldCls} w-24`} inputMode="numeric" aria-label="Commission percent" value={pct} onChange={(e) => setPct(e.target.value.replace(/\D/g, "").slice(0, 2))} />
              <GhostBtn disabled={!Number(pct) || Number(pct) > 90 || Number(pct) === a.pct} onClick={() => void update({ pct: Number(pct) }, "Commission saved")}>Save</GhostBtn>
            </div>
          </Label>
          <div>
            <p className="type-footnote mb-2 font-medium text-muted-foreground">Signed-in browsers</p>
            {!allowed.length ? <p className="type-footnote text-muted-foreground">None yet. Send them the sign-in link.</p> : (
              <ul className="type-footnote space-y-2">
                {allowed.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3">
                    <span className="truncate">{[d.label, d.place].filter(Boolean).join(" · ")}{d.seen ? ` · last seen ${day(d.seen)}` : ""}</span>
                    <button type="button" className="font-semibold underline" onClick={() => void decidePartnerDevice(d.id, "revoke").then(() => { say("Signed out"); void refresh(); })}>Sign out</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {!!a.customers.length && (
            <div>
              <p className="type-footnote mb-2 font-medium text-muted-foreground">People they brought</p>
              <ul className="type-footnote space-y-1">
                {a.customers.slice(0, 12).map((c) => <li key={c.at + c.email} className="flex justify-between gap-3"><span className="truncate">{c.studio}{c.email ? ` · ${c.email}` : ""}</span><span className="shrink-0 text-muted-foreground">{c.paid ? `${rupeesOf(c.paid)} paid` : `joined ${day(c.at)}`}</span></li>)}
                {a.customers.length > 12 && <li className="text-muted-foreground">and {a.customers.length - 12} more</li>}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <GhostBtn onClick={() => void (async () => {
              if (!(await ask({ title: "Make a new sign-in link?", body: `The old link stops working and ${a.name}'s browsers are signed out. Send them the new one.`, confirm: "New link" }))) return;
              await update({ newLink: true }, "New sign-in link made");
            })()}><KeyRound className="h-4 w-4" />New sign-in link</GhostBtn>
            <GhostBtn onClick={() => void (async () => {
              if (!a.off && !(await ask({ title: `Turn off ${a.name}?`, body: "Their referral link and sign-in stop working, and new payments earn nothing. What they earned so far stays on record here.", confirm: "Turn off", danger: true }))) return;
              await update({ off: !a.off }, a.off ? "Turned back on" : "Turned off");
            })()}><Power className="h-4 w-4" />{a.off ? "Turn back on" : "Turn off"}</GhostBtn>
          </div>
        </div>
      )}
    </li>
  );
}
