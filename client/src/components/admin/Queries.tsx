"use client";

import { useEffect, useRef, useState } from "react";
import { SupportFile } from "@/components/portal/SupportFile";
import { CheckCheck, Lock, RefreshCw } from "lucide-react";
import { updateTicket } from "@/app/actions/founder";
import { SectionHead, Segmented } from "@/components/portal/Widgets";
import { Composer, ComposerChip } from "@/components/portal/Composer";
import { ago, replyDue, type Ticket, type TicketStatus } from "@/data/admin";
import { Ring } from "./Charts";
import { useFounder } from "./data";
import { Kpi, useToast } from "./Kit";

const macros = ["Looking into this now, I'll update you within the hour.", "Fixed on our side. Could you refresh and check?"];
const key = (t: Ticket) => `${t.workspace}:${t.audience}:${t.id}`;
const span = (m: number) => (m >= 1440 ? `${Math.floor(m / 1440)}d` : m >= 60 ? `${Math.floor(m / 60)}h` : `${m}m`);

function slaTone(t: Ticket) {
  if (t.status !== "open") return "var(--muted-foreground)";
  const { left } = replyDue(t);
  return left < 0 ? "var(--crit)" : left < 60 ? "var(--warn)" : "var(--good)";
}
function slaText(t: Ticket) {
  if (t.status === "resolved") return "Resolved";
  if (t.status === "waiting") return "Waiting on them";
  const { left } = replyDue(t);
  return left < 0 ? `Late by ${span(-left)}` : `${span(left)} left`;
}

export function QueriesPage() {
  const { tickets, refreshQueries, queriesFailed } = useFounder();
  const [tab, setTab] = useState<TicketStatus>("open");
  const [openId, setOpenId] = useState("");
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, say] = useToast();
  const shown = tickets.filter((t) => t.status === tab).sort((a, b) => replyDue(a).left - replyDue(b).left);
  const current = openId ? shown.find((t) => key(t) === openId) ?? null : shown[0] ?? null;
  const choose = (status: TicketStatus, id = "") => {
    if (busy) return;
    setTab(status);
    setOpenId(id);
    setDraft("");
    setNote(false);
  };
  const count = (s: TicketStatus) => tickets.filter((t) => t.status === s).length;
  const late = tickets.filter((t) => t.status === "open" && replyDue(t).left < 0).length;
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [current?.messages.length, current?.id]);
  // Their first message is the request itself.
  const thread = current ? [{ founder: false, note: false, body: current.text, at: current.created }, ...current.messages] : [];

  const save = async (change: { body?: string; note?: boolean; status?: TicketStatus }, done?: string) => {
    if (!current || busy) return false;
    setBusy(true);
    const ok = await updateTicket({ workspace: current.workspace, audience: current.audience, id: current.id, ...change }).catch(() => false);
    if (!ok) say("That wasn't saved. Try again.");
    else {
      setTab(change.status ?? (change.body && !change.note ? "waiting" : current.status));
      setOpenId(key(current));
      setNote(false);
      setDraft("");
      await refreshQueries();
      if (done) say(done);
    }
    setBusy(false);
    return ok;
  };
  const send = async () => {
    if (current && draft.trim() && await save({ body: draft.trim(), note }, note ? undefined : `Reply sent to ${current.person}`)) setDraft("");
  };

  return (
    <div>
      <SectionHead eyebrow="Queries" title="Support inbox" sub="Reply to request more details. A customer reply returns the query to Open."
        right={<button type="button" disabled={busy} onClick={() => void refreshQueries()} className="capsule type-callout inline-flex h-10 items-center gap-2 rounded-full px-4"><RefreshCw className="size-4" />Refresh</button>} />
      {queriesFailed && <p role="alert" className="type-subhead mb-3 text-destructive">Couldn’t refresh queries. Showing the last saved inbox. Refresh to try again.</p>}
      <div className="gap-g grid grid-cols-2 xl:grid-cols-4">
        <Kpi i={0} label="Open" value={String(count("open"))} note={`${late} past the reply target`} />
        <Kpi i={1} label="Waiting on them" value={String(count("waiting"))} note="you replied" />
        <Kpi i={2} label="Resolved" value={String(count("resolved"))} note="all time" />
        <Kpi i={3} label="Requests" value={String(tickets.length)} note="all time" />
      </div>

      <div className="mt-[var(--gap)] grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_360px] min-[1800px]:grid-cols-[minmax(0,1fr)_420px]">
        {/* Conversation: the primary column */}
        <section className="widget order-2 flex min-h-[560px] flex-col lg:order-1 lg:h-[calc(100dvh-220px)]">
          <div className="widget-inner flex min-h-0 flex-1 flex-col overflow-hidden p-0">
            {current ? <>
              <header className="flex min-h-[68px] flex-wrap items-center gap-3 border-b border-[var(--hairline)] bg-surface px-5 py-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-pane font-semibold">{current.person[0]}</span>
                <div className="min-w-0 flex-1">
                  <p className="type-headline truncate">{current.topic}{current.issue && " · " + current.issue}</p>
                  <p className="type-footnote truncate text-muted-foreground">{current.id} · {current.person} · {current.studio} · {current.email}</p>
                </div>
                {current.status !== "resolved" ? <button type="button" onClick={() => void save({ status: "resolved" }, "Marked resolved")} disabled={busy} className="type-subhead inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 font-medium text-ink-foreground"><CheckCheck className="h-4 w-4" />Resolve</button> : current.closedBySender ? <span className="type-footnote">Closed by sender</span> : <button type="button" disabled={busy} onClick={()=>void save({status:"open"},"Reopened")} className="capsule type-callout h-10 rounded-full px-4">Reopen</button>}
              </header>
              <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto bg-pane px-4 py-6 sm:px-8">
                <p className="type-footnote text-muted-foreground">{current.closedBySender?"The sender closed this conversation.":current.status==="waiting"?"Waiting for the customer. Resolve once the issue is settled.":current.status==="resolved"?"Resolved. Reopen to continue the conversation.":"Review the request and reply, or add a private note for the team."}</p>
                {thread.map((msg, k) => {
                  const mine = msg.founder, isNote = !!msg.note;
                  return (
                    <div key={k} className={`rise-in flex flex-col ${mine ? "items-end" : "items-start"}`}>
                      <div className={`type-body max-w-[min(620px,75%)] whitespace-pre-wrap [overflow-wrap:anywhere] rounded-[22px] px-4 py-3 ${isNote ? "rounded-br-md bg-[oklch(0.95_0.06_90)] text-[oklch(0.3_0.05_80)] dark:bg-[oklch(0.35_0.06_85)] dark:text-[oklch(0.95_0.05_90)]" : mine ? "rounded-br-md bg-ink text-ink-foreground" : "rounded-bl-md bg-surface-2 shadow-[0_0_0_1px_var(--hairline)]"}`}>
                        {isNote ? <span className="inline-flex items-start gap-2"><Lock className="mt-1 h-3.5 w-3.5 shrink-0" />{msg.body}</span> : msg.body}
                      </div>
                      {k === 0 && current.attachment && <SupportFile file={current.attachment} />}
                      <span suppressHydrationWarning className="type-footnote mt-1 text-muted-foreground">{isNote ? "Internal note · " : ""}{ago(msg.at)}</span>
                    </div>
                  );
                })}
                <div ref={end} />
              </div>
              {current.status !== "resolved" && <fieldset disabled={busy} className="min-w-0 border-t border-[var(--hairline)] bg-surface">
                <Composer value={draft} onChange={(value) => { setOpenId(key(current)); setDraft(value.slice(0, 4000)); }} onSend={() => void send()} label={note ? "Internal note" : "Reply"}
                  placeholder={note ? "Note for the team, the customer won't see it" : `Reply to ${current.person.split(" ")[0]}…`}
                  above={note ? undefined : macros.map((m) => <button key={m} type="button" onClick={() => {setOpenId(key(current));setDraft(m);}} className="capsule type-footnote h-8 shrink-0 rounded-full px-3 font-medium">{m.split(".")[0]}</button>)}
                  tools={<ComposerChip on={note} onClick={() => {setOpenId(key(current));setDraft("");setNote((v) => !v);}} icon={<Lock className="h-3.5 w-3.5" />}>Internal note</ComposerChip>} />
              </fieldset>}
            </> : <p className="type-subhead grid flex-1 place-items-center text-muted-foreground">Pick a query to read it.</p>}
          </div>
        </section>

        {/* Inbox list */}
        <aside className="order-1 flex min-w-0 flex-col gap-3 lg:order-2">
          <Segmented id="q-tab" fill value={tab} onChange={(value) => choose(value)} items={[{ id: "open", label: `Open ${count("open")}` }, { id: "waiting", label: "Waiting" }, { id: "resolved", label: "Resolved" }]} />
          <ul key={tab} className="flex flex-col gap-2">
            {shown.map((t, i) => {
              const on = !!current && key(current) === key(t);
              const due = replyDue(t);
              return (
                <li key={key(t)} className="rise-in" style={{ animationDelay: `${0.04 * Math.min(i, 8)}s` }}>
                  <button type="button" onClick={() => choose(tab,key(t))} aria-current={on ? "true" : undefined}
                    className={`relative flex w-full items-center gap-3 rounded-[20px] p-3 text-left transition-colors ${on ? "bg-surface shadow-soft" : "hover:bg-surface/60"}`}>
                    {on && <span aria-hidden className="absolute inset-y-3 left-0 w-[3px] rounded-full bg-primary" />}
                    <Ring value={t.status === "open" ? Math.max(0, due.left < 0 ? 1 : due.left / due.total) : 1} size={42} color={slaTone(t)} label={slaText(t)}>
                      <span className="type-footnote font-semibold">{t.studio[0]}</span>
                    </Ring>
                    <span className="min-w-0 flex-1">
                      <span className="type-callout block truncate font-medium">{t.text}</span>
                      <span className="type-footnote block truncate text-muted-foreground">{t.person || t.email} · {t.studio} · {t.issue || t.topic}</span>
                      <span suppressHydrationWarning className="type-footnote mt-0.5 block font-medium" style={{ color: t.status === "open" && due.left < 0 ? "var(--crit)" : undefined }}>{slaText(t)}</span>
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
