"use client";

import { useEffect, useState } from "react";
import { Copy, Loader2, Power, Ticket } from "lucide-react";
import { endCoupon, loadCoupons, makeCoupon, type Coupon } from "@/app/actions/affiliates";
import { Chips, fieldCls, InkBtn, Label } from "@/components/portal/Forms";
import { SectionHead } from "@/components/portal/Widgets";
import { cleanCoupon, couponLabel, rupeesOf } from "@/data/coupons";
import { planOf } from "@/data/billing";
import { copyText } from "@/lib/copy";
import { ask } from "@/components/portal/ConfirmDialog";
import { Empty } from "./data";
import { Card, Kpi, useToast } from "./Kit";

// Admin → Coupons (drizzle/0045_coupons_affiliates.sql): codes owners type in Plan & billing.
// The server works out the price; a code counts as used once its payment is in.

const PLANS = ["pro", "pro-plus", "studio", "agency", "scale"] as const;
type Plan = (typeof PLANS)[number];
const PCTS = [10, 20, 30, 50] as const;
const USES = ["any", "1", "10", "100"] as const;
const VALID = ["never", "7", "30", "90"] as const;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const pill = "type-footnote inline-flex shrink-0 items-center rounded-full px-2.5 py-1 font-medium";
const iconBtn = "gloss-btn grid h-10 w-10 place-items-center rounded-full";
const stateLook: Record<Coupon["state"], { label: string; cls: string }> = {
  open: { label: "Working", cls: "capsule-done" }, used: { label: "Used up", cls: "tag tag-sky" },
  expired: { label: "Expired", cls: "tag tag-peach" }, off: { label: "Turned off", cls: "tag tag-rose" },
};

export function CouponsPage() {
  const [list, setList] = useState<Coupon[] | null | undefined>(undefined);
  const [code, setCode] = useState("");
  const [kind, setKind] = useState<"percent" | "amount">("percent");
  const [pct, setPct] = useState("20");
  const [rupees, setRupees] = useState("200");
  const [plans, setPlans] = useState<Plan[]>([]);
  const [uses, setUses] = useState<(typeof USES)[number]>("any");
  const [valid, setValid] = useState<(typeof VALID)[number]>("30");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, say] = useToast();
  const refresh = () => loadCoupons().then(setList);
  useEffect(() => { void refresh(); }, []);

  const make = async () => {
    const value = Number(kind === "percent" ? pct : rupees);
    if (!value) return setError(kind === "percent" ? "Type a discount from 1 to 90%." : "Type an amount in rupees.");
    setBusy(true); setError("");
    const r = await makeCoupon({ code, kind, value, ...(plans.length && { plans }), ...(uses !== "any" && { max: Number(uses) }), ...(valid !== "never" && { valid: Number(valid) }), ...(note.trim() && { note: note.trim() }) })
      .catch(() => ({ error: "Couldn't make the code. Try again." }));
    setBusy(false);
    if ("error" in r) return setError(r.error);
    say(`${cleanCoupon(code)} is ready`);
    setCode(""); setNote("");
    void refresh();
  };
  const turnOff = async (c: Coupon) => {
    if (!(await ask({ title: `Turn off ${c.code}?`, body: "Nobody can use it after this. Purchases already made keep their price.", confirm: "Turn off", danger: true }))) return;
    if (!(await endCoupon(c.code))) return say("Couldn't turn it off. Try again.");
    say("Code turned off"); void refresh();
  };

  const head = <SectionHead eyebrow="Founder" title="Coupons" sub="Codes owners type in Plan & billing for money off a plan. Each workspace can use a code once." />;
  if (list === null) return <div>{head}<Empty title="Coupons can't be read yet">Apply migration 0045 (bun run db:migrate), then reload.</Empty></div>;
  const all = list ?? [];
  const open = all.filter((c) => c.state === "open");
  const uses_ = all.reduce((s, c) => s + c.used, 0);

  return (
    <div>
      {head}
      <div className="gap-g grid grid-cols-[minmax(0,1fr)] sm:grid-cols-3">
        <Kpi i={0} label="Codes working" value={String(open.length)} note={`${all.length} made in all`} />
        <Kpi i={1} label="Times used" value={String(uses_)} note="paid purchases only" />
        <Kpi i={2} label="Given off" value={rupeesOf(all.reduce((s, c) => s + c.off, 0))} note="live payments" />
      </div>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Card i={1} title="Make a code" sub="Works on one-time payments, monthly and yearly.">
          <div className="space-y-4">
            <Label label="Code" hint="3–24 letters or digits"><input className={`${fieldCls} uppercase`} value={code} maxLength={24} autoComplete="off" onChange={(e) => setCode(cleanCoupon(e.target.value))} placeholder="LAUNCH20" /></Label>
            <Label label="Discount" group><Chips<"percent" | "amount"> items={[{ id: "percent", label: "Percent off" }, { id: "amount", label: "Rupees off" }]} value={kind} onChange={setKind} /></Label>
            {kind === "percent"
              ? <Label label="Percent off" group><Chips<string> items={PCTS.map((p) => ({ id: String(p), label: `${p}%` }))} value={PCTS.includes(Number(pct) as (typeof PCTS)[number]) ? pct : ""} onChange={setPct} />
                  <input className={`${fieldCls} mt-2`} inputMode="numeric" aria-label="Percent off" value={pct} onChange={(e) => setPct(e.target.value.replace(/\D/g, "").slice(0, 2))} /></Label>
              : <Label label="Rupees off"><input className={fieldCls} inputMode="numeric" value={rupees} onChange={(e) => setRupees(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="200" /></Label>}
            <Label label="Plans" hint="None picked = every plan" group><Chips<Plan> multi items={PLANS.map((id) => ({ id, label: planOf(id).name }))} value={plans} onChange={(p) => setPlans((x) => (x.includes(p) ? x.filter((y) => y !== p) : [...x, p]))} /></Label>
            <Label label="How many times in all" group><Chips<(typeof USES)[number]> items={USES.map((u) => ({ id: u, label: u === "any" ? "No limit" : u === "1" ? "Once" : `${u} times` }))} value={uses} onChange={setUses} /></Label>
            <Label label="Works for" group><Chips<(typeof VALID)[number]> items={VALID.map((d) => ({ id: d, label: d === "never" ? "No end date" : `${d} days` }))} value={valid} onChange={setValid} /></Label>
            <Label label="Note (only founders see it)"><input className={fieldCls} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Instagram launch" /></Label>
            {error && <p role="alert" className="type-footnote text-destructive">{error}</p>}
            <InkBtn full disabled={busy || code.length < 3 || list === undefined} onClick={make}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ticket className="h-4 w-4" />}Make the code</InkBtn>
          </div>
        </Card>

        <Card i={2} title="Your codes" sub="Newest first">
          {list === undefined ? <p className="type-subhead text-muted-foreground">Loading…</p>
            : !all.length ? <p className="type-subhead grid min-h-[160px] place-items-center text-muted-foreground">No codes yet. Make one on the left.</p>
            : (
              <ul className="space-y-3">
                {all.map((c) => (
                  <li key={c.code} className="rounded-[20px] bg-pane p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="type-callout flex items-center gap-2 font-semibold"><Ticket className="h-4 w-4 shrink-0" />{c.code} · {couponLabel(c)}</p>
                        <p className="type-footnote mt-0.5 text-muted-foreground">
                          {c.plans?.length ? c.plans.map((p) => planOf(p).name).join(", ") : "Every plan"} · used {c.used}{c.max ? ` of ${c.max}` : ""} · {c.expires ? `until ${day(c.expires)}` : "no end date"}{c.note ? ` · ${c.note}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className={`${pill} ${stateLook[c.state].cls}`}>{stateLook[c.state].label}</span>
                        {c.state === "open" && (<>
                          <button type="button" className={iconBtn} onClick={() => void copyText(c.code).then((ok) => { if (ok) say("Code copied"); })} aria-label="Copy code" title="Copy"><Copy className="h-4 w-4" /></button>
                          <button type="button" className={iconBtn} onClick={() => void turnOff(c)} aria-label="Turn off this code" title="Turn off"><Power className="h-4 w-4" /></button>
                        </>)}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
        </Card>
      </div>
      {toast}
    </div>
  );
}
