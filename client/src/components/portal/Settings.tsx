import { Support } from "./Support";
import { AnimatePresence, motion } from "framer-motion";
import { tabSwap } from "./reveal";
import { useEffect, useState } from "react";
import { Check, CircleCheck, Download, Loader2, Plug, Zap } from "lucide-react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import {
  automationLive, automationOn, automations, integrations,
  type Integration, type IntegrationId,
} from "@/data/settings";
import { automationsStore, connectionsStore } from "@/lib/session";
import { usesServerData } from "@/lib/store";
import { providerOf, refreshConnections, startConnect, useConnections, useOAuthState } from "@/lib/connections";
import { disconnectAction } from "@/app/actions/meetings";
import { limitMessage } from "@/data/billing";
import { planStops } from "@/lib/plan-limits";
import { Billing } from "./Billing";
import { Branding } from "./Branding";
import { BusinessSettings } from "./Business";
import { LeeSettings } from "./LeeSettings";
import { Security } from "./Security";
import { GhostBtn, InkBtn, Modal, inr, intent } from "./Forms";
import { haptic } from "./Sheet";
import { setReduceMotion, useReduceMotionSetting, useReducedMotion } from "@/lib/motion-pref";
import { SectionHead, Segmented, Switch, Toast, Widget, springy } from "./Widgets";
import { ask } from "./ConfirmDialog";

/**
 * Settings sheet (opened from the profile menu). Eight tabs:
 * Connections (Google Calendar & Meet and Zoom, through real OAuth; local stand-ins on /demo,
 * plus the one automation built on them), Lee (which actions Lee may prepare), Business (services offered, GST), Branding (name and logo clients see),
 * Plan & billing (the Quicklee subscription), Security (2FA), Accessibility (reduce motion) and Support.
 */
type Tab = "connections" | "lee" | "business" | "branding" | "plan" | "security" | "accessibility" | "support";
const tabs: { id: Tab; label: string; icon: GlossName; sub: string }[] = [
  { id: "connections", label: "Connections", icon: "connections", sub: "Apps and automations" },
  { id: "lee", label: "Lee", icon: "wand", sub: "What Lee can do for you" },
  { id: "business", label: "Business", icon: "briefcase", sub: "What you offer and whether you charge GST" },
  { id: "branding", label: "Branding", icon: "wand", sub: "Your name and logo in client portals" },
  { id: "plan", label: "Plan & billing", icon: "wallet", sub: "Your Quicklee subscription" },
  { id: "security", label: "Security", icon: "settings", sub: "Two-step sign-in (2FA)" },
  { id: "accessibility", label: "Accessibility", icon: "settings", sub: "Motion and sound on this device" },
  { id: "support", label: "Support", icon: "chat", sub: "Help, questions and requests" },
];

/** Other parts of the app open a tab directly: intent.set("settings:plan"). */
/** Back from Whop's payment page (/?sheet=settings&whop=1): open Plan & billing, which finishes it. */
const backFromWhop = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("whop");
const takeTab = (): Tab => (intent.take("settings:plan") || backFromWhop() ? "plan" : intent.take("settings:business") ? "business" : intent.take("settings:lee") ? "lee" : intent.take("settings:accessibility") ? "accessibility" : intent.take("settings:security") ? "security" : intent.take("settings:support") ? "support" : intent.take("settings:branding") ? "branding" : (intent.take("settings:connections"), "connections"));

/** What the Google / Zoom sign-in came back with (/?sheet=settings&connect=google&result=ok). */
const connectResult: Record<string, (app: string) => string> = {
  ok: (a) => `${a} connected`,
  cancelled: (a) => `${a} wasn't connected`,
  expired: () => "That sign-in took too long. Try connecting again.",
  not_configured: (a) => `${a} isn't set up on this server yet`,
  signed_out: () => "You were signed out. Sign in and connect again.",
  plan: () => limitMessage("meetings", "starter"),
  failed: (a) => `Couldn't connect ${a}. Try again.`,
};
function useConnectResult(onToast: (m: string) => void) {
  useEffect(() => {
    const url = new URL(window.location.href);
    const p = url.searchParams.get("connect"), result = url.searchParams.get("result");
    if (!p || !result) return;
    url.searchParams.delete("connect"); url.searchParams.delete("result");
    window.history.replaceState(window.history.state, "", url);
    const app = p === "zoom" ? "Zoom" : "Google Calendar & Meet";
    onToast((connectResult[result] ?? connectResult["failed"]!)(app));
    void refreshConnections();
  }, [onToast]);
}

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function SettingsPage() {
  const [tab, setTab] = useState<Tab>(takeTab);
  const [toast, setToast] = useState<string | null>(null);
  const meta = tabs.find((t) => t.id === tab)!;
  useConnectResult(setToast);
  return (
    <>
      <SectionHead eyebrow="Account" title="Settings" sub={meta.sub}
        right={<Segmented id="settings-tabs" value={tab} onChange={setTab} items={tabs.map((t) => ({ id: t.id, label: t.label }))} />} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} {...tabSwap}>
          {tab === "connections" ? <Connections onToast={setToast} /> : tab === "business" ? <BusinessSettings onToast={setToast} /> : tab === "lee" ? <LeeSettings onToast={setToast} /> : tab === "branding" ? <Branding onToast={setToast} /> : tab === "plan" ? <Billing onToast={setToast} /> : tab === "accessibility" ? <Accessibility onToast={setToast} /> : tab === "security" ? <Security onToast={setToast} /> : <Support onToast={setToast} />}
        </motion.div>
      </AnimatePresence>
      <Toast msg={toast} onDone={() => setToast(null)} />
    </>
  );
}

/* ================= Accessibility ================= */

function Accessibility({ onToast }: { onToast: (m: string) => void }) {
  const on = useReduceMotionSetting();
  const device = useReducedMotion() && !on;
  return (
    <div className="gap-s grid grid-cols-[minmax(0,1fr)] xl:grid-cols-12">
      <div className="xl:col-span-8">
        <Widget i={0} innerClassName="p-5">
          <div className="flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <p className="type-headline">Reduce motion</p>
              <p className="type-footnote text-muted-foreground">Screens appear without sliding, bouncing or zooming, background scenes stay still and sound effects are off. Saved on this device.</p>
              {device && <p className="type-footnote mt-1 text-muted-foreground">Your device already asks for less motion, so movement is reduced. Turn this on to mute sound effects too.</p>}
            </div>
            <Switch on={on} label="Reduce motion" onChange={(v) => { setReduceMotion(v); onToast(v ? "Reduce motion on · sound effects off" : "Reduce motion off"); }} />
          </div>
        </Widget>
      </div>
    </div>
  );
}

/* ================= Connections ================= */

function Connections({ onToast }: { onToast: (m: string) => void }) {
  const conns = useConnections();
  const real = useOAuthState();
  const on = automationsStore.use();
  const [busy, setBusy] = useState<string | null>(null);
  const [manage, setManage] = useState<Integration | null>(null);
  const count = integrations.filter((i) => conns[i.id]).length;
  const live = automations.filter((a) => automationLive(a, on, conns)).length;
  /** On a real workspace, an app whose keys aren't on this server can't connect: say so instead of offering Connect. */
  const unavailable = (i: Integration) => { const p = providerOf[i.id]; return usesServerData() && !!real && !!p && !real.configured[p]; };
  /** One Google sign-in covers Calendar and Meet. */
  const ids = (i: Integration): IntegrationId[] => (providerOf[i.id] === "google" ? ["google-calendar", "google-meet"] : [i.id]);

  const connect = (i: Integration) => {
    if (busy || unavailable(i)) return;
    haptic();
    const p = providerOf[i.id];
    if (usesServerData() && p) {
      if (planStops("meetings")) return;
      if (!real) { void refreshConnections(); onToast("Checking your connections. Try again in a moment."); return; }
      // Google and Zoom: their real sign-in page, then back here.
      setBusy(i.id); startConnect(p); return;
    }
    // /demo: stands in for the app's own sign-in window.
    setBusy(i.id);
    setTimeout(() => {
      const at = new Date().toISOString().slice(0, 10);
      connectionsStore.set((c) => ({ ...c, ...Object.fromEntries(ids(i).map((id) => [id, { at, account: "arjun@arjunstudio.in" }])) }));
      setBusy(null); onToast(`${i.name} connected`);
    }, 900);
  };
  const disconnect = async (i: Integration) => {
    const p = providerOf[i.id];
    if (real && p) {
      setBusy(i.id);
      const r = await disconnectAction(p);
      await refreshConnections();
      setBusy(null); setManage(null);
      onToast(r.ok ? `${i.name} disconnected` : r.message);
      return;
    }
    connectionsStore.set((c) => { const n = { ...c }; for (const id of ids(i)) delete n[id]; return n; });
    setManage(null); onToast(`${i.name} disconnected`);
  };

  return (
    <div className="gap-s grid grid-cols-[minmax(0,1fr)] xl:grid-cols-12">
      <div className="gap-s flex min-w-0 flex-col xl:col-span-8">
        <Widget i={0} innerClassName="p-5">
          <div className="flex flex-wrap items-center gap-4">
            <GlossIcon name="connections" className="!h-14 !w-14" />
            <div className="min-w-0 flex-1">
              <p className="type-headline">Meetings & calendar</p>
              <p className="type-footnote text-muted-foreground"><span className="font-semibold text-foreground tabular-nums">{count}</span> of {integrations.length} connected · booked meetings get their links and invites from these apps</p>
            </div>
          </div>
        </Widget>

        <ul className="rise-in grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2" style={{ animationDelay: "0.05s" }}>
          {integrations.map((i) => {
            const c = conns[i.id];
            const off = unavailable(i);
            return (
              <li key={i.id} className="widget rounded-[28px] p-1.5">
                <div className="widget-inner flex h-full items-start gap-3 rounded-[22px] p-4">
                  <span className="gloss-btn type-footnote grid h-11 w-11 shrink-0 place-items-center rounded-[14px] font-semibold tracking-tight">{i.mark}</span>
                  <div className="min-w-0 flex-1">
                    <p className="type-callout font-semibold">{i.name}</p>
                    <p className="type-footnote text-muted-foreground">{c ? <>Connected as {c.account}</> : off ? "Not available yet" : i.hint}</p>
                    {c && <span className="capsule-done type-footnote mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 font-medium"><CircleCheck className="h-3 w-3" />Connected</span>}
                  </div>
                  {c ? (
                    <button type="button" onClick={() => setManage(i)} className="capsule type-footnote h-8 shrink-0 px-3 font-medium">Manage</button>
                  ) : off ? null : (
                    <motion.button type="button" whileTap={{ scale: 0.95 }} onClick={() => connect(i)} disabled={!!busy}
                      className="type-footnote flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-ink px-3 font-semibold text-ink-foreground disabled:opacity-60">
                      {busy === i.id ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Connecting</> : <><Plug className="h-3.5 w-3.5" />Connect</>}
                    </motion.button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="gap-s flex min-w-0 flex-col xl:col-span-4">
        <Widget i={1} innerClassName="p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-[12px] bg-ink text-ink-foreground"><Zap className="h-4 w-4" /></span>
            <div><p className="type-headline">Automations</p><p className="type-footnote text-muted-foreground"><span className="font-semibold text-foreground tabular-nums">{live}</span> running</p></div>
          </div>
          <ul className="mt-4 flex flex-col">
            {automations.map((a) => {
              const has = !!conns[a.needs];
              const app = integrations.find((i) => ids(i).includes(a.needs))!;
              const isOn = automationOn(a, on);
              return (
                <li key={a.id} className="flex items-start gap-3 border-b border-[var(--hairline)] py-3.5 last:border-0">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${automationLive(a, on, conns) ? "bg-primary" : "bg-foreground/15"}`} />
                  <div className="min-w-0 flex-1">
                    <p className="type-callout font-medium">{a.name}</p>
                    <p className="type-footnote text-muted-foreground">{a.hint}</p>
                    {!has && !unavailable(app) && (
                      <button type="button" onClick={() => connect(app)} disabled={!!busy}
                        className="type-footnote mt-1.5 inline-flex items-center gap-1 font-semibold text-primary disabled:opacity-60">
                        {busy === app.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plug className="h-3 w-3" />}Connect {app.name} to use this
                      </button>
                    )}
                  </div>
                  <Switch on={isOn} onChange={(v) => { automationsStore.set((s) => ({ ...Object.fromEntries(automations.map((x) => [x.id, automationOn(x, s)])), [a.id]: v })); onToast(`${a.name} ${v ? "on" : "off"}${v && !has ? ` · waiting for ${app.name}` : ""}`); }} label={a.name} />
                </li>
              );
            })}
          </ul>
        </Widget>
        <Widget i={2} innerClassName="p-5">
          <p className="type-headline">Private by design</p>
          <p className="type-footnote mt-1 text-muted-foreground">Apps sign in on their own pages, so we never see your passwords. Clients never see your connections. Disconnecting stops new meetings using the app straight away.</p>
        </Widget>
      </div>

      <AnimatePresence>
        {manage && (
          <Modal label={`Manage ${manage.name}`} title={manage.name} sub="Connection" icon={<Plug />} onClose={() => setManage(null)}
            footer={<><GhostBtn disabled={!!busy} onClick={() => void ask({ title: `Disconnect ${manage.name}?`, body: `New meetings won't get ${manage.id === "zoom" ? "a Zoom room" : "a Meet link or a calendar invite"} until you connect again. Meetings already booked keep theirs.`, confirm: "Disconnect", cancel: "Stay connected", danger: true }).then((ok) => { if (ok) void disconnect(manage); })}>{busy === manage.id ? "Disconnecting…" : "Disconnect"}</GhostBtn><span className="flex-1" /><InkBtn onClick={() => setManage(null)}>Done</InkBtn></>}>
            <ManageBody i={manage} />
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}

function ManageBody({ i }: { i: Integration }) {
  const conns = useConnections();
  const c = conns[i.id];
  const on = automationsStore.use();
  const uses = automations.filter((a) => a.needs === i.id);
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <span className="gloss-btn type-callout grid h-12 w-12 place-items-center rounded-[14px] font-semibold">{i.mark}</span>
        <div className="min-w-0"><p className="type-callout font-semibold">{c?.account}</p><p className="type-footnote text-muted-foreground">Connected on {c ? fmtDate(c.at) : "—"}</p></div>
      </div>
      <p className="type-subhead text-muted-foreground">{i.hint}.</p>
      {uses.length > 0 && (
        <div>
          <p className="type-callout mb-2 font-medium">Used by</p>
          <ul className="space-y-2">{uses.map((a) => <li key={a.id} className="form-field flex items-center justify-between gap-3 px-4 py-3"><span className="type-callout">{a.name}</span><span className="type-footnote text-muted-foreground">{automationOn(a, on) ? "On" : "Off"}</span></li>)}</ul>
        </div>
      )}
    </div>
  );
}
