"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCheck, Lock, Mail, MessageCircle, MonitorSmartphone } from "lucide-react";
import { SectionHead, Segmented } from "@/components/portal/Widgets";
import { Composer, ComposerChip } from "@/components/portal/Composer";
import { pct, supportStats, tickets as seed, workspaces, type Ticket, type TicketStatus } from "@/data/admin";
import { Ring } from "./Charts";
import { Kpi, PlanTag, useToast } from "./Kit";

const channelIcon = { Email: Mail, "In-app": MonitorSmartphone, WhatsApp: MessageCircle } as const;
const macros = ["Looking into this now, I'll update you within the hour.", "Fixed on our side. Could you refresh and check?", "Refund started. It reaches your account in 5–7 working days."];

function slaTone(t: Ticket) {
  if (t.status !== "open") return "var(--muted-foreground)";
  return t.slaMins < 0 ? "var(--crit)" : t.slaMins < 30 ? "var(--warn)" : "var(--good)";
}
function slaText(t: Ticket) {
  if (t.status === "resolved") return "Resolved";
  if (t.status === "waiting") return "Waiting on them";
  return t.slaMins < 0 ? `Late by ${-t.slaMins}m` : t.slaMins >= 60 ? `${Math.floor(t.slaMins / 60)}h ${t.slaMins % 60}m left` : `${t.slaMins}m left`;
}

export function QueriesPage() {
  const [list, setList] = useState(seed);
  const [tab, setTab] = useState<TicketStatus>("open");
  const [openId, setOpenId] = useState(seed[0]!.id);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState(false);
  const [toast, say] = useToast();
  const shown = list.filter((t) => t.status === tab).sort((a, b) => a.slaMins - b.slaMins);
  const current = list.find((t) => t.id === openId) ?? shown[0] ?? null;
  const count = (s: TicketStatus) => list.filter((t) => t.status === s).length;
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [current?.thread.length, current?.id]);

  const update = (id: string, f: (t: Ticket) => Ticket) => setList((l) => l.map((t) => (t.id === id ? f(t) : t)));
  const send = () => {
    if (!current || !draft.trim()) return;
    update(current.id, (t) => ({ ...t, status: note ? t.status : "waiting", thread: [...t.thread, { from: "me", text: draft.trim(), at: "Now", note }] }));
    setDraft("");
    if (!note) say(`Reply sent to ${current.person}`);
  };
  const resolve = () => {
    if (!current) return;
    update(current.id, (t) => ({ ...t, status: "resolved" }));
    say(`${current.id} resolved`);
  };
  const ws = current ? workspaces.find((w) => w.name === current.workspace) : undefined;

  return (
    <div>
      <SectionHead eyebrow="Queries" title="Support inbox" sub="Questions from freelancers and agencies, oldest reply target first" />
      <div className="gap-g grid grid-cols-2 xl:grid-cols-4">
        <Kpi i={0} label="Open" value={String(count("open"))} note={`${list.filter((t) => t.status === "open" && t.slaMins < 0).length} past the reply target`} />
        <Kpi i={1} label="First reply" value={`${supportStats.firstReplyMins}m`} goodWhenUp={false} delta={-0.18} note="median, 7 days" />
        <Kpi i={2} label="Resolved this week" value={String(supportStats.resolvedThisWeek)} delta={0.09} />
        <Kpi i={3} label="Happy with the answer" value={pct(supportStats.csat, 0)} note="from ratings" />
      </div>

      <div className="mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_360px] min-[1800px]:grid-cols-[minmax(0,1fr)_420px]">
        {/* Conversation: the primary column */}
        <section className="widget order-2 flex min-h-[560px] flex-col lg:order-1 lg:h-[calc(100dvh-220px)]">
          <div className="widget-inner flex min-h-0 flex-1 flex-col overflow-hidden p-0">
            {current ? <>
              <header className="flex min-h-[68px] flex-wrap items-center gap-3 border-b border-[var(--hairline)] bg-surface px-5 py-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-pane font-semibold">{current.person[0]}</span>
                <div className="min-w-0 flex-1">
                  <p className="type-headline truncate">{current.subject}</p>
                  <p className="type-footnote truncate text-muted-foreground">{current.person} · {current.workspace} · {current.id} · via {current.channel}</p>
                </div>
                {ws && <PlanTag plan={ws.plan} />}
                {current.status !== "resolved" && <button type="button" onClick={resolve} className="type-subhead inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 font-medium text-ink-foreground"><CheckCheck className="h-4 w-4" />Resolve</button>}
              </header>
              <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-pane px-4 py-6 sm:px-8">
                {current.thread.map((msg, k) => {
                  const mine = msg.from === "me", isNote = !!msg.note;
                  return (
                    <div key={k} className={`rise-in flex flex-col ${mine ? "items-end" : "items-start"}`}>
                      <div className={`type-body max-w-[min(620px,75%)] rounded-[22px] px-4 py-3 ${isNote ? "rounded-br-md bg-[oklch(0.95_0.06_90)] text-[oklch(0.3_0.05_80)] dark:bg-[oklch(0.35_0.06_85)] dark:text-[oklch(0.95_0.05_90)]" : mine ? "rounded-br-md bg-ink text-ink-foreground" : "rounded-bl-md bg-surface-2 shadow-[0_0_0_1px_var(--hairline)]"}`}>
                        {isNote ? <span className="inline-flex items-start gap-2"><Lock className="mt-1 h-3.5 w-3.5 shrink-0" />{msg.text}</span> : msg.text}
                      </div>
                      <span className="type-footnote mt-1 text-muted-foreground">{isNote ? "Internal note · " : ""}{msg.at}</span>
                    </div>
                  );
                })}
                <div ref={end} />
              </div>
              <div className="border-t border-[var(--hairline)] bg-surface">
                <Composer value={draft} onChange={setDraft} onSend={send} label={note ? "Internal note" : "Reply"}
                  placeholder={note ? "Note for the team, the customer won't see it" : `Reply to ${current.person.split(" ")[0]}…`}
                  above={note ? undefined : macros.map((m) => <button key={m} type="button" onClick={() => setDraft(m)} className="capsule type-footnote h-8 shrink-0 rounded-full px-3 font-medium">{m.split(".")[0]}</button>)}
                  tools={<ComposerChip on={note} onClick={() => setNote((v) => !v)} icon={<Lock className="h-3.5 w-3.5" />}>Internal note</ComposerChip>} />
              </div>
            </> : <p className="type-subhead grid flex-1 place-items-center text-muted-foreground">Pick a query to read it.</p>}
          </div>
        </section>

        {/* Inbox list */}
        <aside className="order-1 flex min-w-0 flex-col gap-3 lg:order-2">
          <Segmented id="q-tab" fill value={tab} onChange={setTab} items={[{ id: "open", label: `Open ${count("open")}` }, { id: "waiting", label: "Waiting" }, { id: "resolved", label: "Resolved" }]} />
          <ul key={tab} className="flex flex-col gap-2">
            {shown.map((t, i) => {
              const Icon = channelIcon[t.channel];
              const on = current?.id === t.id;
              return (
                <li key={t.id} className="rise-in" style={{ animationDelay: `${0.04 * Math.min(i, 8)}s` }}>
                  <button type="button" onClick={() => setOpenId(t.id)} aria-current={on ? "true" : undefined}
                    className={`relative flex w-full items-center gap-3 rounded-[20px] p-3 text-left transition-colors ${on ? "bg-surface shadow-soft" : "hover:bg-surface/60"}`}>
                    {on && <span aria-hidden className="absolute inset-y-3 left-0 w-[3px] rounded-full bg-primary" />}
                    <Ring value={t.status === "open" ? (t.slaMins < 0 ? 1 : t.slaMins / t.slaTotal) : 1} size={42} color={slaTone(t)} label={slaText(t)}>
                      <Icon className="h-4 w-4 text-muted-foreground" />
                    </Ring>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2"><span className="type-callout truncate font-medium">{t.subject}</span></span>
                      <span className="type-footnote block truncate text-muted-foreground">{t.workspace} · {t.topic}</span>
                      <span className="type-footnote mt-0.5 block font-medium" style={{ color: t.status === "open" && t.slaMins < 0 ? "var(--crit)" : undefined }}>{slaText(t)}{t.priority === "urgent" && t.status === "open" ? " · Urgent" : ""}</span>
                    </span>
                  </button>
                </li>
              );
            })}
            {!shown.length && <li className="type-subhead grid min-h-[120px] place-items-center text-muted-foreground">Nothing here.</li>}
          </ul>
        </aside>
      </div>
      {toast}
    </div>
  );
}
