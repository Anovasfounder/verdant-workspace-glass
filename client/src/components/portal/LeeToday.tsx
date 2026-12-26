"use client";

// Lee's Today list (stage 1 of the autonomous Lee): what the brain found for the owner, at the top of
// Lee's menu. "Do it" asks Lee to do the work in a new chat (with its usual cards to confirm) and
// hides the card for 3 days; Later hides it until tomorrow morning; ✕ dismisses it. A card goes
// away by itself once the situation ends (paid, signed, moved on). Rules: src/data/lee-brain.ts.
import { AlertTriangle, CalendarClock, Check, Clock, FileClock, IndianRupee, Mail, Sparkles, UserRound, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { leeOutboxAction, leeTodayAction, sendLeeEmailAction, setTodayAction, stopLeeEmailAction, type OutboxItem, type TodayList } from "@/app/actions/lee-today";
import type { TodayItem, TodayKind } from "@/data/lee-brain";

const icon: Record<TodayKind, typeof Clock> = {
  payment_claimed: Check, invoice_late: IndianRupee, invoice_due: IndianRupee, enquiry_new: Sparkles,
  project_late: AlertTriangle, project_risk: Clock, meeting_today: CalendarClock, paper_quiet: FileClock, lead_quiet: UserRound, client_replied: Mail,
};
const urgent = new Set<TodayKind>(["payment_claimed", "invoice_late", "project_late", "enquiry_new", "client_replied"]);

// One list per page, so reopening the menu shows it at once while it refreshes.
let list: TodayList | null = null;
const subs = new Set<() => void>();
export const setTodayList = (next: TodayList) => { list = next; subs.forEach((f) => f()); };
const useList = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => list, () => null);
let loading: Promise<void> | null = null;
export const refreshToday = (fresh = false) =>
  (loading ??= leeTodayAction(fresh).then(setTodayList).catch(() => {}).finally(() => { loading = null; }));

/** 09:00 tomorrow, India time. */
const tomorrowMorning = (now = new Date()) => {
  const india = new Date(now.getTime() + 5.5 * 3_600_000);
  india.setUTCDate(india.getUTCDate() + 1);
  return new Date(`${india.toISOString().slice(0, 10)}T09:00:00+05:30`);
};
const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
};

export function LeeToday({ compact, onAsk, onMore, onOpen }: { compact: boolean; onAsk: (q: string) => void; onMore: () => void; onOpen: (o: NonNullable<TodayItem["open"]>) => void }) {
  const data = useList();
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [waiting, setWaiting] = useState<OutboxItem[]>([]);
  useEffect(() => {
    void refreshToday();
    void leeOutboxAction().then((list) => setWaiting(list.filter((m) => m.status === "queued" || m.status === "held")));
  }, []);
  const items = (data?.items ?? []).filter((i) => !hidden.has(i.key));
  if (!data?.scanned) return null;

  const hide = (key: string, state: "later" | "done", until?: Date) => {
    setHidden((h) => new Set(h).add(key));
    void setTodayAction({ key, state, ...(until ? { until: until.toISOString() } : {}) }).then(() => refreshToday());
  };
  const shown = compact ? items.slice(0, 3) : items;
  const stop = (m: OutboxItem) => {
    setWaiting((w) => w.filter((x) => x.id !== m.id));
    void stopLeeEmailAction(m.id);
  };
  const send = (m: OutboxItem) => {
    setWaiting((w) => w.map((x) => (x.id === m.id ? { ...x, status: "queued" } : x)));
    void sendLeeEmailAction(m.id).then((r) => { if (r.ok && r.sent) setWaiting((w) => w.filter((x) => x.id !== m.id)); });
  };

  return (
    <section aria-label="Today" className="mb-2 px-1">
      <div className="mb-1.5 flex items-baseline justify-between px-1">
        <h3 className="text-xs font-semibold text-muted-foreground">
          Today{items.length ? ` · ${items.length} need${items.length === 1 ? "s" : ""} you` : ""}
        </h3>
        <span className="text-[11px] text-muted-foreground">Lee checked {ago(data.scanned)}</span>
      </div>
      {waiting.map((m) => (
        <div key={m.id} className="mb-1.5 flex items-center gap-2.5 rounded-[18px] bg-primary/[0.08] p-2.5">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary/15 text-primary"><Mail size={14} /></span>
          {m.status === "held" ? (
            <p className="type-footnote min-w-0 flex-1"><span className="font-medium">Lee wrote to {m.client ?? m.to}</span>: {m.subject}. Send it?</p>
          ) : (
            <p className="type-footnote min-w-0 flex-1"><span className="font-medium">Lee will email {m.client ?? m.to}</span>: {m.subject}. Goes out with his next check.</p>
          )}
          {m.status === "held" && <button type="button" onClick={() => send(m)} className="ink-ball type-footnote h-7 shrink-0 rounded-full px-3 font-medium">Send</button>}
          <button type="button" onClick={() => stop(m)} className="gloss-btn type-footnote h-7 shrink-0 rounded-full px-3 font-medium">{m.status === "held" ? "Skip" : "Stop"}</button>
        </div>
      ))}
      {!items.length ? (
        <p className="type-footnote rounded-2xl bg-foreground/[0.04] px-3 py-2.5 text-muted-foreground">Nothing needs you right now. Lee checks again every hour.</p>
      ) : (
        <ul className="space-y-1.5">
          {shown.map((i) => {
            const Icon = icon[i.kind] ?? Clock;
            return (
              <li key={i.key} className="group relative flex gap-2.5 rounded-[18px] bg-foreground/[0.04] p-2.5 pr-8">
                <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full ${urgent.has(i.kind) ? "bg-primary/15 text-primary" : "bg-foreground/[0.07] text-muted-foreground"}`}>
                  <Icon size={14} strokeWidth={2.2} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-medium leading-snug">{i.title}</p>
                  <p className="type-footnote mt-0.5 text-muted-foreground">{i.detail}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {i.ask && (
                      <button type="button" onClick={() => { hide(i.key, "later", new Date(Date.now() + 3 * 86_400_000)); onAsk(i.ask!); }}
                        className="ink-ball type-footnote flex h-7 items-center gap-1 rounded-full px-3 font-medium">
                        <Sparkles size={13} />Do it with Lee
                      </button>
                    )}
                    {i.open && (
                      <button type="button" onClick={() => onOpen(i.open!)} className="gloss-btn type-footnote h-7 rounded-full px-3 font-medium">Open</button>
                    )}
                    <button type="button" onClick={() => hide(i.key, "later", tomorrowMorning())}
                      className="type-footnote h-7 rounded-full px-2.5 font-medium text-muted-foreground hover:text-foreground">Tomorrow</button>
                  </div>
                </div>
                <button type="button" aria-label={`Dismiss: ${i.title}`} title="Dismiss" onClick={() => hide(i.key, "done")}
                  className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full text-muted-foreground hover:bg-foreground/[0.07] hover:text-foreground">
                  <X size={13} />
                </button>
              </li>
            );
          })}
          {compact && items.length > shown.length && (
            <li><button type="button" onClick={onMore} className="px-1 text-[12px] font-medium text-muted-foreground hover:text-foreground">See {items.length - shown.length} more</button></li>
          )}
        </ul>
      )}
    </section>
  );
}
