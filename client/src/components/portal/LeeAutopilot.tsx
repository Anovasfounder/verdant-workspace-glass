"use client";

// Settings → Lee → Autopilot (stage 2 of the autonomous Lee, src/data/lee-autopilot.ts): payment
// reminders Lee emails on his own, the morning summary, a Pause switch, and every email Lee sent
// or is about to send, with Stop. Saved in the business record (owner and admins change it).
import { CircleCheck, CircleSlash, Clock, Mail, OctagonX, Pause, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { leeOutboxAction, stopLeeEmailAction, type OutboxItem } from "@/app/actions/lee-today";
import { autoSettings, DAILY_CAP, HOLD_MINUTES, LADDER, PER_CLIENT_DAYS, type AutoSettings } from "@/data/lee-autopilot";
import { setBusiness, useBusiness, useCanEditBusiness } from "@/lib/business";
import { usesServerData } from "@/lib/store";
import { haptic } from "./Sheet";
import { Segmented, Switch, Widget } from "./Widgets";

const modeText: Record<AutoSettings["reminders"], string> = {
  off: "Lee doesn't chase payments. You'll still see late invoices in Today.",
  ask: "Late invoices show up in Today with Do it with Lee: Lee writes the reminder, you send it.",
  auto: `Lee emails your client when an invoice is ${LADDER[0]}, ${LADDER[1]} and ${LADDER[2]} days late: friendly, then firmer, then final. It stops the moment it's paid or the client says they paid.`,
};
const stepWord = ["Summary", "1st reminder", "2nd reminder", "Final reminder"];
const statusLook: Record<OutboxItem["status"], { label: string; Icon: typeof Clock; tone: string }> = {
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
    onToast((await stopLeeEmailAction(m.id)) ? "Stopped. Lee won't chase that invoice again." : "Too late to stop that one.");
    load();
  };

  return (
    <Widget i={0} className="xl:col-span-12" innerClassName="p-5">
      <div className="flex flex-wrap items-start gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-[18px] bg-primary/12 text-primary"><Mail className="h-7 w-7" /></span>
        <div className="min-w-[12rem] flex-1">
          <p className="type-headline">Autopilot</p>
          <p className="type-footnote text-muted-foreground">
            Things Lee does on his own, even when Quicklee is closed. Everything he sends is listed below, and you can stop any email in the {HOLD_MINUTES}+ minutes before it goes.
          </p>
        </div>
        <label className={`flex shrink-0 items-center gap-2.5 rounded-full px-3 py-1.5 ${s.paused ? "bg-destructive/10" : "bg-foreground/[0.05]"}`}>
          <Pause className="h-4 w-4" />
          <span className="type-footnote font-medium">{s.paused ? "Lee is paused" : "Pause Lee"}</span>
          {canEdit && <Switch on={s.paused} label="Pause Lee" onChange={(v) => save({ paused: v }, v ? "Lee is paused. Nothing goes out." : "Lee is back on")} />}
        </label>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <section className="rounded-[20px] bg-foreground/[0.035] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="type-callout font-medium">Payment reminders</p>
            {canEdit ? (
              <Segmented<AutoSettings["reminders"]> id="lee-reminders" size="sm" value={s.reminders}
                onChange={(v) => save({ reminders: v }, v === "auto" ? "Autopilot on: Lee will chase late invoices by email" : v === "ask" ? "Lee will ask you first" : "Payment reminders off")}
                items={[{ id: "off", label: "Off" }, { id: "ask", label: "Ask me" }, { id: "auto", label: "Autopilot" }]} />
            ) : <span className="type-footnote font-medium text-muted-foreground">{s.reminders === "auto" ? "Autopilot" : s.reminders === "ask" ? "Ask me" : "Off"}</span>}
          </div>
          <p className="type-footnote mt-2 text-muted-foreground">{modeText[s.reminders]}</p>
          {s.reminders === "auto" && (
            <ul className="type-footnote mt-3 space-y-1 text-muted-foreground">
              <li>• From “your studio via Quicklee”; replies come to your email.</li>
              <li>• Only to clients with an email, 9:00 to 19:00 India time, Monday to Saturday.</li>
              <li>• At most one email per client every {PER_CLIENT_DAYS} days, and {DAILY_CAP} a day in all.</li>
              <li>• Stop one and Lee leaves that invoice to you.</li>
            </ul>
          )}
        </section>
        <section className="rounded-[20px] bg-foreground/[0.035] p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="type-callout font-medium">Morning summary email</p>
            {canEdit ? <Switch on={s.summary} label="Morning summary email" onChange={(v) => save({ summary: v }, v ? "Morning summary on" : "Morning summary off")} />
              : <span className="type-footnote font-medium text-muted-foreground">{s.summary ? "On" : "Off"}</span>}
          </div>
          <p className="type-footnote mt-2 text-muted-foreground">
            Around 8:30 each morning, to the owner: what&rsquo;s late, money owed, today&rsquo;s meetings and what Lee sent. Skipped on days with nothing to say.
          </p>
        </section>
      </div>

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
                            {stepWord[m.step]} · to {m.client ? `${m.client} (${m.to})` : m.to} · {look.label}{" "}
                            {m.status === "queued" ? `from ${when(m.sendAfter)}, with Lee's next check` : when(m.done ?? m.created)}
                            {m.status === "failed" && m.error ? ` · ${m.error}` : ""}
                          </span>
                        </span>
                        {m.status === "queued" && canEdit && (
                          <button type="button" onClick={() => void stop(m)} className="gloss-btn type-footnote h-8 shrink-0 rounded-full px-3 font-medium">Stop</button>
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
