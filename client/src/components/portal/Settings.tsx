import { AnimatePresence, motion } from "framer-motion";
import { tabSwap } from "./reveal";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Check, ChevronDown, CircleCheck, Download, LifeBuoy, Loader2, Mail, MessageCircle, Plug, Search, Send, Smartphone, Zap } from "lucide-react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import {
  automationLive, automations, billInvoices, faqs, integrationGroups, integrationName, integrations, plans, supportTopics, usage, withGst, yearlySaving,
  type Cycle, type Integration, type Plan, type SupportTopic,
} from "@/data/settings";
import { automationsStore, connectionsStore, subscriptionStore, ticketsStore } from "@/lib/session";
import { usesServerData } from "@/lib/store";
import { mySupport, replySupport, type SupportThreads } from "@/app/actions/support";
import { providerOf, refreshConnections, startConnect, useConnections, useOAuthState } from "@/lib/connections";
import { disconnectAction } from "@/app/actions/meetings";
import { storageUsedAction } from "@/app/actions/project-files";
import { fileSize } from "@/lib/project-files";
import { Branding } from "./Branding";
import { GhostBtn, InkBtn, Label, Modal, Chips, areaCls, inr, intent } from "./Forms";
import { haptic } from "./Sheet";
import { SectionHead, Segmented, Switch, Toast, Widget, springy } from "./Widgets";
import { DeleteButton } from "./DeleteButton";

/**
 * Settings sheet (opened from the profile menu). Four tabs:
 * Connections (apps + the automations built on them; Google and Zoom connect for real
 * through OAuth, the rest are local stand-ins), Branding (name and logo clients see),
 * Plan & billing (the Quicklee subscription) and Support.
 */
type Tab = "connections" | "branding" | "plan" | "support";
const tabs: { id: Tab; label: string; icon: GlossName; sub: string }[] = [
  { id: "connections", label: "Connections", icon: "connections", sub: "Apps and automations" },
  { id: "branding", label: "Branding", icon: "wand", sub: "Your name and logo in client portals" },
  { id: "plan", label: "Plan & billing", icon: "wallet", sub: "Your Quicklee subscription" },
  { id: "support", label: "Support", icon: "chat", sub: "Help, questions and requests" },
];

/** Other parts of the app open a tab directly: intent.set("settings:plan"). */
const takeTab = (): Tab => (intent.take("settings:plan") ? "plan" : intent.take("settings:support") ? "support" : intent.take("settings:branding") ? "branding" : (intent.take("settings:connections"), "connections"));

/** What the Google / Zoom sign-in came back with (/?sheet=settings&connect=google&result=ok). */
const connectResult: Record<string, (app: string) => string> = {
  ok: (a) => `${a} connected`,
  cancelled: (a) => `${a} wasn't connected`,
  expired: () => "That sign-in took too long. Try connecting again.",
  not_configured: (a) => `${a} isn't set up on this server yet`,
  signed_out: () => "You were signed out. Sign in and connect again.",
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
          {tab === "connections" ? <Connections onToast={setToast} /> : tab === "branding" ? <Branding onToast={setToast} /> : tab === "plan" ? <Billing onToast={setToast} /> : <Support onToast={setToast} />}
        </motion.div>
      </AnimatePresence>
      <Toast msg={toast} onDone={() => setToast(null)} />
    </>
  );
}

/* ================= Connections ================= */

function Connections({ onToast }: { onToast: (m: string) => void }) {
  const conns = useConnections();
  const real = useOAuthState();
  const on = automationsStore.use();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [manage, setManage] = useState<Integration | null>(null);
  const count = Object.keys(conns).length;
  const live = automations.filter((a) => automationLive(a, on, conns)).length;
  const shown = useMemo(() => integrations.filter((i) => `${i.name} ${i.hint}`.toLowerCase().includes(q.trim().toLowerCase())), [q]);

  const connect = (i: Integration) => {
    if (busy) return;
    haptic();
    const p = providerOf[i.id];
    if (usesServerData() && p) {
      if (!real) { void refreshConnections(); onToast("Checking your connections. Try again in a moment."); return; }
      // Google and Zoom: their real sign-in page, then back here.
      if (!real.configured[p]) { onToast(`${i.name} isn't set up on this server yet`); return; }
      setBusy(i.id); startConnect(p); return;
    }
    setBusy(i.id);
    // Stands in for the app's own sign-in window.
    setTimeout(() => {
      connectionsStore.set((c) => ({ ...c, [i.id]: { at: new Date().toISOString().slice(0, 10), account: "arjun@arjunstudio.in" } }));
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
      onToast(r.ok ? (p === "google" ? "Google Calendar & Meet disconnected" : `${i.name} disconnected`) : r.message);
      return;
    }
    connectionsStore.set((c) => { const n = { ...c }; delete n[i.id]; return n; });
    setManage(null); onToast(`${i.name} disconnected`);
  };

  return (
    <div className="gap-s grid grid-cols-[minmax(0,1fr)] xl:grid-cols-12">
      <div className="gap-s flex min-w-0 flex-col xl:col-span-8">
        <Widget i={0} innerClassName="p-5">
          <div className="flex flex-wrap items-center gap-4">
            <GlossIcon name="connections" className="!h-14 !w-14" />
            <div className="min-w-0 flex-1">
              <p className="type-headline">Your connected apps</p>
              <p className="type-footnote text-muted-foreground"><span className="font-semibold text-foreground tabular-nums">{count}</span> of {integrations.length} connected · <span className="font-semibold text-foreground tabular-nums">{live}</span> automation{live === 1 ? "" : "s"} running</p>
            </div>
            <label className="flex h-10 w-full items-center gap-2 rounded-full bg-muted/60 px-3.5 text-muted-foreground sm:w-60">
              <Search className="h-4 w-4 shrink-0" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an app" aria-label="Find an app" className="type-subhead min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground" />
            </label>
          </div>
        </Widget>

        {integrationGroups.map((g, gi) => {
          const list = shown.filter((i) => i.group === g.id);
          if (!list.length) return null;
          return (
            <section key={g.id} className="rise-in" style={{ animationDelay: `${0.05 * (gi + 1)}s` }}>
              <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
                <p className="type-headline">{g.label}</p><p className="type-footnote text-muted-foreground">{g.hint}</p>
              </div>
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
                {list.map((i) => {
                  const c = conns[i.id];
                  return (
                    <li key={i.id} className="widget rounded-[28px] p-1.5">
                      <div className="widget-inner flex h-full items-start gap-3 rounded-[22px] p-4">
                        <span className="gloss-btn type-footnote grid h-11 w-11 shrink-0 place-items-center rounded-[14px] font-semibold tracking-tight">{i.mark}</span>
                        <div className="min-w-0 flex-1">
                          <p className="type-callout font-semibold">{i.name}</p>
                          <p className="type-footnote text-muted-foreground">{c ? <>Connected as {c.account}</> : i.hint}</p>
                          {c && <span className="capsule-done type-footnote mt-2 inline-flex items-center gap-1 px-2.5 py-0.5 font-medium"><CircleCheck className="h-3 w-3" />Connected</span>}
                        </div>
                        {c ? (
                          <button type="button" onClick={() => setManage(i)} className="capsule type-footnote h-8 shrink-0 px-3 font-medium">Manage</button>
                        ) : (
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
            </section>
          );
        })}
        {!shown.length && <p className="type-subhead py-10 text-center text-muted-foreground">No app matches “{q}”.</p>}
      </div>

      <div className="gap-s flex min-w-0 flex-col xl:col-span-4">
        <Widget i={1} innerClassName="p-5">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-[12px] bg-ink text-ink-foreground"><Zap className="h-4 w-4" /></span>
            <div><p className="type-headline">Automations</p><p className="type-footnote text-muted-foreground">Each one runs on a connected app</p></div>
          </div>
          <ul className="mt-4 flex flex-col">
            {automations.map((a) => {
              const has = !!conns[a.needs];
              return (
                <li key={a.id} className="flex items-start gap-3 border-b border-[var(--hairline)] py-3.5 last:border-0">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${automationLive(a, on, conns) ? "bg-primary" : "bg-foreground/15"}`} />
                  <div className="min-w-0 flex-1">
                    <p className="type-callout font-medium">{a.name}</p>
                    <p className="type-footnote text-muted-foreground">{a.hint}</p>
                    {!has && (
                      <button type="button" onClick={() => connect(integrations.find((i) => i.id === a.needs)!)} disabled={!!busy}
                        className="type-footnote mt-1.5 inline-flex items-center gap-1 font-semibold text-primary disabled:opacity-60">
                        {busy === a.needs ? <Loader2 className="h-3 w-3 animate-spin" /> : <Plug className="h-3 w-3" />}Connect {integrationName[a.needs]} to use this
                      </button>
                    )}
                  </div>
                  <Switch on={!!on[a.id]} onChange={(v) => { automationsStore.set((s) => ({ ...s, [a.id]: v })); onToast(`${a.name} ${v ? "on" : "off"}${v && !has ? ` · waiting for ${integrationName[a.needs]}` : ""}`); }} label={a.name} />
                </li>
              );
            })}
          </ul>
        </Widget>
        <Widget i={2} innerClassName="p-5">
          <p className="type-headline">Private by design</p>
          <p className="type-footnote mt-1 text-muted-foreground">Apps sign in on their own pages, so we never see your passwords. Clients never see your connections. Disconnecting pauses the automations that use the app straight away.</p>
        </Widget>
      </div>

      <AnimatePresence>
        {manage && (
          <Modal label={`Manage ${manage.name}`} title={manage.name} sub="Connection" icon={<Plug />} onClose={() => setManage(null)}
            footer={<><GhostBtn disabled={!!busy} onClick={() => void disconnect(manage)}>{busy === manage.id ? "Disconnecting…" : "Disconnect"}</GhostBtn><span className="flex-1" /><InkBtn onClick={() => setManage(null)}>Done</InkBtn></>}>
            <ManageBody i={manage} />
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}

function ManageBody({ i }: { i: Integration }) {
  const c = useConnections()[i.id];
  const on = automationsStore.use();
  const uses = automations.filter((a) => a.needs === i.id);
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <span className="gloss-btn type-callout grid h-12 w-12 place-items-center rounded-[14px] font-semibold">{i.mark}</span>
        <div className="min-w-0"><p className="type-callout font-semibold">{c?.account}</p><p className="type-footnote text-muted-foreground">Connected on {c ? fmtDate(c.at) : "—"}</p></div>
      </div>
      <p className="type-subhead text-muted-foreground">{i.hint}.</p>
      <div>
        <p className="type-callout mb-2 font-medium">Used by</p>
        {uses.length ? (
          <ul className="space-y-2">{uses.map((a) => <li key={a.id} className="form-field flex items-center justify-between gap-3 px-4 py-3"><span className="type-callout">{a.name}</span><span className="type-footnote text-muted-foreground">{on[a.id] ? "On" : "Off"}</span></li>)}</ul>
        ) : <p className="type-footnote text-muted-foreground">No automation uses it yet. It's ready for the ones coming next.</p>}
      </div>
    </div>
  );
}

/* ================= Plan & billing ================= */

function Billing({ onToast }: { onToast: (m: string) => void }) {
  const sub = subscriptionStore.use();
  const [cycle, setCycle] = useState<Cycle>(sub.cycle);
  const [pick, setPick] = useState<Plan | null>(null);
  const current = plans.find((p) => p.id === sub.plan)!;
  const price = sub.cycle === "monthly" ? current.monthly : current.yearly;
  // On a real workspace the Storage meter shows what is actually stored (project files and chat
  // attachments); /demo keeps its sample numbers.
  const [stored, setStored] = useState<number | null | undefined>(usesServerData() ? undefined : null);
  useEffect(() => { if (usesServerData()) void storageUsedAction().then(setStored); }, []);
  const meters = usage.map((u) => (u.id === "storage" && stored !== null ? { ...u, used: stored === undefined ? 0 : Math.round((stored / 1e9) * 100) / 100, loading: stored === undefined } : { ...u, loading: false }));
  const switchTo = (p: Plan) => {
    const renews = new Date(); renews.setMonth(renews.getMonth() + (cycle === "monthly" ? 1 : 12));
    subscriptionStore.set((s) => ({ ...s, plan: p.id, cycle, renews: renews.toISOString().slice(0, 10) }));
    setPick(null); onToast(`You're on ${p.name} · ${cycle}`);
  };
  return (
    <div className="gap-s flex flex-col">
      <div className="gap-s grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
        <Widget i={0} className="lg:col-span-7" innerClassName="p-pad">
          <div className="flex items-start gap-4">
            <GlossIcon name="wallet" className="!h-14 !w-14" />
            <div className="min-w-0 flex-1">
              <p className="type-footnote font-medium uppercase tracking-[0.1em] text-muted-foreground">Current plan</p>
              <p className="mt-1 text-[clamp(26px,1.2vw+10px,40px)] font-semibold leading-none tracking-[-0.03em]">Quicklee {current.name}</p>
              <p className="type-subhead mt-2 text-muted-foreground">
                {price ? <><span className="font-semibold text-foreground">{inr(price)}</span> / {sub.cycle === "monthly" ? "month" : "year"} + GST · renews {fmtDate(sub.renews)}</> : "Free forever · upgrade any time"}
              </p>
            </div>
          </div>
          <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-3">
            {meters.map((u) => {
              const pct = Math.min(100, (u.used / u.limit) * 100);
              return (
                <div key={u.id}>
                  <div className="type-footnote flex justify-between"><span className="text-muted-foreground">{u.label}</span><span className="font-semibold tabular-nums">{u.loading ? "…" : u.id === "storage" && stored != null ? fileSize(stored) : `${u.used}${u.unit}`} / {u.limit}{u.unit}</span></div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-foreground/[0.08]">
                    <motion.div className={`h-full rounded-full ${pct > 85 ? "bg-destructive" : "bg-ink"}`} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ ...springy, delay: 0.2 }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Widget>
        <Widget i={1} className="lg:col-span-5" innerClassName="p-5">
          <p className="type-headline">Payment method</p>
          <div className="form-field mt-3 flex items-center gap-3 px-4 py-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-ink text-ink-foreground"><Smartphone className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1"><p className="type-callout truncate font-medium">{sub.method.label}</p><p className="type-footnote text-muted-foreground">Charged on the renewal date</p></div>
            <button type="button" onClick={() => onToast("Opens the secure payment page")} className="capsule type-footnote h-8 shrink-0 px-3 font-medium">Change</button>
          </div>
          <p className="type-headline mt-5">Invoices</p>
          <ul className="mt-2">
            {billInvoices.map((b) => (
              <li key={b.id} className="flex items-center gap-3 border-b border-[var(--hairline)] py-2.5 last:border-0">
                <div className="min-w-0 flex-1"><p className="type-callout font-medium tabular-nums">{b.id}</p><p className="type-footnote text-muted-foreground">{fmtDate(b.date)}</p></div>
                <span className="type-callout font-semibold tabular-nums">{b.amount ? `₹${b.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}` : "Free"}</span>
                <span className="capsule-done type-footnote px-2 py-0.5 font-medium">Paid</span>
                <button type="button" aria-label={`Download ${b.id}`} onClick={() => onToast(`${b.id}.pdf downloaded`)} className="grid h-9 w-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted"><Download className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        </Widget>
      </div>

      <section className="rise-in" style={{ animationDelay: "0.1s" }}>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3 px-1">
          <div><p className="type-headline">Plans</p><p className="type-footnote text-muted-foreground">Prices before 18% GST. Switch or cancel any time.</p></div>
          <Segmented id="billing-cycle" size="sm" value={cycle} onChange={setCycle} items={[{ id: "monthly", label: "Monthly" }, { id: "yearly", label: "Yearly · 2 months free" }]} />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-3">
          {plans.map((p) => {
            const isCur = p.id === sub.plan && cycle === sub.cycle;
            const amt = cycle === "monthly" ? p.monthly : p.yearly;
            const hot = p.id === "pro";
            return (
              <div key={p.id} className={`widget flex ${hot ? "ring-2 ring-ink" : ""}`}>
                <div className="widget-inner flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2"><p className="type-headline">{p.name}</p>{hot && <span className="type-footnote rounded-full bg-ink px-2.5 py-0.5 font-semibold text-ink-foreground">Popular</span>}</div>
                  <p className="type-footnote text-muted-foreground">{p.tag}</p>
                  <p className="mt-4"><span className="display-num text-[34px] leading-none">{amt ? inr(amt) : "₹0"}</span><span className="type-footnote text-muted-foreground"> / {cycle === "monthly" ? "month" : "year"}</span></p>
                  <p className="type-footnote h-5 text-muted-foreground">{amt ? `${inr(withGst(amt))} with GST${cycle === "yearly" && yearlySaving(p) ? ` · save ${yearlySaving(p)}%` : ""}` : ""}</p>
                  <ul className="mt-4 flex-1 space-y-2">
                    {p.features.map((f) => <li key={f} className="type-subhead flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2.6} />{f}</li>)}
                  </ul>
                  <div className="mt-5">
                    {isCur ? <span className="type-callout flex h-11 items-center justify-center gap-1.5 rounded-[10px] bg-foreground/[0.06] font-medium text-muted-foreground"><CircleCheck className="h-4 w-4" />Current plan</span>
                      : <InkBtn full onClick={() => setPick(p)}>{p.id === sub.plan ? `Switch to ${cycle}` : plans.findIndex((x) => x.id === p.id) > plans.findIndex((x) => x.id === sub.plan) ? `Upgrade to ${p.name}` : `Move to ${p.name}`}</InkBtn>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <AnimatePresence>
        {pick && (
          <Modal label="Confirm plan" title={`Quicklee ${pick.name}`} sub={cycle === "monthly" ? "Billed monthly" : "Billed yearly"} icon={<ArrowUpRight />} onClose={() => setPick(null)}
            footer={<><GhostBtn onClick={() => setPick(null)}>Cancel</GhostBtn><span className="flex-1" /><InkBtn onClick={() => switchTo(pick)}>Confirm</InkBtn></>}>
            <ConfirmPlan plan={pick} cycle={cycle} method={sub.method.label} />
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}

function ConfirmPlan({ plan, cycle, method }: { plan: Plan; cycle: Cycle; method: string }) {
  const amt = cycle === "monthly" ? plan.monthly : plan.yearly;
  const rows = [["Plan", `${plan.name} · ${cycle}`], ["Price", amt ? inr(amt) : "₹0"], ["GST (18%)", amt ? `₹${(withGst(amt) - amt).toLocaleString("en-IN", { maximumFractionDigits: 2 })}` : "₹0"], ["Paid with", amt ? method : "Nothing to pay"]];
  return (
    <div className="space-y-4">
      <ul className="form-field divide-y divide-[var(--hairline)] px-4">
        {rows.map(([k, v]) => <li key={k} className="type-callout flex justify-between gap-3 py-3"><span className="text-muted-foreground">{k}</span><span className="font-medium">{v}</span></li>)}
        <li className="type-callout flex justify-between gap-3 py-3 font-semibold"><span>Total today</span><span className="tabular-nums">{amt ? `₹${withGst(amt).toLocaleString("en-IN", { minimumFractionDigits: 2 })}` : "₹0"}</span></li>
      </ul>
      <p className="type-footnote text-muted-foreground">Upgrades start now and the unused part of your current plan is credited. Moving down keeps everything; extra clients and teammates become read-only.</p>
    </div>
  );
}

/* ================= Support ================= */

function Support({ onToast }: { onToast: (m: string) => void }) {
  const tickets = ticketsStore.use();
  // Our replies live on the server; /demo has none.
  const [threads, setThreads] = useState<SupportThreads>({});
  useEffect(() => { if (usesServerData()) void mySupport().then(setThreads); }, []);
  const [topic, setTopic] = useState<SupportTopic>("Connections");
  const [text, setText] = useState("");
  const [open, setOpen] = useState<number | null>(0);
  const send = () => {
    const t = text.trim(); if (!t) return;
    const id = `T-${crypto.randomUUID().slice(0,12)}`;
    ticketsStore.set((l) => [{ id, topic, text: t, at: new Date().toISOString().slice(0, 10), status: "open" }, ...l]);
    setText(""); onToast(`Request ${id} sent · we reply within a day`);
  };
  const channels = [
    { Icon: MessageCircle, label: "Chat with us", hint: "Usually replies in 5 minutes", act: () => onToast("Opening chat with support") },
    { Icon: Smartphone, label: "WhatsApp", hint: "Mon–Sat, 9am–9pm", act: () => onToast("Opening WhatsApp") },
    { Icon: Mail, label: "Email", hint: "Replies within a day", act: () => onToast("Opening your email app") },
  ];
  const statusTone = { open: "tag-sky", answered: "tag-lime", closed: "tag-lilac" } as const;
  const shown = (t: (typeof tickets)[number]) => (t.status === "closed" || threads[t.id]?.status === "resolved" ? "closed" : threads[t.id]?.status === "waiting" ? "answered" : t.status);
  return (
    <div className="gap-s grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12">
      <div className="gap-s flex min-w-0 flex-col lg:col-span-7">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
          {channels.map(({ Icon, label, hint, act }, i) => (
            <motion.button key={label} type="button" whileTap={{ scale: 0.97 }} onClick={() => { haptic(); act(); }} className="rise-in widget rounded-[28px] p-1.5 text-left" style={{ animationDelay: `${0.04 * i}s` }}>
              <span className="widget-inner flex items-center gap-3 rounded-[22px] p-4 sm:flex-col sm:items-start">
                <span className="gloss-btn grid h-10 w-10 shrink-0 place-items-center rounded-full"><Icon className="h-4 w-4" /></span>
                <span><span className="type-callout block font-semibold">{label}</span><span className="type-footnote block text-muted-foreground">{hint}</span></span>
              </span>
            </motion.button>
          ))}
        </div>
        <Widget i={2} innerClassName="p-5">
          <div className="flex items-center gap-3"><GlossIcon name="chat" className="!h-11 !w-11" /><div><p className="type-headline">Send a request</p><p className="type-footnote text-muted-foreground">Tell us what's up; we'll reply here.</p></div></div>
          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="mt-5 space-y-5">
            <Label label="Topic" group><Chips items={supportTopics} value={topic} onChange={setTopic} /></Label>
            <Label label="What happened?" hint={`${text.length}/600`}>
              <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 600))} rows={4} placeholder="A sentence or two is enough. Add steps if something broke." className={areaCls} />
            </Label>
            <div className="flex justify-end"><InkBtn type="submit" disabled={!text.trim()}><Send className="h-4 w-4" />Send request</InkBtn></div>
          </form>
        </Widget>
        <Widget i={3} innerClassName="p-5">
          <p className="type-headline">Common questions</p>
          <ul className="mt-2">
            {faqs.map((f, i) => (
              <li key={f.q} className="border-b border-[var(--hairline)] last:border-0">
                <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} className="type-callout flex w-full items-center justify-between gap-3 py-3.5 text-left font-medium">
                  {f.q}<motion.span animate={{ rotate: open === i ? 180 : 0 }} className="grid shrink-0 text-muted-foreground"><ChevronDown className="h-4 w-4" /></motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {open === i && <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="type-subhead overflow-hidden text-muted-foreground"><span className="block pb-4">{f.a}</span></motion.p>}
                </AnimatePresence>
              </li>
            ))}
          </ul>
        </Widget>
      </div>
      <div className="gap-s flex min-w-0 flex-col lg:col-span-5">
        <Widget i={1} innerClassName="p-5">
          <div className="flex items-center gap-3">
            <span className="relative grid h-10 w-10 place-items-center rounded-full bg-accent text-accent-foreground"><LifeBuoy className="h-4 w-4" /></span>
            <div><p className="type-headline">All systems normal</p><p className="type-footnote text-muted-foreground">App, client portal, payments and connections</p></div>
            <span className="ml-auto h-2.5 w-2.5 rounded-full bg-primary shadow-[0_0_0_4px_oklch(0.7_0.15_150/0.2)]" />
          </div>
        </Widget>
        <Widget i={2} innerClassName="p-5">
          <p className="type-headline">Your requests</p>
          <ul className="mt-2">
            <AnimatePresence initial={false}>
              {tickets.map((t) => (
                <motion.li key={t.id} layout="position" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="border-b border-[var(--hairline)] py-3 last:border-0">
                  <div className="flex items-center gap-2"><span className="type-footnote font-semibold tabular-nums">{t.id}</span><span className="type-footnote text-muted-foreground">· {t.topic} · {fmtDate(t.at)}</span>
                    <span className={`tag ${statusTone[shown(t)]} type-footnote ml-auto px-2.5 py-0.5 font-medium capitalize`}>{shown(t)}</span></div>
                  <p className="type-subhead mt-1 line-clamp-2">{t.text}</p>
                  {threads[t.id]?.messages.length ? <Thread messages={threads[t.id]!.messages} closed={t.status === "closed"} onSend={async (text) => {
                    const ok = await replySupport(t.id, text);
                    if (ok) setThreads(await mySupport()); else onToast("Your reply wasn't sent. Try again.");
                    return ok;
                  }} /> : null}
                  {t.status==="closed" ? <DeleteButton size="xs" className="mt-1.5" onClick={()=>{if(confirm("Delete this ticket?"))ticketsStore.set(list=>list.filter(item=>item.id!==t.id));}}>Delete ticket</DeleteButton> :
                    <button className="type-footnote text-primary" onClick={()=>ticketsStore.set(list=>list.map(item=>item.id===t.id?{...item,status:"closed"}:item))}>Close ticket</button>}
                </motion.li>
              ))}
            </AnimatePresence>
            {!tickets.length && <li className="type-subhead py-6 text-center text-muted-foreground">No requests yet.</li>}
          </ul>
        </Widget>
      </div>
    </div>
  );
}

function Thread({ messages, closed, onSend }: { messages: SupportThreads[string]["messages"]; closed: boolean; onSend: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="my-2 flex flex-col gap-2">
      {messages.map((m, i) => (
        <p key={i} className="type-subhead whitespace-pre-wrap rounded-[16px] bg-pane px-3 py-2">
          <span className="type-footnote block text-muted-foreground">{m.founder ? "Quicklee" : "You"} · {fmtDate(m.at)}</span>{m.body}
        </p>
      ))}
      {!closed && (
        <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (!text.trim() || busy) return; setBusy(true); if (await onSend(text.trim())) setText(""); setBusy(false); }}>
          <input value={text} onChange={(e) => setText(e.target.value.slice(0, 600))} placeholder="Write back…" aria-label="Reply to Quicklee" className={`${areaCls} min-w-0 flex-1`} />
          <InkBtn type="submit" disabled={!text.trim() || busy}>Reply</InkBtn>
        </form>
      )}
    </div>
  );
}
