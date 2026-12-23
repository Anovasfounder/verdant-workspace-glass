import { StateArt } from "@/components/brand/StateArt";
import { playSound } from "@/lib/chime";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "framer-motion";
import { useState } from "react";
import { Bell, Check, CircleCheck, X } from "lucide-react";
import type { ActionItem, Notice, Project, Stat } from "@/data/home";
import { CountUp } from "./useCountUp";
import { useSheet } from "./Sheet";
import { intent } from "./formIntent";
import { useAccess } from "./Workspace";
import { ActionPill, CountTile, Groove, NestSlot } from "./Widgets";
import { daysUntil } from "@/lib/dates";
import { DeleteButton } from "./DeleteButton";

const ease = [0.22, 1, 0.36, 1] as const;
export const rise = (i = 0) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { delay: Math.min(i, 8) * 0.045, duration: 0.45, ease } });

const statIcon: Record<string, GlossName> = { clients: "users", collected: "wallet", outstanding: "pulse", leads: "analytics", progress: "analytics", paid: "wallet", due: "calendar", reviews: "todo" };
const statTone = { mint: "var(--stat-mint)", lime: "var(--stat-lime)", peach: "var(--stat-peach)", rose: "var(--stat-rose)" } as const;

function Spark({ data, tone, id }: { data: number[]; tone: string; id: string }) {
  const max = Math.max(...data), min = Math.min(...data), w = 200, h = 56;
  const pts = data.map((d, i) => [(i / (data.length - 1)) * w, h - 6 - ((d - min) / (max - min || 1)) * (h - 14)] as const);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-[46%] w-full">
      <defs><linearGradient id={`sp-${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={tone} stopOpacity="0.45" /><stop offset="1" stopColor={tone} stopOpacity="0" /></linearGradient></defs>
      <motion.path d={`${line} L${w},${h} L0,${h} Z`} fill={`url(#sp-${id})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.4 }} />
      <motion.path d={line} fill="none" stroke={tone} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, ease, delay: 0.25 }} />
    </svg>
  );
}
const tintClass = { mint: "tint-mint", lime: "tint-lime", peach: "tint-peach", rose: "tint-rose" } as const;

function StatTile({ s, i }: { s: Stat; i: number }) {
  const icon = statIcon[s.id] ?? "users";
  return (
    <motion.div {...rise(i)} whileHover={{ y: -4 }} className={`cursor-pointer stat-card stat-${s.tint} relative flex min-h-[clamp(150px,8vw+40px,250px)] flex-col justify-between gap-4 overflow-hidden rounded-[24px] p-pad sm:rounded-[30px]`}>
      {s.trend && <Spark data={s.trend} tone={statTone[s.tint]} id={s.id} />}
      <div className="relative flex items-start justify-between gap-2">
        <span className="display-num t-num min-w-0 truncate text-foreground">
          {s.prefix && <span className="mr-0.5 align-top text-[0.5em] text-foreground/50">{s.prefix}</span>}<CountUp to={s.value} />
        </span>
        <GlossIcon name={icon} className="!hidden !h-[clamp(36px,1.2vw+18px,46px)] !w-[clamp(36px,1.2vw+18px,46px)] sm:!inline-block" />
      </div>
      <div className="relative mb-[22%]">
        <p className="t-sm font-medium tracking-tight text-foreground/85">{s.label}</p>
        <p className="t-xs text-muted-foreground">{s.note}</p>
      </div>
    </motion.div>
  );
}

export function StatGrid({ stats }: { stats: Stat[] }) {
  return <div className="grid grid-cols-2 gap-g lg:grid-cols-4">{stats.map((s, i) => <StatTile key={s.id} s={s} i={i} />)}</div>;
}

/**
 * The page opener. No card: a large greeting set off-centre and left to breathe (Fukinsei,
 * Seijaku). On wide screens the date runs vertically beside it, like a Japanese page.
 */
export function Hero({ name, eyebrow, greeting, children }: { name: string; eyebrow?: string; /** Replaces "Good morning" on a festival. */ greeting?: string | null; children?: React.ReactNode }) {
  const hour = new Date().getHours();
  const greet = greeting ? greeting : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const date = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" });
  // Greeting and date depend on the visitor's clock; the server renders in UTC, so the
  // text may differ at hydration. That's expected: React keeps the browser's version.
  return (
    <motion.section {...rise(0)} className="flex items-stretch gap-[clamp(16px,1.6vw,40px)] xl:max-w-[calc(100%-480px)]">
      <p aria-hidden suppressHydrationWarning className="tategaki hidden shrink-0 border-r border-foreground/10 pr-[clamp(12px,0.8vw,20px)] t-xs font-medium uppercase text-muted-foreground xl:block">{date}</p>
      <div className="min-w-0">
        <p className="t-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">{eyebrow}<span suppressHydrationWarning className="xl:hidden">{eyebrow ? ` · ${date}` : date}</span></p>
        <h1 className="t-hero mt-[clamp(8px,0.6vw,16px)] font-semibold"><span suppressHydrationWarning>{`${greet},`}</span><br /><span className="sky-type">{name}.</span></h1>
        <div className="t-md mt-[clamp(12px,1vw,24px)] max-w-[52ch] text-muted-foreground">{children}</div>
      </div>
    </motion.section>
  );
}

/** Section opener: a quiet number, the title, a fading hairline, and an optional action. */
export function SecLabel({ no, title, count, action, onAction }: { no: string; title: string; count?: number; action?: string; onAction?: () => void }) {
  return (
    <div className="sec-label px-1">
      <span className="sec-no">{no}</span>
      <h2 className="t-lg font-semibold">{title}{count !== undefined && <span className="ml-2 font-normal text-muted-foreground">{count}</span>}</h2>
      <span aria-hidden className="sec-rule" />
      {action && <button onClick={onAction} className="gloss-btn t-xs shrink-0 rounded-full px-3.5 py-1.5 font-medium transition-colors hover:bg-background">{action}</button>}
    </div>
  );
}

const actionIcon: Record<string, GlossName> = { Invoice: "documents", Revision: "todo", "Follow-up": "pulse" };

/**
 * Everything waiting on you, as one calm list: each row reads left to right (what, then
 * the one button that does it). Nothing is stacked or hidden behind another card.
 */
export function ActionStack({ items, no = "01", title = "Needs your action", onDo, keep }: { items: ActionItem[]; no?: string; title?: string; /** Does the row's action (send, remind…); the row then leaves the list. */ onDo?: (id: string) => void; /** Live lists: the row only leaves once `items` drops it. */ keep?: boolean }) {
  const [list, setList] = useState(items);
  const [later, setLater] = useState<string[]>([]);
  const dismiss = (id: string) => setList((l) => l.filter((x) => x.id !== id));
  const snooze = (id: string) => { setLater((v) => [...v, id]); setList((l) => { const x = l.find((i) => i.id === id); return x ? [...l.filter((i) => i.id !== id), x] : l; }); };
  return (
    <motion.section {...rise(4)} className="flex w-full min-w-0 flex-col gap-g">
      <SecLabel no={no} title={title} count={list.length} />
      <div className="glass flex flex-1 flex-col overflow-hidden rounded-[28px] bg-glass-strong sm:rounded-[34px]">
        {list.length === 0 ? (
          <div className="grid h-full min-h-[220px] place-items-center p-pad text-center">
            <div><CircleCheck className="mx-auto h-8 w-8 text-primary" /><p className="t-md mt-2 font-medium">You're all caught up</p><p className="t-sm text-muted-foreground">Nothing is waiting on you right now.</p></div>
          </div>
        ) : (
          <ul className="flex h-full flex-col">
            <AnimatePresence initial={false}>
              {list.map((a, i) => {
                const icon = a.icon ?? actionIcon[a.kind] ?? "documents";
                const snoozed = later.includes(a.id);
                return (
                  <motion.li key={a.id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: 24, transition: { duration: 0.18 } }}
                    transition={{ type: "spring", stiffness: 420, damping: 36 }}
                    className={`group flex flex-col justify-center gap-3 px-pad py-[clamp(16px,1vw+4px,28px)] sm:flex-row sm:items-center sm:gap-5 lg:max-h-[170px] lg:flex-1 ${i ? "border-t border-foreground/[0.06]" : ""}`}>
                    <div className="flex min-w-0 flex-1 items-center gap-[clamp(12px,0.8vw+4px,20px)]">
                      <GlossIcon name={icon} className="!h-[clamp(38px,1.2vw+20px,48px)] !w-[clamp(38px,1.2vw+20px,48px)]" />
                      <div className="min-w-0">
                        <p className="t-xs truncate text-muted-foreground">{a.meta}{snoozed && <span className="ml-2 text-foreground/40">· snoozed</span>}</p>
                        <h3 className="t-md truncate font-semibold tracking-[-0.015em]">{a.title}</h3>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 pl-[calc(clamp(38px,1.2vw+20px,48px)+clamp(12px,0.8vw+4px,20px))] sm:pl-0">
                      <button onClick={() => snooze(a.id)} aria-label={`Remind me later: ${a.title}`} title="Remind me later"
                        className="gloss-btn t-xs flex h-[clamp(36px,0.8vw+26px,46px)] items-center gap-1.5 rounded-full px-3.5 font-medium text-muted-foreground transition-colors hover:text-foreground">
                        <Bell className="h-4 w-4" /> Later
                      </button>
                      <motion.button whileTap={{ scale: 0.95 }} onClick={() => { onDo?.(a.id); if (!keep) dismiss(a.id); }}
                        className="bg-success t-xs flex h-[clamp(36px,0.8vw+26px,46px)] items-center gap-1.5 rounded-full px-4 font-semibold text-primary-foreground">
                        <Check className="h-4 w-4 shrink-0" strokeWidth={3} /> {a.cta}
                      </motion.button>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </motion.section>
  );
}

const toneIcon: Record<Notice["tone"], GlossName> = { success: "wallet", info: "documents", neutral: "users" };

function NoticeCard({ n, i, open, gap, total, onRemove }: { n: Notice; i: number; open: boolean; gap: number; total: number; onRemove: () => void }) {
  const icon = toneIcon[n.tone];
  const x = useMotionValue(0);
  const remove = () => animate(x, -40, { duration: 0.12 }).then(onRemove);
  const trashOpacity = useTransform(x, [-140, -40, 0], [1, 0.6, 0]);
  const trashScale = useTransform(x, [-140, -40], [1.1, 0.7]);
  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.2, ease } }}
      transition={{ type: "spring", stiffness: 380, damping: 34, mass: 0.8 }}
      style={{ top: Math.min(i, 4) * 10, zIndex: i + 1, marginBottom: gap }}
      className="group sticky h-[clamp(76px,1.6vw+54px,92px)] shrink-0 will-change-transform"
    >
      <motion.div style={{ opacity: trashOpacity, scale: trashScale }} className="absolute inset-y-0 right-2 flex items-center">
        <DeleteButton iconOnly size="md" aria-label="Delete notification" onClick={onRemove} />
      </motion.div>
      <motion.div aria-hidden style={{ x }} className="absolute inset-0 rounded-full bg-popover" />
      <motion.div style={{ x }} drag={open || i === 0 ? "x" : false} dragConstraints={{ left: -150, right: 0 }} dragElastic={0.1}
        onDragEnd={(_, info) => { if (info.offset.x < -120) onRemove(); else animate(x, info.offset.x < -50 ? -80 : 0, { type: "spring", stiffness: 400, damping: 35 }); }}
        className="pill-glass relative flex h-full cursor-grab items-center gap-3.5 rounded-full px-3 active:cursor-grabbing sm:px-4"
      >
        <motion.div animate={{ opacity: open || i === 0 ? 1 : 0 }} className="flex min-w-0 flex-1 items-center gap-3.5">
          <GlossIcon name={icon} className="!h-10 !w-10" />
          <div className="min-w-0 flex-1">
            <p className="t-sm truncate font-semibold tracking-[-0.01em] text-wall-foreground">{n.text}</p>
            <p className="t-xs text-wall-muted">{n.meta ?? (n.tone === "success" ? "Money · Documents" : n.tone === "info" ? "Documents" : "Sales")}</p>
          </div>
          <span className="t-xs shrink-0 pr-2 text-wall-muted transition-opacity group-hover:opacity-0">{n.time}</span>
        </motion.div>
        {(open || i === 0) && (
          <div className="pointer-events-none absolute right-4 flex translate-x-2 gap-2 opacity-0 transition-all duration-300 group-hover:pointer-events-auto group-hover:translate-x-0 group-hover:opacity-100">
            <button onClick={remove} title="Mark as done" aria-label="Mark as done" className="bg-success grid h-10 w-10 place-items-center rounded-full text-primary-foreground transition-transform hover:scale-110"><Check className="h-4 w-4" strokeWidth={3} /></button>
            <button onClick={remove} title="Clear" aria-label="Clear" className="gloss-btn grid h-10 w-10 place-items-center rounded-full text-muted-foreground transition-transform hover:scale-110"><X className="h-4 w-4" /></button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

export function Notifications({ items, title = "Recent notifications", no = "02", onRemove }: { items: Notice[]; title?: string; no?: string; /** Live lists: removal is saved by the owner, and the list follows `items`. */ onRemove?: (id: string) => void }) {
  const [local, setLocal] = useState(items);
  const list = onRemove ? items : local;
  const setList = onRemove ? (f: (l: Notice[]) => Notice[]) => { const next = f(items); items.filter((n) => !next.includes(n)).forEach((n) => onRemove(n.id)); } : setLocal;
  return (
    <motion.section {...rise(5)} className="flex w-full min-w-0 flex-col gap-g">
      <SecLabel no={no} title={title} count={list.length} />
      <div className="bg-wall relative flex-1 rounded-[28px] p-3 sm:rounded-[34px] sm:p-4">
        {list.length === 0 ? <div className="grid h-[300px] place-items-center text-center"><div><CircleCheck className="mx-auto h-7 w-7 text-primary" /><p className="mt-2 text-sm text-wall-muted">No new notifications</p></div></div> : (
          <div className="relative flex h-[clamp(300px,9vw+130px,420px)] flex-col overflow-y-auto overscroll-contain rounded-[38px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <AnimatePresence initial={false}>
              {list.map((n, i) => <NoticeCard key={n.id} n={n} i={i} open gap={10} total={list.length} onRemove={() => { setList((l) => l.filter((x) => x.id !== n.id)); playSound("delete"); }} />)}
            </AnimatePresence>
            <div className="h-6 shrink-0" />
          </div>
        )}
        <p className="mt-3 text-center text-[12px] text-wall-muted [@media(hover:hover)]:hidden">Swipe left to delete</p>
      </div>
    </motion.section>
  );
}

/** Ensō: an unfinished brush circle. Never closes, even at 100%, so the eye keeps moving. */
function Enso({ value, size = 64 }: { value: number; size?: number }) {
  const r = 26, arc = 2 * Math.PI * r * 0.9; // 90% of a circle: the gap stays open
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className="shrink-0 -rotate-[100deg]" aria-hidden>
      <circle cx="32" cy="32" r={r} fill="none" strokeWidth="5" strokeLinecap="round" className="enso-track" strokeDasharray={`${arc} 999`} />
      <motion.circle cx="32" cy="32" r={r} fill="none" strokeWidth="5.5" strokeLinecap="round" className="enso-ink" strokeDasharray={`${arc} 999`}
        initial={{ strokeDashoffset: arc }} animate={{ strokeDashoffset: arc * (1 - value / 100) }} transition={{ duration: 1.2, ease, delay: 0.4 }} />
    </svg>
  );
}

export function Projects({ items, no = "03" }: { items: Project[]; no?: string }) {
  const { open } = useSheet();
  const { actor } = useAccess();
  const canCreate = !actor || ["owner", "admin", "manager"].includes(actor.role);
  return (
    <motion.section {...rise(8)} className="flex flex-col gap-g">
      <SecLabel no={no} title="Active projects" count={items.length} action="All projects" onAction={() => open("projects")} />
      {items.length === 0 ? <div className="glass glass-thin rounded-[32px]"><Empty text="No active projects yet." {...(canCreate ? { action: { label: "Start a project", onClick: () => { intent.set("new-project"); open("projects"); } } } : {})} /></div> : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-g sm:grid-cols-2 xl:grid-cols-3">
          {items.map((p, i) => (
            <motion.article key={p.id} {...rise(9 + i)} whileHover={{ y: -4 }} className="cursor-pointer nest-card glass bg-glass-strong">
              <div className="flex items-start justify-between gap-4 p-pad">
                <div className="min-w-0">
                  <p className="t-xs truncate text-muted-foreground">{p.client}</p>
                  <h3 className="t-lg mt-1 truncate font-semibold">{p.name}</h3>
                  <span className="t-xs mt-3 inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-1 font-medium text-accent-foreground"><span className="h-1.5 w-1.5 rounded-full bg-primary" />{p.stage}</span>
                </div>
                <div className="relative grid place-items-center">
                  <Enso value={p.progress} size={72} />
                  <span className="display-num t-sm absolute">{p.progress}<span className="text-[0.7em] text-muted-foreground">%</span></span>
                </div>
              </div>
              <Groove />
              <NestSlot className="flex items-center gap-3">
                <CountTile days={daysUntil(p.due) ?? 0} size={50} />
                <div className="min-w-0 flex-1">
                  <p className="type-callout text-sheen truncate font-semibold">Due {p.due}</p>
                  <span className="type-footnote mt-1 flex items-center gap-2 text-muted-foreground">
                    Revisions
                    <span className="flex gap-1" aria-label={`${p.revisionsUsed} of ${p.revisionsIncluded} used`}>
                      {Array.from({ length: p.revisionsIncluded }, (_, k) => <span key={k} className={`h-2 w-2 rounded-full ${k < p.revisionsUsed ? "bg-foreground/60" : "bg-foreground/12 ring-1 ring-inset ring-foreground/15"}`} />)}
                    </span>
                  </span>
                </div>
                <ActionPill label="Open" onClick={() => open("clients")} />
              </NestSlot>
            </motion.article>
          ))}
        </div>
      )}
    </motion.section>
  );
}

export function Empty({ text, action }: { text: string; action?: { label: string; onClick: () => void } }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
      <StateArt scene="projects" /><p className="text-sm">{text}</p>
      {action && <button type="button" onClick={action.onClick} className="type-footnote mt-1 h-9 rounded-full bg-ink px-4 font-semibold text-ink-foreground">{action.label}</button>}
    </div>
  );
}
