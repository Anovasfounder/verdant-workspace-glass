"use client";

import { ask } from "@/components/portal/ConfirmDialog";

import { Check, Copy, Link2, Loader2, MonitorSmartphone, RefreshCw, Share2, ShieldCheck, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  createClientLinkAction, decideDeviceAction, getClientAccessAction, pendingRequestsAction, revokeClientLinkAction, revokeDeviceAction,
} from "@/app/actions/client-access";
import type { ClientProfile } from "@/data/clients";
import type { ActionResult } from "@/lib/action-result";
import { setClientPortal } from "@/lib/data-actions";
import { timeAgo } from "@/lib/dates";
import { isDemo, usesServerData } from "@/lib/store";
import { demoPortalUrl } from "@/lib/demo-live";
import type { AccessRequest, ClientAccess, DeviceInfo } from "@/server/client-access";
import { GhostBtn, InkBtn, Panel } from "./Forms";
import { haptic } from "./Sheet";
import { chime } from "@/lib/chime";
import { planToast, usePlanGap } from "@/lib/plan-limits";
import { PlanNote } from "./PlanNote";

const linkFor = (token: string) => `${window.location.origin}/c/${token}`;

/** Runs while the tab is visible, every `ms`. */
function usePoll(fn: () => void, ms: number, on = true) {
  const saved = useRef(fn);
  saved.current = fn;
  useEffect(() => {
    if (!on) return;
    const tick = () => { if (!document.hidden) saved.current(); };
    const t = setInterval(tick, ms);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); };
  }, [ms, on]);
}

/**
 * Clients → Portal: the client's portal link and the devices using it. Sharing the link
 * lets nobody in by itself: each new device waits for Allow here (or in the prompt).
 */
export function PortalLinkPanel({ c }: { c: ClientProfile }) {
  const server = usesServerData();
  const [access, setAccess] = useState<ClientAccess | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const planGap = usePlanGap("portal");

  const portalWanted = !!c.portal?.enabled;
  const auto = useRef(false);
  const load = useCallback(async () => {
    const r = await getClientAccessAction(c.id);
    if (!r.ok) return;
    setAccess(r.data);
    // Portal on but never given a link: make it now, so it is waiting to be sent. A link that
    // was turned off on purpose (hadLink) stays off.
    if (portalWanted && !r.data.token && !r.data.hadLink && !auto.current) {
      auto.current = true;
      const made = await createClientLinkAction(c.id);
      if (made.ok) { setAccess(made.data.access); setClientPortal(c.id, made.data.portal as ClientProfile["portal"]); }
    }
  }, [c.id, portalWanted]);
  useEffect(() => { if (server) void load(); }, [server, load]);
  usePoll(load, 5000, server);

  if (!server) {
    return isDemo() ? (
      <Panel title="Portal link">
        <p className="type-footnote text-muted-foreground">This is sample data, so there's no link to send. Open {c.name.split(" ")[0]}'s portal here to see exactly what they see.</p>
        <a href={demoPortalUrl(c.id)} target="_blank" rel="noopener" className="type-subhead mt-3 inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 font-medium text-ink-foreground"><Link2 className="h-4 w-4" />Open {c.name.split(" ")[0]}'s portal</a>
      </Panel>
    ) : <Panel title="Portal link"><p className="type-footnote text-muted-foreground">Share links work once the database is connected.</p></Panel>;
  }

  const run = async <T,>(work: () => Promise<ActionResult<T>>, done?: (data: T) => void) => {
    setBusy(true);
    const r = await work();
    setBusy(false);
    if (!r.ok) { if (r.error === "plan") planToast(r.message); else toast.error(r.message); return; }
    done?.(r.data);
  };
  const create = () => run(() => createClientLinkAction(c.id), (d) => {
    setAccess(d.access); setConfirmReset(false);
    setClientPortal(c.id, d.portal as ClientProfile["portal"]);
    if (d.access.token) void copy(d.access.token);
  });
  const copy = async (token: string) => {
    try { await navigator.clipboard.writeText(linkFor(token)); haptic(); toast.success("Link copied"); } catch { toast.error("Couldn't copy. Select the link and copy it."); }
  };
  const share = (token: string) => {
    const text = `Hi ${c.name.split(" ")[0]}, here's your project portal: ${linkFor(token)}`;
    window.open(`https://wa.me/${c.phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };
  const pending = access?.devices.filter((d) => d.status === "pending") ?? [];
  const allowed = access?.devices.filter((d) => d.status === "approved") ?? [];
  const portalOn = !!c.portal?.enabled;
  // A client who already had a link can get a new one on any plan.
  const gap = access && !access.hadLink ? planGap : null;

  const who = c.name.split(" ")[0] || c.company;
  return (
    <Panel title="Portal link" right={<span className="type-footnote text-muted-foreground">No password for the client</span>}>
      {access?.token && portalOn ? (
        <div className="space-y-3">
          <div className="capsule flex items-center gap-2 rounded-[16px] py-1.5 pl-3 pr-1.5">
            <Link2 className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input readOnly value={linkFor(access.token)} onFocus={(e) => e.target.select()} aria-label="Portal link" className="type-footnote min-w-0 flex-1 bg-transparent outline-none" />
            <button type="button" onClick={() => copy(access.token!)} className="gloss-btn type-footnote flex h-8 items-center gap-1 rounded-full px-3 font-medium"><Copy className="h-3.5 w-3.5" />Copy</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {c.phone && <GhostBtn onClick={() => share(access.token!)}><Share2 className="h-4 w-4" />Send on WhatsApp</GhostBtn>}
            {confirmReset
              ? <><span className="type-footnote self-center text-muted-foreground">The old link stops working and its devices are signed out.</span><GhostBtn onClick={() => setConfirmReset(false)}>Keep</GhostBtn><InkBtn disabled={busy} onClick={create}>Reset link</InkBtn></>
              : <><GhostBtn onClick={() => setConfirmReset(true)}><RefreshCw className="h-4 w-4" />Reset link</GhostBtn>
                  <GhostBtn disabled={busy} onClick={() => void ask({ title: `Turn off ${c.company}'s portal link?`, body: `${who} can't open their portal until you make a new link, and the devices you allowed lose access. Their files, invoices and messages stay.`, confirm: "Turn off", cancel: "Keep it on", danger: true }).then((ok) => { if (ok) void run(() => revokeClientLinkAction(c.id), setAccess); })}><X className="h-4 w-4" />Turn off</GhostBtn></>}
          </div>
          <p className="type-footnote text-muted-foreground">Anyone who opens it has to be allowed by you first. Check the 4-digit code with your client.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="type-footnote text-muted-foreground">Make a link to send {c.name.split(" ")[0] || "your client"} on WhatsApp or email. When they open it you'll get a request to allow their device. {portalOn ? "" : "This also turns their portal on."}</p>
          {gap ? <PlanNote text={gap} /> : <InkBtn disabled={busy} onClick={create}><Link2 className="h-4 w-4" />{busy ? "Making link…" : "Make portal link"}</InkBtn>}
        </div>
      )}

      {pending.length > 0 && (
        <div className="mt-5 space-y-2">
          <p className="type-caption font-medium text-muted-foreground">Waiting for you</p>
          {pending.map((d) => <DeviceRow key={d.id} d={d} onAllow={() => run(() => decideDeviceAction(d.id, true), setAccess)} onDeny={() => run(() => decideDeviceAction(d.id, false), setAccess)} busy={busy} />)}
        </div>
      )}
      {allowed.length > 0 && (
        <div className="mt-5 space-y-2">
          <p className="type-caption font-medium text-muted-foreground">Allowed devices</p>
          {allowed.map((d) => <DeviceRow key={d.id} d={d} onRevoke={() => void ask({ title: `Sign out ${d.label}?`, body: `${who} will need to open the link again and wait for you to allow this device.`, confirm: "Sign out", cancel: "Keep signed in", danger: true }).then((ok) => { if (ok) void run(() => revokeDeviceAction(d.id), (a) => { setAccess(a); toast.success(`${d.label} signed out`); }); })} busy={busy} />)}
        </div>
      )}
    </Panel>
  );
}

function DeviceRow({ d, onAllow, onDeny, onRevoke, busy }: { d: DeviceInfo; onAllow?: () => void; onDeny?: () => void; onRevoke?: () => void; busy: boolean }) {
  return (
    <div className="capsule flex items-center gap-3 rounded-[18px] px-3 py-2.5">
      <span className="metal grid h-9 w-9 shrink-0 place-items-center rounded-[12px]"><MonitorSmartphone className="h-4 w-4" /></span>
      <div className="min-w-0 flex-1">
        <p className="type-subhead truncate font-medium">{d.label}{d.place ? ` · ${d.place}` : ""}</p>
        <p className="type-footnote text-muted-foreground">{d.status === "pending" ? <>Code <b className="font-semibold tracking-widest text-foreground">{d.code}</b> · asked {timeAgo(d.createdAt).toLowerCase()}</> : `Last seen ${d.lastSeenAt ? timeAgo(d.lastSeenAt).toLowerCase() : "never"}`}</p>
      </div>
      {onDeny && <button type="button" disabled={busy} onClick={onDeny} className="type-footnote gloss-btn h-8 rounded-full px-3 font-medium">Deny</button>}
      {onAllow && <button type="button" disabled={busy} onClick={onAllow} className="type-footnote flex h-8 items-center gap-1 rounded-full bg-ink px-3 font-medium text-ink-foreground"><Check className="h-3.5 w-3.5" />Allow</button>}
      {onRevoke && <button type="button" disabled={busy} onClick={onRevoke} className="type-footnote gloss-btn h-8 rounded-full px-3 font-medium">Sign out</button>}
    </div>
  );
}

/**
 * Anywhere in the dashboard: "Asha Foods wants portal access" with Allow / Deny, as soon as a
 * client asks. Polls while the tab is visible; stops for roles that can't manage clients.
 */
export function AccessRequestPrompts() {
  const shown = useRef(new Set<string>());
  const [on, setOn] = useState(true);
  const check = useCallback(async () => {
    const r = await pendingRequestsAction();
    if (!r.ok) { if (r.error === "forbidden" || r.error === "offline" || r.error === "unauthorized") setOn(false); return; }
    const open = new Set(r.data.map((d) => d.id));
    for (const id of shown.current) if (!open.has(id)) { toast.dismiss(id); shown.current.delete(id); }
    for (const d of r.data) {
      if (shown.current.has(d.id)) continue;
      shown.current.add(d.id);
      haptic(14);
      chime();
      toast.custom((t) => <AccessRequestCard request={d} onDone={() => toast.dismiss(t)} />, { id: d.id, duration: Infinity });
    }
  }, []);
  useEffect(() => { void check(); }, [check]);
  usePoll(check, 10_000, on);
  return null;
}

/**
 * The access request that pops up anywhere in the dashboard (a custom Sonner toast, so it takes
 * the portal's glass look instead of Sonner's default buttons). The 4-digit code is the thing to
 * check, so it gets the most weight; Allow is the one primary action.
 */
function AccessRequestCard({ request: d, onDone }: { request: AccessRequest; onDone: () => void }) {
  const [busy, setBusy] = useState<"allow" | "deny" | null>(null);
  const decide = async (allow: boolean) => {
    if (busy) return;
    haptic(10);
    setBusy(allow ? "allow" : "deny");
    const res = await decideDeviceAction(d.id, allow);
    setBusy(null);
    if (!res.ok) { toast.error(res.message); return; }
    onDone();
    if (allow) toast.success(`${d.company} can open their portal on ${d.label}`);
  };
  const title = `${d.company} wants portal access`;
  return (
    <div role="alertdialog" aria-label={title} className="pop-glass w-full rounded-[28px] p-4 text-foreground">
      <div className="flex items-start gap-3">
        <span className="metal grid h-10 w-10 shrink-0 place-items-center rounded-[13px]"><ShieldCheck className="h-[18px] w-[18px]" /></span>
        <div className="min-w-0 flex-1 pt-0.5">
          <p className="type-callout font-semibold leading-snug">{title}</p>
          <p className="type-footnote mt-0.5 truncate text-muted-foreground">{d.label}{d.place ? ` · ${d.place}` : ""} · asked {timeAgo(d.createdAt).toLowerCase()}</p>
        </div>
        <button type="button" onClick={onDone} aria-label="Hide for now" className="-mr-1 -mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground"><X className="h-4 w-4" /></button>
      </div>
      <div className="mt-3.5 flex items-center justify-between gap-3 rounded-[18px] bg-foreground/[0.045] px-4 py-3">
        <span className="type-footnote text-muted-foreground">Code on their screen</span>
        <span className="display-num text-[24px] font-semibold leading-none tracking-[0.28em] tabular-nums">{d.code}</span>
      </div>
      <p className="type-footnote mt-2.5 px-1 text-muted-foreground">Allow only if your client sees the same code.</p>
      <div className="mt-3.5 grid grid-cols-2 gap-2">
        <button type="button" disabled={!!busy} onClick={() => void decide(false)} className="gloss-btn type-subhead flex h-11 items-center justify-center gap-1.5 rounded-full font-medium disabled:opacity-40">
          {busy === "deny" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Deny"}
        </button>
        <button type="button" disabled={!!busy} onClick={() => void decide(true)} className="type-subhead flex h-11 items-center justify-center gap-1.5 rounded-full bg-ink font-medium text-ink-foreground transition-opacity disabled:opacity-40">
          {busy === "allow" ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Check className="h-4 w-4" />Allow</>}
        </button>
      </div>
    </div>
  );
}
