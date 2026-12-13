import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, CalendarPlus, Check, Clock, Copy, Loader2, Mail, MapPin, Phone, Plug, Trash2, Video, X } from "lucide-react";
import { GlossIcon } from "@/components/brand/GlossIcon";
import {
  countdown, dayGrid, dayLabel, draftStart, durations, hourLabel, effectiveStatus, groupBy, isLive, isoDay, meetLink, meetingModes, modeLabel, monthLabel, splitMeetings,
  statusLabel, timeLabel, timePicks, titlePicks, validateDraft, type Meeting, type MeetingDraft, type MeetingMode, type MeetingStatus,
} from "@/data/meetings";
import { integrationName } from "@/data/settings";
import { automationsStore, clientsStore, meetingsStore } from "@/lib/session";
import { useConnections, useOAuthState, refreshConnections } from "@/lib/connections";
import { cancelMeetingAction } from "@/app/actions/meetings";
import { makeMeeting } from "@/lib/book-meeting";
import { uid, usesServerData } from "@/lib/store";
import { DockPanel } from "./DockPanel";
import { Chips, InkBtn, Label, QuickPicks, areaCls, fieldCls, intent } from "./Forms";
import { haptic, useSheet } from "./Sheet";
import { Pager, Segmented } from "./Widgets";
import { paginate } from "@/data/pipeline";

/**
 * Meeting scheduler (quick dock): book a meeting with a client (who, when, how, optional
 * notes), see what's coming up, and look back through every meeting held.
 * Video meetings need Google Meet or Zoom connected (Settings → Connections). On a real
 * workspace booking creates the meeting on those accounts (a Meet or Zoom link, and a Google
 * Calendar invite emailed to the client); the client sees it in their portal (app.portal_meetings).
 */
type View = "today" | "upcoming" | "history" | "new";
const modeIcon: Record<MeetingMode, typeof Video> = { meet: Video, zoom: Video, call: Phone, office: MapPin };
/** Meetings per page in the dock, so a long list never stretches the panel's scroll forever. */
const PAGE = 6;
const statusTone: Record<MeetingStatus, string> = { scheduled: "tag-sky", done: "tag-lime", cancelled: "tag-lilac", "no-show": "tag-peach" };

/** Re-renders every 30s so countdowns, "Join" and the upcoming/history split stay current. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(t); }, []);
  return now;
}

export function MeetingsPanel({ onClose }: { onClose: () => void }) {
  const list = meetingsStore.use();
  const now = useNow();
  // Opens on Today when something is booked today, else on Upcoming.
  const [view, setView] = useState<View>(() => (dayGrid(list, now).slots.length ? "today" : "upcoming"));
  const [flash, setFlash] = useState<string | null>(null);
  const { upcoming, history } = useMemo(() => splitMeetings(list, now), [list, now]);
  const next = upcoming[0];
  const heldToday = dayGrid(list, now).slots.length;
  const thisMonth = history.filter((m) => effectiveStatus(m, now) === "done" && new Date(m.start).getMonth() === now.getMonth() && new Date(m.start).getFullYear() === now.getFullYear()).length;

  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 2600); return () => clearTimeout(t); }, [flash]);

  return (
    <DockPanel wide title={view === "new" ? "New meeting" : "Meetings"} sub={view === "new" ? "Schedule with a client" : next ? `Next: ${dayLabel(next.start, now)}, ${timeLabel(next.start)}` : heldToday ? "Done for today" : "Nothing coming up"}
      onClose={onClose} head={<GlossIcon name="calendar" className="!h-10 !w-10" />}>
      <AnimatePresence mode="wait" initial={false}>
        {view === "new" ? (
          <motion.div key="new" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} transition={{ duration: 0.18 }}>
            <Scheduler now={now} list={list} onBack={() => setView("upcoming")} onBooked={(m) => { setView("upcoming"); setFlash(`Booked with ${m.clientName.split(" ")[0]} · ${dayLabel(m.start, now)}, ${timeLabel(m.start)}`); }} />
          </motion.div>
        ) : (
          <motion.div key="list" className={view === "today" ? "flex min-h-0 flex-1 flex-col" : ""} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.18 }}>
            {view !== "today" && <div className="mt-4 grid grid-cols-3 gap-2 px-4">
              {[{ n: upcoming.length, l: "Upcoming" }, { n: upcoming.filter((m) => dayLabel(m.start, now) === "Today").length, l: "Left today" }, { n: thisMonth, l: "Held this month" }].map((s) => (
                <div key={s.l} className="capsule rounded-[18px] px-3 py-2"><p className="display-num text-[22px] leading-tight tabular-nums">{s.n}</p><p className="truncate text-[11px] text-muted-foreground">{s.l}</p></div>
              ))}
            </div>}
            <div className={`${view === "today" ? "mt-4" : "mt-3"} flex shrink-0 items-center gap-2 px-4`}>
              <Segmented id="meetings-view" size="sm" fill className="min-w-0 flex-1" value={view} onChange={(v) => setView(v)}
                items={[{ id: "today", label: "Today" }, { id: "upcoming", label: <>Upcoming <span className="tabular-nums opacity-60">{upcoming.length}</span></> }, { id: "history", label: <>History <span className="tabular-nums opacity-60">{history.length}</span></> }]} />
              <motion.button whileTap={{ scale: 0.94 }} onClick={() => { haptic(); setView("new"); }} className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[13px] font-semibold text-ink-foreground">
                <CalendarPlus className="h-4 w-4" />Schedule
              </motion.button>
            </div>
            <AnimatePresence>
              {flash && <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mx-4 mt-3 overflow-hidden"><span className="capsule-done flex items-center gap-2 rounded-[14px] px-3 py-2 text-[12.5px] font-medium"><Check className="h-3.5 w-3.5" strokeWidth={3} />{flash}</span></motion.p>}
            </AnimatePresence>
            {view === "today" ? <Today list={list} now={now} onNew={() => setView("new")} /> : view === "upcoming" ? <Upcoming list={upcoming} now={now} onNew={() => setView("new")} /> : <History list={history} now={now} />}
          </motion.div>
        )}
      </AnimatePresence>
    </DockPanel>
  );
}

/* ---------- Today: the day as an hour grid with a NOW line ---------- */

/** Hour height on the Today grid, px. */
const HOUR = 64;
/** Blocks shorter than this (px) put the title and time on one line. */
const TWO_LINES = 40;
/** A steady hue per client, so the same client reads as the same colour all day. */
const hues = [250, 25, 85, 300, 160, 200];
const hueOf = (id: string) => hues[[...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % hues.length]!;

function Today({ list, now, onNew }: { list: Meeting[]; now: Date; onNew: () => void }) {
  const g = useMemo(() => dayGrid(list, now), [list, now]);
  const scroller = useRef<HTMLDivElement>(null);
  const live = g.slots.find((s) => isLive(s.m, now))?.m;
  const next = g.slots.find((s) => effectiveStatus(s.m, now) === "scheduled" && new Date(s.m.start) > now)?.m;
  const left = g.slots.filter((s) => effectiveStatus(s.m, now) === "scheduled").length;
  const [clock, half] = [now.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }).replace(/\s?[ap]m$/i, ""), now.getHours() < 12 ? "AM" : "PM"];
  // Open where the day is: on NOW while something is still to come, else on the last meeting.
  const last = g.slots[g.slots.length - 1];
  const anchor = left || !last ? g.now : last.top;
  useEffect(() => { const el = scroller.current; if (el) el.scrollTop = Math.max(0, anchor * HOUR - el.clientHeight / 3); }, [anchor, g.slots.length]);
  return (
    <div className="flex min-h-0 flex-1 flex-col px-4 pb-3">
      <div className="mt-3 shrink-0 text-center">
        <p className="leading-none"><span className="display-num text-[40px] tracking-[-0.04em]">{clock}</span> <span className="text-[15px] font-semibold">{half}</span></p>
        <p className="type-footnote mt-1.5 text-muted-foreground">
          {live ? <>Live now: <span className="font-medium text-foreground">{live.title}</span> with {live.clientName.split(" ")[0]}</>
            : next ? <>Next: <span className="font-medium text-foreground">{next.title}</span> at {timeLabel(next.start)} · {countdown(next.start, now).toLowerCase()}</>
            : g.slots.length ? `${g.slots.length === 1 ? "Your meeting" : `All ${g.slots.length} meetings`} today ${g.slots.length === 1 ? "is" : "are"} done` : "Nothing booked today"}
        </p>
        {left > 0 && g.slots.length > 1 && <p className="type-footnote text-muted-foreground">{left} of {g.slots.length} still to go</p>}
      </div>
      {g.slots.length ? (
        <div ref={scroller} className="mt-2 min-h-[140px] flex-1 overflow-y-auto overscroll-contain [mask-image:linear-gradient(transparent,black_16px,black_calc(100%-16px),transparent)] [scrollbar-width:none]">
          <div className="relative my-3" style={{ height: g.hours * HOUR }}>
            {Array.from({ length: g.hours + 1 }, (_, i) => (
              <div key={i} className="absolute inset-x-0 flex items-center gap-2" style={{ top: i * HOUR - 6 }}>
                <span className={`w-11 shrink-0 text-right text-[10.5px] tabular-nums text-muted-foreground/80 ${Math.abs(i - g.now) < 0.3 ? "invisible" : ""}`}>{hourLabel(g.from + i)}</span>
                <span className="h-px flex-1 bg-[var(--hairline)]" />
              </div>
            ))}
            {g.slots.map(({ m, top, height }) => {
              const st = effectiveStatus(m, now);
              const on = isLive(m, now);
              const h = Math.max(height * HOUR - 2, 26);
              const short = h < TWO_LINES;
              const Icon = st === "done" ? Check : modeIcon[m.mode];
              const when = `${timeLabel(m.start)} · ${m.clientName.split(" ")[0]}`;
              return (
                <div key={m.id} title={`${m.title} · ${when}`} className={`day-ev absolute left-14 right-1 z-[2] flex justify-between gap-2 overflow-hidden rounded-[10px] pl-3 pr-2 ${short ? "items-center" : "items-start py-1.5"} ${st !== "scheduled" && !on ? "opacity-70" : ""} ${on ? "day-ev-live" : ""}`}
                  style={{ top: top * HOUR + 1, height: h, ["--h" as string]: hueOf(m.clientId) }}>
                  {short ? (
                    <span className="min-w-0 truncate text-[12px] leading-none"><span className="font-semibold">{m.title}</span> <span className="day-ev-sub">· {when}</span></span>
                  ) : (
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] font-semibold leading-tight">{m.title}</span>
                      <span className="day-ev-sub block truncate text-[11px] leading-tight">{when}</span>
                    </span>
                  )}
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${short ? "" : "mt-0.5"}`} />
                </div>
              );
            })}
            {g.now >= 0 && g.now <= g.hours && (
              <div className="pointer-events-none absolute inset-x-0 z-[1] flex items-center gap-2" style={{ top: g.now * HOUR - 6 }} aria-label={`Now, ${timeLabel(now.toISOString())}`}>
                <span className="w-11 shrink-0 text-right text-[10.5px] font-bold tracking-[0.04em]">NOW</span>
                <span className="h-2 w-2 shrink-0 rounded-full bg-foreground" />
                <span className="-mx-2 h-[1.5px] flex-1 bg-foreground" />
                <span className="h-2 w-2 shrink-0 rounded-full bg-foreground" />
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-6 flex flex-col items-center text-center">
          <p className="text-[12.5px] text-muted-foreground">Meetings you book for today show on a timeline here.</p>
          <button onClick={onNew} className="gloss-btn mt-4 h-9 rounded-full px-4 text-[13px] font-medium">Schedule a meeting</button>
        </div>
      )}
    </div>
  );
}

/* ---------- Upcoming ---------- */

function Upcoming({ list, now, onNew }: { list: Meeting[]; now: Date; onNew: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [page, setPage] = useState(1);
  const { items, page: at, pages } = paginate(list, page, PAGE);
  const set = (id: string, status: MeetingStatus) => { haptic(12); meetingsStore.set((l) => l.map((m) => (m.id === id ? { ...m, status } : m))); setOpen(null); };
  const cancel = async (m: Meeting) => {
    setNote("");
    if (m.googleEventId || m.zoomId) {
      setCancelling(m.id);
      const r = await cancelMeetingAction({ ...(m.googleEventId && { googleEventId: m.googleEventId }), ...(m.zoomId && { zoomId: m.zoomId }) });
      setCancelling(null);
      const failed = r.ok ? r.data : ["the meeting apps"];
      if (failed.length) setNote(`Cancelled here, but couldn't remove it from ${failed.join(" and ")}. Remove it there too.`);
    }
    set(m.id, "cancelled");
  };
  const copy = (link: string) => { void navigator.clipboard?.writeText(link); setNote("Link copied"); };
  if (!list.length) return (
    <div className="flex flex-col items-center px-6 pb-6 pt-8 text-center">
      <GlossIcon name="calendar" className="!h-14 !w-14" />
      <p className="mt-3 text-[14px] font-medium">No meetings coming up</p>
      <p className="text-[12.5px] text-muted-foreground">Book a call with a client and it shows here.</p>
      <button onClick={onNew} className="gloss-btn mt-4 h-9 rounded-full px-4 text-[13px] font-medium">Schedule a meeting</button>
    </div>
  );
  return (
    <div className="px-4 pb-4 pt-1">
      {note && <p role="status" className="type-footnote mt-3 rounded-[12px] bg-foreground/[0.04] px-3 py-2">{note}</p>}
      {groupBy(items, (m) => dayLabel(m.start, now)).map((g) => (
        <section key={g.label} className="mt-3">
          <p className="mb-1.5 px-1 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{g.label}</p>
          <ul className="flex flex-col gap-2">
            {g.items.map((m) => {
              const Icon = modeIcon[m.mode];
              const live = isLive(m, now);
              const expanded = open === m.id;
              return (
                <motion.li key={m.id} layout="position" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }} className="widget rounded-[22px] p-1">
                  <div className="widget-inner rounded-[18px]">
                    <button type="button" onClick={() => setOpen(expanded ? null : m.id)} aria-expanded={expanded} className="flex w-full items-center gap-3 p-2.5 text-left">
                      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-[14px] text-center leading-none ${live ? "bg-success text-primary-foreground" : "bg-ink text-ink-foreground"}`}>
                        <span><span className="block text-[13px] font-semibold tabular-nums">{timeLabel(m.start).replace(/\s?[ap]m/i, "")}</span><span className="mt-0.5 block text-[9.5px] uppercase opacity-70">{/pm/i.test(timeLabel(m.start)) ? "pm" : "am"}</span></span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-medium">{m.title}</span>
                        <span className="flex items-center gap-1 truncate text-[12px] text-muted-foreground"><Icon className="h-3 w-3 shrink-0" />{m.clientName} · {m.minutes} min</span>
                      </span>
                      <span className={`shrink-0 text-[11.5px] font-medium ${live ? "text-primary" : "text-muted-foreground"}`}>{live ? "Live" : countdown(m.start, now)}</span>
                    </button>
                    <AnimatePresence initial={false}>
                      {expanded && (
                        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.18 }} className="overflow-hidden">
                          <div className="border-t border-[var(--hairline)] px-3 pb-3 pt-2.5">
                            <p className="text-[12px] text-muted-foreground">{m.company} · {modeLabel[m.mode]} · {dayLabel(m.start, now)}, {timeLabel(m.start)}</p>
                            <p className={`mt-1.5 text-[12.5px] ${m.notes ? "" : "text-muted-foreground"}`}>{m.notes || "No notes."}</p>
                            {m.invited && <p className="mt-1.5 flex items-center gap-1 text-[11.5px] text-muted-foreground"><Mail className="h-3 w-3" />Calendar invite emailed to {m.clientName.split(" ")[0]}</p>}
                            <div className="mt-3 flex flex-wrap gap-2">
                              {m.link && <a href={m.link} target="_blank" rel="noopener noreferrer" className={`flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold ${live ? "bg-success text-primary-foreground" : "gloss-btn"}`}><Video className="h-3.5 w-3.5" />Join</a>}
                              {m.link && <button onClick={() => copy(m.link!)} aria-label="Copy meeting link" className="capsule grid h-8 w-8 place-items-center"><Copy className="h-3.5 w-3.5" /></button>}
                              <button onClick={() => set(m.id, "done")} className="capsule flex h-8 items-center gap-1.5 px-3 text-[12px] font-medium"><Check className="h-3.5 w-3.5" />Mark held</button>
                              <button onClick={() => void cancel(m)} disabled={cancelling === m.id} className="ml-auto flex h-8 items-center gap-1 rounded-full px-2.5 text-[12px] font-medium text-muted-foreground hover:text-destructive disabled:opacity-60">{cancelling === m.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}Cancel</button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </motion.li>
              );
            })}
          </ul>
        </section>
      ))}
      <Pager page={at} pages={pages} onChange={(p) => { setPage(p); setOpen(null); }} className="mt-4" />
    </div>
  );
}

/* ---------- History ---------- */

function History({ list, now }: { list: Meeting[]; now: Date }) {
  const [who, setWho] = useState("all");
  const [editing, setEditing] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const remove = (id: string) => { haptic(14); meetingsStore.set((l) => l.filter((x) => x.id !== id)); setDeleting(null); };
  const people = useMemo(() => [...new Map(list.map((m) => [m.clientId, m.clientName.split(" ")[0]!])).entries()], [list]);
  const shown = who === "all" || !people.some(([id]) => id === who) ? list : list.filter((m) => m.clientId === who);
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [who]);
  const { items, page: at, pages } = paginate(shown, page, PAGE);
  const save = (id: string) => { meetingsStore.set((l) => l.map((m) => (m.id === id ? { ...m, outcome: note.trim() || undefined, status: effectiveStatus(m, now) } : m))); setEditing(null); };
  if (!list.length) return <p className="px-6 py-10 text-center text-[13px] text-muted-foreground">Meetings you've held show up here.</p>;
  return (
    <div className="px-4 pb-4">
      {people.length > 1 && (
        <Segmented id="meetings-history-who" size="sm" className="mt-3" value={who} onChange={setWho}
          items={[{ id: "all", label: "Everyone" }, ...people.map(([id, label]) => ({ id, label }))]} />
      )}
      {groupBy(items, (m) => monthLabel(m.start)).map((g) => (
        <section key={g.label} className="mt-4">
          <p className="mb-1.5 flex justify-between px-1 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground"><span>{g.label}</span><span className="tabular-nums">{shown.filter((m) => monthLabel(m.start) === g.label).length}</span></p>
          <ol className="relative ml-2 border-l border-[var(--hairline)] pl-4">
            <AnimatePresence initial={false}>
            {g.items.map((m) => {
              const st = effectiveStatus(m, now);
              return (
                <motion.li key={m.id} layout="position" exit={{ opacity: 0, height: 0 }} className="group relative pb-3 last:pb-0">
                  <span className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-[var(--surface,white)] ${st === "done" ? "bg-primary" : "bg-foreground/25"}`} />
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-[13.5px] font-medium ${st === "cancelled" ? "text-muted-foreground line-through decoration-muted-foreground/40" : ""}`}>{m.title}</p>
                      <p className="flex items-center gap-1 truncate text-[12px] text-muted-foreground"><Clock className="h-3 w-3 shrink-0" />{dayLabel(m.start, now)}, {timeLabel(m.start)} · {m.clientName}</p>
                    </div>
                    <span className={`tag ${statusTone[st]} shrink-0 px-2 py-0.5 text-[11px] font-medium`}>{statusLabel[st]}</span>
                    <button type="button" onClick={() => setDeleting(deleting === m.id ? null : m.id)} aria-label={`Delete ${m.title}`} aria-expanded={deleting === m.id}
                      className={`-mr-1 grid h-7 w-7 shrink-0 place-items-center rounded-full transition-[opacity,color,background-color] hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 ${deleting === m.id ? "bg-destructive/10 text-destructive opacity-100" : "text-muted-foreground sm:opacity-0 sm:group-hover:opacity-100"}`}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <AnimatePresence initial={false}>
                    {deleting === m.id && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.16 }} className="overflow-hidden">
                        <div role="alertdialog" aria-label="Delete meeting" className="mt-2 flex items-center gap-2 rounded-[14px] bg-destructive/[0.08] py-1.5 pl-3 pr-1.5">
                          <p className="min-w-0 flex-1 text-[12.5px]">Delete this meeting{m.outcome ? " and its notes" : ""}?</p>
                          <button type="button" onClick={() => setDeleting(null)} className="h-8 shrink-0 rounded-full px-3 text-[12px] font-medium text-muted-foreground hover:text-foreground">Keep</button>
                          <motion.button type="button" autoFocus whileTap={{ scale: 0.95 }} onClick={() => remove(m.id)} className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-destructive px-3 text-[12px] font-semibold text-white"><Trash2 className="h-3.5 w-3.5" />Delete</motion.button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  {editing === m.id ? (
                    <form onSubmit={(e) => { e.preventDefault(); save(m.id); }} className="mt-2 flex gap-2">
                      <input autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was agreed? (your client sees this)" aria-label="Meeting outcome" className={`${fieldCls} !h-10 min-w-0 flex-1 !text-[13px]`} />
                      <button aria-label="Save" className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-ink text-ink-foreground"><Check className="h-4 w-4" /></button>
                    </form>
                  ) : m.outcome ? (
                    <button onClick={() => { setEditing(m.id); setNote(m.outcome ?? ""); }} className="mt-1.5 block w-full rounded-[12px] bg-foreground/[0.04] px-3 py-2 text-left text-[12.5px]">{m.outcome}</button>
                  ) : st === "done" ? (
                    <button onClick={() => { setEditing(m.id); setNote(""); }} className="mt-1 text-[12px] font-medium text-primary">+ Add what was agreed</button>
                  ) : null}
                </motion.li>
              );
            })}
            </AnimatePresence>
          </ol>
        </section>
      ))}
      <Pager page={at} pages={pages} onChange={(p) => { setPage(p); setEditing(null); setDeleting(null); }} className="mt-4" />
    </div>
  );
}

/* ---------- Schedule a meeting ---------- */

function Scheduler({ now, list, onBack, onBooked }: { now: Date; list: Meeting[]; onBack: () => void; onBooked: (m: Meeting) => void }) {
  const clients = clientsStore.use().filter((c) => c.status !== "past");
  const conns = useConnections();
  const real = usesServerData();
  const oauth = useOAuthState();
  const [room, setRoom] = useState("");
  const autos = automationsStore.use();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const { open: openSheet } = useSheet();
  const days = useMemo(() => Array.from({ length: 6 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)), [now]);
  const [d, setD] = useState<MeetingDraft>({ clientId: "", date: isoDay(days[1]!), time: "11:30", minutes: 30, mode: conns["google-meet"] ? "meet" : "call", title: "", notes: "" });
  const [tried, setTried] = useState(false);
  const patch = (p: Partial<MeetingDraft>) => setD((x) => ({ ...x, ...p }));
  const error = validateDraft(d, list, now);
  const mode = meetingModes.find((m) => m.id === d.mode)!;
  const missing = mode.needs && !conns[mode.needs] ? mode.needs : null;
  const manual = real && missing === "google-meet";
  const link = manual ? meetLink(room) : undefined;
  const blocked = !!missing && !link;
  const toCalendar = !!conns["google-calendar"] && (d.mode === "meet" || autos["meeting-scheduler"] !== false);
  const connect = () => { intent.set("settings:connections"); openSheet("settings"); };

  const book = async () => {
    setTried(true); setFailure("");
    if (error || blocked || busy) return;
    const c = clients.find((x) => x.id === d.clientId);
    if (!c) { setFailure("Choose an active client."); return; }
    let m: Meeting = { id: uid("m"), clientId: c.id, clientName: c.name, company: c.company, title: d.title.trim() || "Catch-up", start: draftStart(d)!.toISOString(), minutes: d.minutes, mode: d.mode, notes: d.notes.trim(), status: "scheduled" };
    // A real workspace makes the meeting on the connected accounts first: no link, no booking.
    if (link) m.link = link;
    else {
      setBusy(true);
      const r = await makeMeeting(m, c, { real, toCalendar }).finally(() => setBusy(false));
      if (!r.ok) { setFailure(r.message); return; }
      m = r.meeting;
    }
    meetingsStore.set((l) => [...l, m]);
    haptic(16); onBooked(m);
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); void book(); }} className="space-y-5 px-5 pb-5 pt-4">
      <button type="button" onClick={onBack} className="-mt-1 flex items-center gap-1 text-[12.5px] font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="h-3.5 w-3.5" />Meetings</button>

      <Label label="With which client?" group error={tried && !d.clientId ? "Pick a client." : undefined}>
        <Chips items={clients.map((c) => ({ id: c.id, label: <span className="flex flex-col items-start leading-tight"><span>{c.name.split(" ")[0]}</span><span className="text-[10.5px] font-normal opacity-60">{c.company}</span></span> }))}
          value={d.clientId} onChange={(id) => patch({ clientId: id })} />
      </Label>

      <Label label="What's it about?" hint="Optional">
        <input value={d.title} onChange={(e) => patch({ title: e.target.value })} placeholder="Catch-up" className={fieldCls} />
        <QuickPicks items={titlePicks} value={d.title as (typeof titlePicks)[number]} onPick={(t) => patch({ title: t })} />
      </Label>

      <Label label="Date">
        <input type="date" value={d.date} min={isoDay(now)} onChange={(e) => patch({ date: e.target.value })} className={fieldCls} />
        <QuickPicks items={days.map(isoDay)} value={d.date} onPick={(v) => patch({ date: v })} format={(v) => dayLabel(`${v}T12:00:00`, now).replace(/,.*$/, "")} />
      </Label>

      <div className="grid grid-cols-2 gap-3">
        <Label label="Time">
          <input type="time" value={d.time} onChange={(e) => patch({ time: e.target.value })} className={fieldCls} />
        </Label>
        <Label label="Length">
          <select value={d.minutes} onChange={(e) => patch({ minutes: +e.target.value })} aria-label="Length" className={fieldCls}>
            {durations.map((m) => <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} h${m % 60 ? ` ${m % 60}` : ""}`}</option>)}
          </select>
        </Label>
      </div>
      <QuickPicks items={timePicks} value={d.time as (typeof timePicks)[number]} onPick={(t) => patch({ time: t })} format={(t) => timeLabel(`2026-01-01T${t}:00`)} />

      <Label label="Where" group>
        <Chips items={meetingModes.map((m) => ({ id: m.id, label: m.label }))} value={d.mode} onChange={(v) => patch({ mode: v })} />
        {missing && (
          <div className="mt-2.5 space-y-2 rounded-[14px] bg-muted/60 p-3 type-footnote">
            {!real ? <button type="button" onClick={connect} className="font-semibold text-primary">Connect {integrationName[missing]}</button>
              : !oauth ? <button type="button" onClick={() => void refreshConnections()} className="font-semibold text-primary">Check connection</button>
              : oauth.configured[manual ? "google" : "zoom"] ? (
                <>
                  <a href={manual ? "/api/connect/google" : "/api/connect/zoom"} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-primary">
                    <Plug className="h-4 w-4" />Connect {integrationName[missing]}
                  </a>
                  <p>Sign in on the new tab, then return here to finish booking.</p>
                </>
              ) : <p>Automatic {integrationName[missing]} links aren’t set up yet.</p>}
            {manual && <>
              <p><a className="font-semibold text-primary" href="https://meet.google.com/" target="_blank" rel="noopener noreferrer">Open Google Meet</a> to create a meeting for later, or use an existing room.</p>
              <input aria-label="Google Meet link or code" className={fieldCls} placeholder="Meet link or abc-defg-hij" value={room} onChange={(e) => setRoom(e.target.value)} />
              {blocked && (tried || room.trim()) && <p role="alert" className="text-destructive">Enter a Google Meet link or meeting code.</p>}
            </>}
          </div>
        )}
      </Label>

      <Label label="Notes" hint="Optional · your client sees these">
        <textarea value={d.notes} onChange={(e) => patch({ notes: e.target.value })} rows={3} placeholder="Agenda, links, things to bring…" className={areaCls} />
      </Label>

      <div className="space-y-3">
        {tried && error && d.clientId && <p role="alert" className="type-footnote text-destructive">{error}</p>}
        {failure && <p role="alert" className="type-footnote text-destructive">{failure}</p>}
        <p className="flex items-start gap-2 text-[12px] text-muted-foreground">
          <CalendarPlus className="mt-px h-3.5 w-3.5 shrink-0" />
          {toCalendar ? <span>Goes into your Google Calendar{clients.find((x) => x.id === d.clientId)?.email ? " and the client gets an email invite" : ""}. It also shows in their portal.</span>
            : manual ? <span>The link will appear in the client’s portal. No calendar invite will be sent.</span>
            : real && (!oauth?.configured.google || conns["google-calendar"]) ? <span>Shows in the client’s portal.</span>
            : <span>Shows in the client's portal. <button type="button" onClick={connect} className="font-semibold text-primary">Connect Google Calendar</button> to email them an invite too.</span>}
        </p>
        <InkBtn type="submit" full disabled={busy || (tried && (!!error || blocked))}>{busy ? (d.mode === "zoom" ? "Creating Zoom meeting…" : d.mode === "meet" ? "Creating Google Meet…" : "Booking…") : "Book meeting"}</InkBtn>
      </div>
    </form>
  );
}
