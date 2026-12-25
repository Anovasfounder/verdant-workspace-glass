"use client";

// Settings → Lee → Autopilot (stage 2 of the autonomous Lee, src/data/lee-autopilot.ts): payment
// reminders Lee emails on his own, the morning summary, a Pause switch, and every email Lee sent
// or is about to send, with Stop. Saved in the business record (owner and admins change it).
import { CircleCheck, CircleSlash, Clock, Hand, OctagonX, Pause, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { leeOutboxAction, sendLeeEmailAction, stopLeeEmailAction, type OutboxItem } from "@/app/actions/lee-today";
import { autoSettings, DAILY_CAP, HOLD_MINUTES, kindLabel, LADDER, PAPER_DAYS, PER_CLIENT_DAYS, REVIEW_AFTER_DAYS, type AutoMode, type AutoSettings, type FollowUp } from "@/data/lee-autopilot";
import { setBusiness, useBusiness, useCanEditBusiness } from "@/lib/business";
import { usesServerData } from "@/lib/store";
import { haptic } from "./Sheet";
import { Segmented, Switch, Widget } from "./Widgets";

/** Each kind of client email: its name and what Lee does on Autopilot. */
const ROWS: { id: FollowUp; label: string; body: string; turnedOn: string }[] = [
  { id: "reminders", label: "Payment reminders", body: `When an invoice is ${LADDER[0]}, ${LADDER[1]} and ${LADDER[2]} days late: friendly, then firmer, then final. Stops once it's paid or the client says they paid.`, turnedOn: "Lee will chase late invoices" },
  { id: "enquiries", label: "Reply to new enquiries", body: "Right after someone fills in your public page: thanks, and that you'll reply within a working day. Only when they left an email.", turnedOn: "Lee will reply to new enquiries" },
  { id: "papers", label: "Proposal and contract nudges", body: `When a proposal, contract or NDA has no answer ${PAPER_DAYS[0]} and ${PAPER_DAYS[1]} days after you sent it. Stops once it's signed or declined.`, turnedOn: "Lee will nudge unanswered papers" },
  { id: "meetings", label: "Meeting reminders", body: "The day before a meeting: the time in India time and the join link.", turnedOn: "Lee will remind clients of meetings" },
  { id: "reviews", label: "Review requests", body: `${REVIEW_AFTER_DAYS} days after a project is marked Complete, with your review link. Never to a client who already reviewed you.`, turnedOn: "Lee will ask for reviews" },
];
const modeName: Record<AutoMode, string> = { off: "Off", ask: "Ask me", auto: "Autopilot" };
const stepWord = (m: OutboxItem) => m.kind === "reminder" ? (["", "1st", "2nd", "Final"][m.step] ?? "") + " reminder" : m.kind === "paper" ? (m.step === 1 ? "1st" : "2nd") + " nudge" : kindLabel[m.kind][0]!.toUpperCase() + kindLabel[m.kind].slice(1);
const statusLook: Record<OutboxItem["status"], { label: string; Icon: typeof Clock; tone: string }> = {
  held: { label: "Waiting for you", Icon: Hand, tone: "text-[oklch(0.7_0.15_70)]" },
  queued: { label: "Waiting", Icon: Clock, tone: "text-primary" },
  sending: { label: "Sending", Icon: Clock, tone: "text-primary" },
  sent: { label: "Sent", Icon: CircleCheck, tone: "text-[oklch(0.6_0.15_148)]" },
  failed: { label: "Didn't send", Icon: TriangleAlert, tone: "text-destructive" },
  skipped: { label: "Not needed", Icon: CircleSlash, tone: "text-muted-foreground" },
  stopped: { label: "Stopped", Icon: OctagonX, tone: "text-muted-foreground" },
};
const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });

export function LeeAutopilot({ onToast }: { onToast: (m: string) => void }) {
  const biz = useBusiness();
  const s = autoSettings(biz.leeAuto);
  const canEdit = useCanEditBusiness();
  const live = usesServerData();
  const [mails, setMails] = useState<OutboxItem[] | null>(null);
  const load = useCallback(() => { if (live) void leeOutboxAction().then(setMails); }, [live]);
  useEffect(load, [load]);

  const save = (patch: Partial<AutoSettings>, msg: string) => { haptic(); setBusiness({ leeAuto: { ...s, ...patch } }); onToast(msg); };
  const stop = async (m: OutboxItem) => {
    setMails((list) => list?.map((x) => (x.id === m.id ? { ...x, status: "stopped" } : x)) ?? null);
    onToast((await stopLeeEmailAction(m.id)) ? "Stopped. Lee leaves this one to you." : "Too late to stop that one.");
    load();
  };
  const send = async (m: OutboxItem) => {
    setMails((list) => list?.map((x) => (x.id === m.id ? { ...x, status: "queued", sendAfter: new Date().toISOString() } : x)) ?? null);
    const r = await sendLeeEmailAction(m.id);
    onToast(r.ok ? (r.sent ? `Sent to ${m.client ?? m.to}` : r.note) : r.message);
    load();
  };

  return (
    <Widget i={0} className="xl:col-span-12" innerClassName="p-5">
      <div className="flex flex-wrap items-start gap-4">
        <span aria-hidden className="h-14 w-14 shrink-0 bg-foreground [mask:url(/icons/mail-line.png)_center/contain_no-repeat]" />
        <div className="min-w-[12rem] flex-1">
          <p className="type-headline">Autopilot</p>
          <p className="type-footnote text-muted-foreground">
            Emails Lee sends for you, even when Quicklee is closed. Ask me: Lee writes it and you tap Send. Autopilot: it goes on its own, and you can stop it in the {HOLD_MINUTES}+ minutes before.
          </p>
        </div>
        <label className={`flex shrink-0 items-center gap-2.5 rounded-full px-3 py-1.5 ${s.paused ? "bg-destructive/10" : "bg-foreground/[0.05]"}`}>
          <Pause className="h-4 w-4" />
          <span className="type-footnote font-medium">{s.paused ? "Lee is paused" : "Pause Lee"}</span>
          {canEdit && <Switch on={s.paused} label="Pause Lee" onChange={(v) => save({ paused: v }, v ? "Lee is paused. Nothing goes out." : "Lee is back on")} />}
        </label>
      </div>

      <ul className="mt-4 flex flex-col">
        {ROWS.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--hairline)] py-3.5 last:border-0">
            <span className="min-w-[14rem] flex-1">
              <span className={`type-callout block font-medium ${s[r.id] === "off" ? "text-muted-foreground" : ""}`}>{r.label}</span>
              <span className="type-footnote block text-muted-foreground">{r.body}</span>
            </span>
            {canEdit ? (
              <Segmented<AutoMode> id={`lee-${r.id}`} size="sm" value={s[r.id]}
                onChange={(v) => save({ [r.id]: v }, v === "auto" ? `Autopilot on: ${r.turnedOn.toLowerCase()}` : v === "ask" ? `${r.label}: Lee writes them, you tap Send` : `${r.label} off`)}
                items={[{ id: "off", label: "Off" }, { id: "ask", label: "Ask me" }, { id: "auto", label: "Autopilot" }]} />
            ) : <span className="type-footnote font-medium text-muted-foreground">{modeName[s[r.id]]}</span>}
          </li>
        ))}
        <li className="flex items-center gap-4 py-3.5">
          <span className="min-w-0 flex-1">
            <span className={`type-callout block font-medium ${s.summary ? "" : "text-muted-foreground"}`}>Morning summary email</span>
            <span className="type-footnote block text-muted-foreground">Around 8:30 each morning, to you: what&rsquo;s late, money owed, today&rsquo;s meetings and what Lee sent. Skipped on days with nothing to say.</span>
          </span>
          {canEdit ? <Switch on={s.summary} label="Morning summary email" onChange={(v) => save({ summary: v }, v ? "Morning summary on" : "Morning summary off")} />
            : <span className="type-footnote font-medium text-muted-foreground">{s.summary ? "On" : "Off"}</span>}
        </li>
      </ul>
      <p className="type-footnote mt-2 rounded-[16px] bg-foreground/[0.035] px-3.5 py-2.5 text-muted-foreground">
        From &ldquo;your studio via Quicklee&rdquo;; replies come to your email. Only to clients with an email, 9:00 to 19:00 India time, Monday to Saturday (enquiry replies 7:00 to 22:00). At most one chasing email per client every {PER_CLIENT_DAYS} days and {DAILY_CAP} emails a day in all. Stop one and Lee leaves it to you.
      </p>

      {live && (
        <section className="mt-5">
          <p className="type-callout font-medium">Lee&rsquo;s emails</p>
          {!mails ? <p className="type-footnote mt-2 text-muted-foreground">Loading…</p>
            : !mails.length ? <p className="type-footnote mt-2 text-muted-foreground">Nothing yet. Emails Lee sends or is about to send show up here for 30 days.</p>
              : (
                <ul className="mt-2 flex flex-col">
                  {mails.map((m) => {
                    const look = statusLook[m.status];
                    return (
                      <li key={m.id} className="flex min-h-14 items-center gap-3 border-b border-[var(--hairline)] py-2.5 last:border-0">
                        <look.Icon className={`h-4 w-4 shrink-0 ${look.tone}`} />
                        <span className="min-w-0 flex-1">
                          <span className="type-subhead block truncate font-medium">{m.subject}</span>
                          <span className="type-footnote block truncate text-muted-foreground">
                            {stepWord(m)} · to {m.client ? `${m.client} (${m.to})` : m.to} · {look.label}{" "}
                            {m.status === "queued" ? `from ${when(m.sendAfter)}, with Lee's next check` : m.status === "held" ? "tap Send to let it go" : when(m.done ?? m.created)}
                            {m.status === "failed" && m.error ? ` · ${m.error}` : ""}
                          </span>
                          {m.reply && m.reply.verdict !== "auto" && (
                            <span className="type-footnote mt-0.5 block truncate font-medium text-primary">↩ Replied: {m.reply.summary}</span>
                          )}
                        </span>
                        {m.status === "held" && canEdit && (
                          <button type="button" onClick={() => void send(m)} className="ink-ball type-footnote h-8 shrink-0 rounded-full px-3 font-medium">Send</button>
                        )}
                        {(m.status === "queued" || m.status === "held") && canEdit && (
                          <button type="button" onClick={() => void stop(m)} className="gloss-btn type-footnote h-8 shrink-0 rounded-full px-3 font-medium">{m.status === "held" ? "Skip" : "Stop"}</button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
        </section>
      )}
      {!canEdit && <p className="type-footnote mt-4 text-muted-foreground">Only the owner or an admin can change Autopilot.</p>}
    </Widget>
  );
}
