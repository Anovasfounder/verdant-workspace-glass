"use client";

import { useEffect, useState } from "react";
import { Copy, Gift, Link2, Loader2, Mail, Power, Share2 } from "lucide-react";
import { GiftPreview } from "@/components/portal/GiftUnwrap";
import { endGiftLink, loadGiftLinks, makeGiftLink, type GiftLink } from "@/app/actions/founder";
import { areaCls, Chips, fieldCls, GhostBtn, InkBtn, Label } from "@/components/portal/Forms";
import { SectionHead } from "@/components/portal/Widgets";
import { planOf } from "@/data/billing";
import { giftLength } from "@/data/gifts";
import { useSession } from "@/lib/session";
import { Empty } from "./data";
import { Card, Kpi, useToast } from "./Kit";
import { copyText } from "@/lib/copy";

// Admin → Gifts (drizzle/0034_gift_links.sql): make /gift/<token> links for a plan and a length.
// Whoever opens one signs up or signs in and unwraps it; this page shows who did.

const PLANS = ["pro", "pro-plus", "studio", "agency", "scale"] as const;
type Plan = (typeof PLANS)[number];
const LENGTHS = [30, 90, 180, 365] as const;
const USES = [1, 10, 50, 100] as const;
const VALID = [7, 30, 90] as const;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const linkOf = (token: string) => `${window.location.origin}/gift/${token}`;
const stateLook: Record<GiftLink["state"], { label: string; cls: string }> = {
  open: { label: "Open", cls: "capsule-done" }, used: { label: "All unwrapped", cls: "tag tag-sky" },
  expired: { label: "Expired", cls: "tag tag-peach" }, off: { label: "Turned off", cls: "tag tag-rose" },
};
const pill = "type-footnote inline-flex shrink-0 items-center rounded-full px-2.5 py-1 font-medium";
const iconBtn = "gloss-btn grid h-10 w-10 place-items-center rounded-full";

function shareText(l: Pick<GiftLink, "plan" | "days" | "for" | "token">) {
  return `${l.for ? `${l.for}, you` : "You"}'ve got a gift on Quicklee: ${giftLength(l.days)} of ${planOf(l.plan).name}, free. Unwrap it here: ${linkOf(l.token)}`;
}

function Share({ link, onCopied, compact }: { link: Pick<GiftLink, "plan" | "days" | "for" | "token">; onCopied: () => void; compact?: boolean }) {
  const copy = () => { void copyText(linkOf(link.token)).then((ok) => { if (ok) onCopied(); }); };
  const wa = () => window.open(`https://wa.me/?text=${encodeURIComponent(shareText(link))}`, "_blank", "noopener,noreferrer");
  const mail = () => { window.location.href = `mailto:?subject=${encodeURIComponent("A gift for you on Quicklee")}&body=${encodeURIComponent(shareText(link))}`; };
  if (compact) return (
    <>
      <button type="button" className={iconBtn} onClick={copy} aria-label="Copy link" title="Copy link"><Copy className="h-4 w-4" /></button>
      <button type="button" className={iconBtn} onClick={wa} aria-label="Share on WhatsApp" title="WhatsApp"><Share2 className="h-4 w-4" /></button>
      <button type="button" className={iconBtn} onClick={mail} aria-label="Send by email" title="Email"><Mail className="h-4 w-4" /></button>
    </>
  );
  return (
    <div className="flex flex-wrap gap-2">
      <GhostBtn onClick={copy}><Copy className="h-4 w-4" />Copy link</GhostBtn>
      <GhostBtn onClick={wa}><Share2 className="h-4 w-4" />WhatsApp</GhostBtn>
      <GhostBtn onClick={mail}><Mail className="h-4 w-4" />Email</GhostBtn>
    </div>
  );
}

const liveApi = { loadGiftLinks, makeGiftLink, endGiftLink };

/** `api` is swapped only by local previews. */
export function GiftsPage({ api = liveApi }: { api?: typeof liveApi }) {
  const { loadGiftLinks, makeGiftLink, endGiftLink } = api;
  const me = useSession();
  const [links, setLinks] = useState<GiftLink[] | null | undefined>(undefined);
  const [plan, setPlan] = useState<Plan>("pro");
  const [days, setDays] = useState<number>(90);
  const [uses, setUses] = useState<number>(1);
  const [otherUses, setOtherUses] = useState("");
  const [valid, setValid] = useState<number>(30);
  const [forName, setFor] = useState("");
  const [from, setFrom] = useState("");
  const [message, setMessage] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<GiftLink | null>(null);
  const [toast, say] = useToast();
  const refresh = () => loadGiftLinks().then(setLinks);
  useEffect(() => { void refresh(); }, []);
  useEffect(() => { if (me?.name && !from) setFrom(me.name.split(" ")[0] ?? ""); }, [me?.name]); // eslint-disable-line react-hooks/exhaustive-deps

  const make = async () => {
    if (uses < 1 || uses > 1000) return say("Pick 1 to 1,000 people.");
    setBusy(true);
    const opt = (v: string) => (v.trim() ? v.trim() : undefined);
    const token = await makeGiftLink({ plan, days, uses, valid, ...(opt(forName) && { for: opt(forName) }), ...(opt(from) && { from: opt(from) }), ...(opt(message) && { message: opt(message) }), ...(opt(note) && { note: opt(note) }) }).catch(() => null);
    setBusy(false);
    if (!token) return say("Couldn't make the link. Try again.");
    const fresh = await loadGiftLinks();
    setLinks(fresh);
    setMade(fresh?.find((l) => l.token === token) ?? null);
    setFor(""); setMessage(""); setNote("");
  };
  const turnOff = async (id: string) => {
    if (!(await endGiftLink(id))) return say("Couldn't turn it off. Try again.");
    await refresh(); say("Link turned off. Gifts already unwrapped stay.");
  };

  const head = <SectionHead eyebrow="Founder" title="Gifts" sub="Make a link that gives a plan for free. Whoever opens it creates an account (or signs in) and unwraps it." />;
  if (links === null) return <div>{head}<Empty title="Gifts can't be read yet">Apply migrations 0033 and 0034 (bun run db:migrate), then reload.</Empty></div>;
  const open = (links ?? []).filter((l) => l.state === "open");
  const unwrapped = (links ?? []).reduce((s, l) => s + l.used, 0);

  return (
    <div>
      {head}
      <div className="gap-g grid grid-cols-[minmax(0,1fr)] sm:grid-cols-3">
        <Kpi i={0} label="Links open" value={String(open.length)} note={`${(links ?? []).length} made in all`} />
        <Kpi i={1} label="Gifts unwrapped" value={String(unwrapped)} note="across every link" />
        <Kpi i={2} label="Still to unwrap" value={String(open.reduce((s, l) => s + l.uses - l.used, 0))} note="on open links" />
      </div>

      <div className="gap-g mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Card i={1} title="Make a gift link" sub="Free for them. Not a payment, and not counted as revenue.">
          <div className="space-y-4">
            <Label label="Plan" group><Chips<Plan> items={PLANS.map((id) => ({ id, label: planOf(id).name }))} value={plan} onChange={setPlan} /></Label>
            <Label label="For how long" group><Chips<string> items={LENGTHS.map((d) => ({ id: String(d), label: giftLength(d) }))} value={String(days)} onChange={(v) => setDays(Number(v))} /></Label>
            <Label label="How many people can unwrap it" hint="Each account once" group><Chips<string> items={[...USES.map((n) => ({ id: String(n), label: n === 1 ? "1 person" : `${n} people` })), { id: "other", label: "Other" }]} value={otherUses ? "other" : String(uses)} onChange={(v) => { if (v === "other") { setOtherUses(String(uses)); } else { setOtherUses(""); setUses(Number(v)); } }} />
              {otherUses !== "" && <input className={`${fieldCls} mt-2`} inputMode="numeric" aria-label="How many people" value={otherUses} onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 4); setOtherUses(v || "0"); setUses(Number(v) || 0); }} placeholder="25" />}
            </Label>
            <Label label="Link works for" group><Chips<string> items={VALID.map((d) => ({ id: String(d), label: `${d} days` }))} value={String(valid)} onChange={(v) => setValid(Number(v))} /></Label>
            <div className="grid gap-3 sm:grid-cols-2">
              <Label label="For (optional)" hint="Shown on the gift"><input className={fieldCls} value={forName} maxLength={80} onChange={(e) => setFor(e.target.value)} placeholder="Asha" /></Label>
              <Label label="From" hint="Shown on the gift"><input className={fieldCls} value={from} maxLength={80} onChange={(e) => setFrom(e.target.value)} placeholder="The Quicklee team" /></Label>
            </div>
            <Label label="A message (optional)" hint="Shown on the gift"><textarea className={areaCls} rows={2} value={message} maxLength={280} onChange={(e) => setMessage(e.target.value)} placeholder="Thanks for trying Quicklee early. Enjoy!" /></Label>
            <Label label="Note (only founders see it)"><input className={fieldCls} value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Launch week, Instagram" /></Label>
            <InkBtn full disabled={busy || links === undefined} onClick={make}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />}Make the link</InkBtn>
            {made && (
              <div className="rounded-[20px] bg-pane p-4" role="status">
                <p className="type-callout font-semibold">Your link is ready</p>
                <p className="type-footnote mt-1 break-all text-muted-foreground">{linkOf(made.token)}</p>
                <div className="mt-3"><Share link={made} onCopied={() => say("Link copied")} /></div>
              </div>
            )}
          </div>
        </Card>

        <div className="lg:sticky lg:top-[96px] lg:self-start">
          <Card i={2} title="What they'll see" sub="Updates as you type">
            <GiftPreview gift={{ plan, days, for: forName.trim() || null, from: from.trim() || "The Quicklee team", message: message.trim() || null, expires: new Date(Date.now() + valid * 864e5).toISOString() }} />
          </Card>
        </div>
      </div>

      <div className="mt-[var(--gap)]">
        <Card i={3} title="Your gift links" sub="Newest first">
          {links === undefined ? <p className="type-subhead text-muted-foreground">Loading…</p>
            : !links.length ? <p className="type-subhead grid min-h-[160px] place-items-center text-muted-foreground">No gift links yet. Make one on the left.</p>
            : (
              <ul className="space-y-3">
                {links.map((l) => (
                  <li key={l.id} className="rounded-[20px] bg-pane p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="type-callout flex items-center gap-2 font-semibold"><Link2 className="h-4 w-4 shrink-0" />{planOf(l.plan).name} · {giftLength(l.days)}{l.for ? ` · for ${l.for}` : ""}</p>
                        <p className="type-footnote mt-0.5 text-muted-foreground">Made {day(l.created)} · works until {day(l.expires)}{l.note ? ` · ${l.note}` : ""}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className={`${pill} ${stateLook[l.state].cls}`}>{stateLook[l.state].label}</span>
                        {l.state === "open" && (<>
                          <Share link={l} compact onCopied={() => say("Link copied")} />
                          <button type="button" className={iconBtn} onClick={() => void turnOff(l.id)} aria-label="Turn off this link" title="Turn off"><Power className="h-4 w-4" /></button>
                        </>)}
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/[0.08]" aria-hidden><span className="bg-progress block h-full rounded-full" style={{ width: `${Math.min(100, (l.used / l.uses) * 100)}%` }} /></span>
                      <span className="type-footnote shrink-0 tabular-nums text-muted-foreground">{l.used} of {l.uses} unwrapped</span>
                    </div>
                    {!!l.claims.length && (
                      <ul className="type-footnote mt-3 space-y-1 border-t border-[var(--hairline)] pt-3">
                        {l.claims.slice(0, 8).map((c) => <li key={c.at + c.email} className="flex justify-between gap-3"><span className="truncate">{c.studio} · {c.email}</span><span className="shrink-0 text-muted-foreground">{day(c.at)}</span></li>)}
                        {l.claims.length > 8 && <li className="text-muted-foreground">and {l.claims.length - 8} more</li>}
                      </ul>
                    )}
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
