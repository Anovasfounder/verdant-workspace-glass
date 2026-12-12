import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, CalendarPlus, Check, Clock, MapPin, Phone, Plug, Video, X } from "lucide-react";
import { GlossIcon } from "@/components/brand/GlossIcon";
import {
  countdown, dayLabel, draftStart, durations, effectiveStatus, groupBy, isLive, isoDay, meetingModes, modeLabel, monthLabel, splitMeetings,
  statusLabel, timeLabel, timePicks, titlePicks, validateDraft, type Meeting, type MeetingDraft, type MeetingMode, type MeetingStatus,
} from "@/data/meetings";
import { integrationName } from "@/data/settings";
import { automationsStore, clientsStore, connectionsStore, meetingsStore } from "@/lib/session";
import { uid } from "@/lib/store";
import { DockPanel } from "./DockPanel";
import { Chips, InkBtn, Label, QuickPicks, areaCls, fieldCls, intent } from "./Forms";
import { haptic, useSheet } from "./Sheet";
import { Segmented } from "./Widgets";

/**
 * Meeting scheduler (quick dock): book a meeting with a client (who, when, how, optional
 * notes), see what's coming up, and look back through every meeting held.
 * Video meetings need Google Meet or Zoom connected (Settings → Connections).
 */
type View = "upcoming" | "history" | "new";
const modeIcon: Record<MeetingMode, typeof Video> = { meet: Video, zoom: Video, call: Phone, office: MapPin };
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
  const [view, setView] = useState<View>("upcoming");
  const [flash, setFlash] = useState<string | null>(null);
  const { upcoming, history } = useMemo(() => splitMeetings(list, now), [list, now]);
  const next = upcoming[0];
  const thisMonth = history.filter((m) => effectiveStatus(m, now) === "done" && new Date(m.start).getMonth() === now.getMonth() && new Date(m.start).getFullYear() === now.getFullYear()).length;

  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(null), 2600); return () => clearTimeout(t); }, [flash]);

  return (
    <DockPanel wide title={view === "new" ? "New meeting" : "Meetings"} sub={view === "new" ? "Schedule with a client" : next ? `Next: ${dayLabel(next.start, now)}, ${timeLabel(next.start)}` : "Nothing booked yet"}
      onClose={onClose} head={<GlossIcon name="calendar" className="!h-10 !w-10" />}>
      <AnimatePresence mode="wait" initial={false}>
        {view === "new" ? (
          <motion.div key="new" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} transition={{ duration: 0.18 }}>
            <Scheduler now={now} list={list} onBack={() => setView("upcoming")} onBooked={(m) => { setView("upcoming"); setFlash(`Booked with ${m.clientName.split(" ")[0]} · ${dayLabel(m.start, now)}, ${timeLabel(m.start)}`); }} />
          </motion.div>
        ) : (
          <motion.div key="list" initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.18 }}>
            <div className="mt-4 grid grid-cols-3 gap-2 px-4">
              {[{ n: upcoming.length, l: "Upcoming" }, { n: upcoming.filter((m) => dayLabel(m.start, now) === "Today").length, l: "Today" }, { n: thisMonth, l: "Held this month" }].map((s) => (
                <div key={s.l} className="capsule rounded-[18px] px-3 py-2"><p className="display-num text-[22px] leading-tight tabular-nums">{s.n}</p><p className="truncate text-[11px] text-muted-foreground">{s.l}</p></div>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2 px-4">
              <Segmented id="meetings-view" size="sm" fill className="min-w-0 flex-1" value={view} onChange={(v) => setView(v)}
                items={[{ id: "upcoming", label: <>Upcoming <span className="tabular-nums opacity-60">{upcoming.length}</span></> }, { id: "history", label: <>History <span className="tabular-nums opacity-60">{history.length}</span></> }]} />
              <motion.button whileTap={{ scale: 0.94 }} onClick={() => { haptic(); setView("new"); }} className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[13px] font-semibold text-ink-foreground">
                <CalendarPlus className="h-4 w-4" />Schedule
              </motion.button>
            </div>
            <AnimatePresence>
              {flash && <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mx-4 mt-3 overflow-hidden"><span className="capsule-done flex items-center gap-2 rounded-[14px] px-3 py-2 text-[12.5px] font-medium"><Check className="h-3.5 w-3.5" strokeWidth={3} />{flash}</span></motion.p>}
            </AnimatePresence>
            {view === "upcoming" ? <Upcoming list={upcoming} now={now} onNew={() => setView("new")} /> : <History list={history} now={now} />}
          </motion.div>
        )}
      </AnimatePresence>
    </DockPanel>
  );
}

/* ---------- Upcoming ---------- */

function Upcoming({ list, now, onNew }: { list: Meeting[]; now: Date; onNew: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const set = (id: string, status: MeetingStatus) => { haptic(12); meetingsStore.set((l) => l.map((m) => (m.id === id ? { ...m, status } : m))); setOpen(null); };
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
      {groupBy(list, (m) => dayLabel(m.start, now)).map((g) => (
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
                            <div className="mt-3 flex gap-2">
                              {(m.mode === "meet" || m.mode === "zoom") && <button onClick={() => window.open(m.mode === "meet" ? "https://meet.google.com/new" : "https://zoom.us/join", "_blank", "noopener")} className={`flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold ${live ? "bg-success text-primary-foreground" : "gloss-btn"}`}><Video className="h-3.5 w-3.5" />Join</button>}
                              <button onClick={() => set(m.id, "done")} className="capsule flex h-8 items-center gap-1.5 px-3 text-[12px] font-medium"><Check className="h-3.5 w-3.5" />Mark held</button>
                              <button onClick={() => set(m.id, "cancelled")} className="ml-auto flex h-8 items-center gap-1 rounded-full px-2.5 text-[12px] font-medium text-muted-foreground hover:text-destructive"><X className="h-3.5 w-3.5" />Cancel</button>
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
    </div>
  );
}

/* ---------- History ---------- */

function History({ list, now }: { list: Meeting[]; now: Date }) {
  const [who, setWho] = useState("all");
  const [editing, setEditing] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const people = useMemo(() => [...new Map(list.map((m) => [m.clientId, m.clientName.split(" ")[0]!])).entries()], [list]);
  const shown = who === "all" ? list : list.filter((m) => m.clientId === who);
  const save = (id: string) => { meetingsStore.set((l) => l.map((m) => (m.id === id ? { ...m, outcome: note.trim() || undefined, status: effectiveStatus(m, now) } : m))); setEditing(null); };
  if (!list.length) return <p className="px-6 py-10 text-center text-[13px] text-muted-foreground">Meetings you've held show up here.</p>;
  return (
    <div className="px-4 pb-4">
      <div className="mt-3 flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
        {[["all", "Everyone"] as const, ...people].map(([id, label]) => (
          <button key={id} onClick={() => setWho(id)} aria-pressed={who === id} className={`h-8 shrink-0 rounded-full px-3 text-[12px] font-medium transition-colors ${who === id ? "bg-ink text-ink-foreground" : "capsule text-muted-foreground"}`}>{label}</button>
        ))}
      </div>
      {groupBy(shown, (m) => monthLabel(m.start)).map((g) => (
        <section key={g.label} className="mt-4">
          <p className="mb-1.5 flex justify-between px-1 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground"><span>{g.label}</span><span className="tabular-nums">{g.items.length}</span></p>
          <ol className="relative ml-2 border-l border-[var(--hairline)] pl-4">
            {g.items.map((m) => {
              const st = effectiveStatus(m, now);
              return (
                <li key={m.id} className="relative pb-3 last:pb-0">
                  <span className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-[var(--surface,white)] ${st === "done" ? "bg-primary" : "bg-foreground/25"}`} />
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-[13.5px] font-medium ${st === "cancelled" ? "text-muted-foreground line-through decoration-muted-foreground/40" : ""}`}>{m.title}</p>
                      <p className="flex items-center gap-1 truncate text-[12px] text-muted-foreground"><Clock className="h-3 w-3 shrink-0" />{dayLabel(m.start, now)}, {timeLabel(m.start)} · {m.clientName}</p>
                    </div>
                    <span className={`tag ${statusTone[st]} shrink-0 px-2 py-0.5 text-[11px] font-medium`}>{statusLabel[st]}</span>
                  </div>
                  {editing === m.id ? (
                    <form onSubmit={(e) => { e.preventDefault(); save(m.id); }} className="mt-2 flex gap-2">
                      <input autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was agreed?" aria-label="Meeting outcome" className={`${fieldCls} !h-10 min-w-0 flex-1 !text-[13px]`} />
                      <button aria-label="Save" className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-ink text-ink-foreground"><Check className="h-4 w-4" /></button>
                    </form>
                  ) : m.outcome ? (
                    <button onClick={() => { setEditing(m.id); setNote(m.outcome ?? ""); }} className="mt-1.5 block w-full rounded-[12px] bg-foreground/[0.04] px-3 py-2 text-left text-[12.5px]">{m.outcome}</button>
                  ) : st === "done" ? (
                    <button onClick={() => { setEditing(m.id); setNote(""); }} className="mt-1 text-[12px] font-medium text-primary">+ Add what was agreed</button>
                  ) : null}
                  <button className="type-footnote ml-2 text-destructive" onClick={()=>{if(confirm("Delete this meeting from history?"))meetingsStore.set(list=>list.filter(item=>item.id!==m.id));}}>Delete meeting</button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

/* ---------- Schedule a meeting ---------- */

function Scheduler({ now, list, onBack, onBooked }: { now: Date; list: Meeting[]; onBack: () => void; onBooked: (m: Meeting) => void }) {
  const clients = clientsStore.use().filter((c) => c.status !== "past");
  const conns = connectionsStore.use();
  const autos = automationsStore.use();
  const { open: openSheet } = useSheet();
  const days = useMemo(() => Array.from({ length: 6 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)), [now]);
  const [d, setD] = useState<MeetingDraft>({ clientId: "", date: isoDay(days[1]!), time: "11:30", minutes: 30, mode: conns["google-meet"] ? "meet" : "call", title: "", notes: "" });
  const [tried, setTried] = useState(false);
  const patch = (p: Partial<MeetingDraft>) => setD((x) => ({ ...x, ...p }));
  const error = validateDraft(d, list, now);
  const mode = meetingModes.find((m) => m.id === d.mode)!;
  const missing = mode.needs && !conns[mode.needs] ? mode.needs : null;
  const toCalendar = !!conns["google-calendar"] && autos["meeting-scheduler"] !== false;
  const connect = () => { intent.set("settings:connections"); openSheet("settings"); };

  const book = () => {
    setTried(true);
    if (error || missing) return;
    const c = clients.find((x) => x.id === d.clientId)!;
    const m: Meeting = { id: uid("m"), clientId: c.id, clientName: c.name, company: c.company, title: d.title.trim() || "Catch-up", start: draftStart(d)!.toISOString(), minutes: d.minutes, mode: d.mode, notes: d.notes.trim(), status: "scheduled" };
    meetingsStore.set((l) => [...l, m]);
    haptic(16); onBooked(m);
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); book(); }} className="space-y-5 px-5 pb-5 pt-4">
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
          <div className="mt-2.5 flex items-center gap-2 rounded-[10px] border border-dashed border-foreground/20 px-3 py-2.5 text-[12.5px]">
            <Plug className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1">Connect {integrationName[missing]} to add a video link.</span>
            <button type="button" onClick={connect} className="shrink-0 font-semibold text-primary">Connect</button>
          </div>
        )}
      </Label>

      <Label label="Notes" hint="Optional">
        <textarea value={d.notes} onChange={(e) => patch({ notes: e.target.value })} rows={3} placeholder="Agenda, links, things to bring…" className={areaCls} />
      </Label>

      <div className="space-y-3">
        {tried && error && d.clientId && <p role="alert" className="type-footnote text-destructive">{error}</p>}
        <p className="flex items-start gap-2 text-[12px] text-muted-foreground">
          <CalendarPlus className="mt-px h-3.5 w-3.5 shrink-0" />
          {toCalendar ? <span>Goes into Google Calendar with an invite for the client.</span>
            : <span>Saved here only. <button type="button" onClick={connect} className="font-semibold text-primary">Connect Google Calendar</button> to send invites.</span>}
        </p>
        <InkBtn type="submit" full disabled={tried && (!!error || !!missing)}>Book meeting</InkBtn>
      </div>
    </form>
  );
}
