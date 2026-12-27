import { StateArt } from "@/components/brand/StateArt";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Check, Clock, Copy, MapPin, Phone, Timer, Video } from "lucide-react";
import { RollLabel } from "./RollLabel";
import { copyText } from "@/lib/copy";
import { useWorkspaceData } from "@/data/workspace";
import {
  clockParts, countdown, dayLabel, effectiveStatus, endOf, groupBy, isLive, modeLabel, monthLabel, splitMeetings, statusLabel, timeLabel, timeLeft,
  type ClientMeeting, type MeetingMode, type MeetingStatus,
} from "@/data/meetings";
import { SecLabel } from "./HomeSections";
import { haptic, useSheet } from "./Sheet";
import { Pager, SectionHead, Segmented, Widget } from "./Widgets";
import { paginate } from "@/data/pipeline";

/**
 * The client's meetings: what the studio booked with them (Meetings in the studio's quick dock).
 * Upcoming with a Join button once there's a video link, and a history of past meetings with
 * what was agreed. On a device portal the list comes from app.portal_meetings and refreshes
 * while the portal is open (DevicePortal).
 */
const modeIcon: Record<MeetingMode, typeof Video> = { meet: Video, zoom: Video, call: Phone, office: MapPin };
const statusTone: Record<MeetingStatus, string> = { scheduled: "tag-sky", done: "tag-lime", cancelled: "tag-lilac", "no-show": "tag-peach" };
/** Meetings per page in each view, so years of history stay a short page. */
const PAGE = 8;
const safeLink = (m: ClientMeeting) => (m.link && /^https:\/\//.test(m.link) ? m.link : null);

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30_000); return () => clearInterval(t); }, []);
  return now;
}

function useClientMeetings() {
  const { meetings, user } = useWorkspaceData().client;
  const now = useNow();
  const split = useMemo(() => splitMeetings(meetings, now), [meetings, now]);
  return { ...split, now, studio: user.freelancer || "Your studio" };
}

function JoinButton({ m, now, big }: { m: ClientMeeting; now: Date; big?: boolean }) {
  const link = safeLink(m);
  if (!link) return null;
  const live = isLive(m, now);
  return (
    <a href={link} target="_blank" rel="noopener noreferrer" onClick={() => haptic(10)}
      className={`flex shrink-0 items-center gap-1.5 rounded-full font-semibold ${big ? "h-10 px-4 text-[13.5px]" : "h-8 px-3 text-[12px]"} ${live ? "bg-success text-primary-foreground" : "bg-ink text-ink-foreground"}`}>
      <Video className={big ? "h-4 w-4" : "h-3.5 w-3.5"} />{live ? "Join now" : `Join ${modeLabel[m.mode]}`}
    </a>
  );
}

function where(m: ClientMeeting) {
  return m.mode === "call" ? "Phone call · your studio calls you" : m.mode === "office" ? "In person" : safeLink(m) ? modeLabel[m.mode] : `${modeLabel[m.mode]} · link coming`;
}

/** "3:30 PM" with the meridiem lighter than the digits. */
function Clock2({ iso }: { iso: string }) {
  const { clock, half } = clockParts(iso);
  return <span className="whitespace-nowrap"><span className="display-num tabular-nums tracking-[-0.02em]">{clock}</span> <span className="font-medium text-muted-foreground">{half}</span></span>;
}

/** Overview: the next meeting, its start and end, the exact time left, and Join. Hidden when nothing is booked. */
export function NextMeeting({ no }: { no: string }) {
  const { upcoming, now, studio } = useClientMeetings();
  const { open } = useSheet();
  const m = upcoming[0];
  if (!m) return null;
  const Icon = modeIcon[m.mode];
  const live = isLive(m, now);
  const end = new Date(endOf(m)).toISOString();
  const left = live ? timeLeft(end, now) : timeLeft(m.start, now);
  return (
    <section>
      <SecLabel no={no} title="Next meeting" {...(upcoming.length > 1 ? { count: upcoming.length } : {})} action="All meetings" onAction={() => open("meetings")} />
      <Widget innerClassName="flex flex-wrap items-center gap-x-6 gap-y-4 p-5">
        <div className="min-w-0 flex-1 basis-56">
          <p className={`text-[11px] font-semibold uppercase tracking-[0.08em] ${live ? "text-primary" : "text-muted-foreground"}`}>{live ? "Happening now" : dayLabel(m.start, now)}</p>
          <p className="type-headline mt-1 truncate">{m.title}</p>
          <p className="type-footnote flex items-center gap-1.5 text-muted-foreground"><Icon className="h-3.5 w-3.5 shrink-0" />{where(m)} · with {studio}</p>
        </div>
        <div className="flex flex-col items-start gap-2">
          <p className="text-[24px] leading-none" aria-label={`${timeLabel(m.start)} to ${timeLabel(end)}`}>
            <Clock2 iso={m.start} /><span aria-hidden className="mx-2 text-muted-foreground/60">–</span><Clock2 iso={end} />
          </p>
          {left && (
            <span className="capsule type-footnote inline-flex h-7 items-center gap-1.5 px-2.5 font-medium">
              <Timer className="h-3.5 w-3.5 text-muted-foreground" />{live ? `Ends in ${left}` : `Starts in ${left}`}
            </span>
          )}
        </div>
        <JoinButton m={m} now={now} big />
      </Widget>
    </section>
  );
}

/** The Meetings sheet: Upcoming and History. */
export function MeetingsPage() {
  const { upcoming, history, now, studio } = useClientMeetings();
  const [view, setView] = useState<"upcoming" | "history">(() => (upcoming.length || !history.length ? "upcoming" : "history"));
  const next = upcoming[0];
  return (
    <>
      <SectionHead eyebrow="Meetings" title="Meetings"
        sub={next ? <>Next with {studio}: <b className="font-semibold text-foreground">{dayLabel(next.start, now)}, {timeLabel(next.start)}</b></> : `Calls and meetings ${studio} books with you show up here.`}
        right={<Segmented id="client-meetings-view" value={view} onChange={setView}
          items={[{ id: "upcoming", label: <>Upcoming <span className="tabular-nums opacity-60">{upcoming.length}</span></> }, { id: "history", label: <>History <span className="tabular-nums opacity-60">{history.length}</span></> }]} />} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={view} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
          {view === "upcoming" ? <Upcoming list={upcoming} now={now} studio={studio} /> : <History list={history} now={now} />}
        </motion.div>
      </AnimatePresence>
    </>
  );
}

function EmptyState({ title, sub }: { title: string; sub: string }) {
  return (
    <Widget innerClassName="flex flex-col items-center px-6 py-12 text-center">
      <StateArt scene="meetings" />
      <p className="type-headline mt-3">{title}</p>
      <p className="type-footnote mt-1 max-w-[42ch] text-muted-foreground">{sub}</p>
    </Widget>
  );
}

function Upcoming({ list, now, studio }: { list: ClientMeeting[]; now: Date; studio: string }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const { items, page: at, pages } = paginate(list, page, PAGE);
  if (!list.length) return <EmptyState title="No meetings coming up" sub={`When ${studio} books a call with you, it shows up here with the time and a link to join.`} />;
  return (
    <div className="flex flex-col gap-6">
      {groupBy(items, (m) => dayLabel(m.start, now)).map((g) => (
        <section key={g.label}>
          <p className="type-footnote mb-2 px-1 font-semibold uppercase tracking-[0.08em] text-muted-foreground">{g.label}</p>
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-2">
            {g.items.map((m) => {
              const Icon = modeIcon[m.mode];
              const live = isLive(m, now);
              const link = safeLink(m);
              return (
                <li key={m.id} className="widget rounded-[28px] p-1.5">
                  <div className="widget-inner rounded-[22px] p-4">
                    <div className="flex items-start gap-3">
                      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-[14px] text-center leading-none ${live ? "bg-success text-primary-foreground" : "bg-ink text-ink-foreground"}`}>
                        <span><span className="block text-[13px] font-semibold tabular-nums">{timeLabel(m.start).replace(/\s?[ap]m/i, "")}</span><span className="mt-0.5 block text-[9.5px] uppercase opacity-70">{/pm/i.test(timeLabel(m.start)) ? "pm" : "am"}</span></span>
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="type-callout truncate font-semibold">{m.title}</p>
                        <p className="type-footnote flex items-center gap-1 text-muted-foreground"><Icon className="h-3.5 w-3.5 shrink-0" />{where(m)} · {m.minutes} min</p>
                      </div>
                      <span className={`type-footnote shrink-0 font-medium ${live ? "text-primary" : "text-muted-foreground"}`}>{live ? "Live" : countdown(m.start, now)}</span>
                    </div>
                    {m.notes && <p className="type-subhead mt-3 whitespace-pre-line rounded-[14px] bg-foreground/[0.04] px-3 py-2">{m.notes}</p>}
                    {link && (
                      <div className="mt-3 flex items-center gap-2">
                        <JoinButton m={m} now={now} />
                        <button type="button" onClick={() => { void copyText(link).then((ok) => { setCopied(ok ? m.id : `x${m.id}`); setTimeout(() => setCopied(null), 1800); }); }}
                          className="capsule type-footnote flex h-8 items-center gap-1.5 px-3 font-medium"><RollLabel className="gap-1.5" at={copied === m.id ? 1 : copied === `x${m.id}` ? 2 : 0} labels={[<><Copy className="h-3.5 w-3.5" />Copy link</>, <><Check className="h-3.5 w-3.5" />Copied</>, <>Couldn&apos;t copy</>]} /></button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <Pager page={at} pages={pages} onChange={setPage} />
    </div>
  );
}

function History({ list, now }: { list: ClientMeeting[]; now: Date }) {
  const [page, setPage] = useState(1);
  const { items, page: at, pages } = paginate(list, page, PAGE);
  if (!list.length) return <EmptyState title="No past meetings yet" sub="Meetings you've had with your studio show up here, with what was agreed." />;
  return (
    <div className="flex flex-col gap-6">
      {groupBy(items, (m) => monthLabel(m.start)).map((g) => (
        <Widget key={g.label} innerClassName="p-5">
          <p className="type-footnote mb-3 flex justify-between font-semibold uppercase tracking-[0.08em] text-muted-foreground"><span>{g.label}</span><span className="tabular-nums">{list.filter((m) => monthLabel(m.start) === g.label).length}</span></p>
          <ol className="relative ml-1.5 border-l border-[var(--hairline)] pl-5">
            {g.items.map((m) => {
              const st = effectiveStatus(m, now);
              return (
                <li key={m.id} className="relative pb-5 last:pb-0">
                  <span className={`absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-[var(--surface,white)] ${st === "done" ? "bg-primary" : "bg-foreground/25"}`} />
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className={`type-callout truncate font-medium ${st === "cancelled" ? "text-muted-foreground line-through decoration-muted-foreground/40" : ""}`}>{m.title}</p>
                      <p className="type-footnote flex items-center gap-1 text-muted-foreground"><Clock className="h-3 w-3 shrink-0" />{dayLabel(m.start, now)}, {timeLabel(m.start)} · {m.minutes} min · {modeLabel[m.mode]}</p>
                    </div>
                    <span className={`tag ${statusTone[st]} shrink-0 px-2 py-0.5 text-[11px] font-medium`}>{statusLabel[st]}</span>
                  </div>
                  {m.outcome && (
                    <div className="mt-2 rounded-[14px] bg-foreground/[0.04] px-3 py-2">
                      <p className="type-footnote flex items-center gap-1 font-medium text-muted-foreground"><CalendarClock className="h-3 w-3" />What was agreed</p>
                      <p className="type-subhead mt-0.5 whitespace-pre-line">{m.outcome}</p>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </Widget>
      ))}
      <Pager page={at} pages={pages} onChange={setPage} />
    </div>
  );
}
