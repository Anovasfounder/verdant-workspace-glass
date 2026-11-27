import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "framer-motion";
import { useState } from "react";
import { AlertTriangle, ArrowUpRight, Bell, Check, CircleCheck, FileText, Inbox, MoreHorizontal, RefreshCw, Trash2, Users, Wallet, X } from "lucide-react";
import type { ActionItem, Notice, Project, Stat } from "@/data/home";
import { inr, useCountUp } from "./useCountUp";

const ease = [0.22, 1, 0.36, 1] as const;
export const rise = (i = 0) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.15 + i * 0.07, duration: 0.7, ease } });

const statIcon = { clients: Users, collected: Wallet, outstanding: AlertTriangle, leads: ArrowUpRight } as const;
const tintClass = { mint: "tint-mint", lime: "tint-lime", peach: "tint-peach", rose: "tint-rose" } as const;

function StatTile({ s, i }: { s: Stat; i: number }) {
  const v = useCountUp(s.value);
  const Icon = statIcon[s.id as keyof typeof statIcon] ?? Users;
  return (
    <motion.div {...rise(i)} whileHover={{ y: -4 }} className={`glass glass-thin ${tintClass[s.tint]} flex min-h-44 flex-col justify-between overflow-hidden rounded-[28px] p-5`}>
      <div className="flex items-start justify-between">
        <span className="display-num text-5xl text-foreground/90 lg:text-[56px]">
          {s.prefix && <span className="mr-0.5 align-top text-2xl text-foreground/50">{s.prefix}</span>}{inr(v)}
        </span>
        <span className="grid h-9 w-9 shrink-0 place-items-center gloss-btn rounded-xl"><Icon className="h-4 w-4" /></span>
      </div>
      <div>
        <p className="text-lg font-medium tracking-tight text-foreground/80">{s.label}</p>
        <p className="text-[13px] text-muted-foreground">{s.note}</p>
      </div>
    </motion.div>
  );
}

export function StatGrid({ stats }: { stats: Stat[] }) {
  return <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{stats.map((s, i) => <StatTile key={s.id} s={s} i={i} />)}</div>;
}

export function GoalCard({ name, collected, target, unpaid }: { name: string; collected: number; target: number; unpaid: number }) {
  const pct = Math.round((collected / target) * 100);
  const v = useCountUp(collected);
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const date = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  const r = 38, c = 2 * Math.PI * r;
  return (
    <motion.section {...rise(0)} className="glass flex w-full flex-col justify-between gap-6 rounded-[44px] p-7 md:w-[400px]">
      <div>
        <p className="text-[13px] font-medium uppercase tracking-[0.08em] text-muted-foreground">{date}</p>
        <h1 className="mt-1.5 text-[34px] font-semibold leading-[1.05] tracking-[-0.03em]">{greet}, {name}.</h1>
        <p className="mt-2 text-[15px] text-muted-foreground">Here's where your business stands today.</p>
      </div>
      <div className="flex items-center gap-5">
        <svg viewBox="0 0 96 96" className="h-24 w-24 shrink-0 -rotate-90">
          <defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stopColor="var(--chart-2)" /><stop offset="1" stopColor="var(--primary)" /></linearGradient></defs>
          <circle cx="48" cy="48" r={r} fill="none" stroke="var(--muted)" strokeWidth="9" />
          <motion.circle cx="48" cy="48" r={r} fill="none" stroke="url(#g)" strokeWidth="9" strokeLinecap="round" strokeDasharray={c}
            initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct / 100) }} transition={{ duration: 1.4, ease, delay: 0.3 }} />
        </svg>
        <div className="min-w-0">
          <p className="text-[13px] text-muted-foreground">Monthly goal · {pct}%</p>
          <p className="display-num text-[28px] leading-tight">₹{inr(v)}</p>
          <p className="text-[13px] text-muted-foreground">of ₹{inr(target)} collected</p>
          <p className="mt-1 text-[12px] text-muted-foreground/80">₹{inr(unpaid)} invoiced, not yet paid</p>
        </div>
      </div>
    </motion.section>
  );
}

const actionIcon = { Invoice: FileText, Revision: RefreshCw, "Follow-up": Bell } as const;

export function ActionStack({ items }: { items: ActionItem[] }) {
  const [list, setList] = useState(items);
  const dismiss = (id: string) => setList((l) => l.filter((x) => x.id !== id));
  const snooze = (id: string) => setList((l) => { const x = l.find((i) => i.id === id); return x ? [...l.filter((i) => i.id !== id), x] : l; });
  return (
    <motion.section {...rise(4)} className="flex flex-col gap-4">
      <Heading title="Needs your action" count={list.length} />
      <div className="relative" style={{ height: list.length ? 196 + Math.min(list.length - 1, 2) * 14 : 196 }}>
        <AnimatePresence initial={false}>
          {list.length === 0 && (
            <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="glass glass-thin absolute inset-x-0 top-0 grid h-[196px] place-items-center rounded-[32px] text-center">
              <div><CircleCheck className="mx-auto h-8 w-8 text-primary" /><p className="mt-2 font-medium">You're all caught up</p><p className="text-sm text-muted-foreground">Add a lead or send an invoice to keep things moving.</p></div>
            </motion.div>
          )}
          {list.slice(0, 3).map((a, i) => {
            const Icon = actionIcon[a.kind as keyof typeof actionIcon] ?? FileText;
            return (
              <motion.article key={a.id} layout
                initial={{ opacity: 0, y: 30, scale: 0.95 }}
                animate={{ opacity: 1, y: i * 14, scale: 1 - i * 0.045, zIndex: 10 - i }}
                exit={{ opacity: 0, x: 80, scale: 0.95, transition: { duration: 0.3 } }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
                className="glass absolute inset-x-0 top-0 h-[196px] rounded-[32px] bg-glass-strong p-6 origin-bottom"
              >
                {i === 0 && (
                  <div className="absolute -right-2 -top-3 flex gap-1.5">
                    <button aria-label="More" className="grid h-9 w-9 place-items-center gloss-btn rounded-full text-muted-foreground"><MoreHorizontal className="h-4 w-4" /></button>
                    <button onClick={() => dismiss(a.id)} aria-label="Dismiss" className="grid h-9 w-9 place-items-center gloss-btn rounded-full text-muted-foreground"><X className="h-4 w-4" /></button>
                  </div>
                )}
                <div className="flex items-start gap-4">
                  <span className="gloss-btn grid h-12 w-12 shrink-0 place-items-center rounded-2xl"><Icon className="h-5 w-5 text-muted-foreground" /></span>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] text-muted-foreground">{a.meta}</p>
                    <h3 className="truncate text-[24px] font-semibold tracking-[-0.025em]">{a.title}</h3>
                  </div>
                </div>
                <div className="mt-6 flex items-center justify-between gap-3">
                  <button onClick={() => snooze(a.id)} className="gloss-btn flex h-11 items-center gap-2 rounded-full px-5 text-[15px] font-medium text-muted-foreground shadow-soft transition-colors hover:text-foreground">
                    <Bell className="h-4 w-4" /> Remind me later
                  </button>
                  <motion.button whileTap={{ scale: 0.95 }} onClick={() => dismiss(a.id)} className="bg-success flex h-11 items-center gap-2 rounded-full px-5 text-[15px] font-medium text-primary-foreground">
                    <Check className="h-4 w-4" strokeWidth={3} /> {a.cta}
                  </motion.button>
                </div>
              </motion.article>
            );
          })}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}

const toneIcon = { success: CircleCheck, info: FileText, neutral: Users } as const;

function NoticeCard({ n, i, open, gap, total, onRemove }: { n: Notice; i: number; open: boolean; gap: number; total: number; onRemove: () => void }) {
  const Icon = toneIcon[n.tone];
  const x = useMotionValue(0);
  const trashOpacity = useTransform(x, [-140, -40, 0], [1, 0.6, 0]);
  const trashScale = useTransform(x, [-140, -40], [1.1, 0.7]);
  return (
    <motion.div layout
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: i * gap, scale: open ? 1 : 1 - i * 0.05, zIndex: total - i }}
      exit={{ opacity: 0, x: -200, transition: { duration: 0.25 } }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="group absolute inset-x-0 top-0 h-[76px]"
    >
      <motion.button onClick={onRemove} aria-label="Delete notification" style={{ opacity: trashOpacity, scale: trashScale }}
        className="bg-danger absolute right-2 top-1/2 grid h-14 w-14 -translate-y-1/2 place-items-center rounded-full text-destructive-foreground">
        <Trash2 className="h-5 w-5" />
      </motion.button>
      <motion.div style={{ x }} drag={open || i === 0 ? "x" : false} dragConstraints={{ left: -150, right: 0 }} dragElastic={0.1}
        onDragEnd={(_, info) => { if (info.offset.x < -120) onRemove(); else animate(x, info.offset.x < -50 ? -80 : 0, { type: "spring", stiffness: 400, damping: 35 }); }}
        className="pill-glass relative flex h-full cursor-grab items-center gap-3.5 rounded-full px-4 active:cursor-grabbing"
      >
        <motion.div animate={{ opacity: open || i === 0 ? 1 : 0 }} className="flex min-w-0 flex-1 items-center gap-3.5">
          <span className="gloss-btn grid h-11 w-11 shrink-0 place-items-center rounded-[14px]"><Icon className="h-5 w-5 text-primary" /></span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold tracking-[-0.01em] text-wall-foreground">{n.text}</p>
            <p className="text-[13px] text-wall-muted">{n.tone === "success" ? "Money · Documents" : n.tone === "info" ? "Documents" : "Sales"}</p>
          </div>
          <span className="shrink-0 pr-2 text-[12px] text-wall-muted transition-opacity group-hover:opacity-0">{n.time}</span>
        </motion.div>
        {(open || i === 0) && (
          <div className="pointer-events-none absolute right-4 flex translate-x-2 gap-2 opacity-0 transition-all duration-300 group-hover:pointer-events-auto group-hover:translate-x-0 group-hover:opacity-100">
            <button onClick={onRemove} title="Mark as done" aria-label="Mark as done" className="bg-success grid h-10 w-10 place-items-center rounded-full text-primary-foreground transition-transform hover:scale-110"><Check className="h-4 w-4" strokeWidth={3} /></button>
            <button onClick={onRemove} title="Clear" aria-label="Clear" className="gloss-btn grid h-10 w-10 place-items-center rounded-full text-muted-foreground transition-transform hover:scale-110"><X className="h-4 w-4" /></button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

export function Notifications({ items }: { items: Notice[] }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState(items);
  const gap = open ? 84 : 14;
  return (
    <motion.section {...rise(5)} className="flex flex-col gap-4">
      <Heading title="Recent notifications" action={open ? "Show less" : "Show all"} onAction={() => setOpen((v) => !v)} />
      <div className="bg-wall relative overflow-hidden rounded-[36px] p-4" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
        {list.length === 0 ? <div className="py-10 text-center"><CircleCheck className="mx-auto h-7 w-7 text-primary" /><p className="mt-2 text-sm text-wall-muted">No new notifications</p></div> : (
          <motion.div animate={{ height: 76 + (list.length - 1) * gap }} transition={{ type: "spring", stiffness: 260, damping: 30 }} className="relative">
            <AnimatePresence>
              {list.map((n, i) => <NoticeCard key={n.id} n={n} i={i} open={open} gap={gap} total={list.length} onRemove={() => setList((l) => l.filter((x) => x.id !== n.id))} />)}
            </AnimatePresence>
          </motion.div>
        )}
        <p className="mt-3 text-center text-[12px] text-wall-muted">Hover for actions · swipe left to delete</p>
      </div>
    </motion.section>
  );
}

export function Projects({ items }: { items: Project[] }) {
  return (
    <motion.section {...rise(8)} className="flex flex-col gap-4">
      <Heading title="Active projects" count={items.length} action="All projects" />
      {items.length === 0 ? <div className="glass glass-thin rounded-[32px]"><Empty text="No active projects. Convert a lead to start one." /></div> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((p, i) => (
            <motion.article key={p.id} {...rise(9 + i)} whileHover={{ y: -5 }} className="group relative pt-5">
              <div className="absolute left-0 top-0 h-10 w-2/5 rounded-t-[24px] bg-glass-strong shadow-soft" />
              <div className="absolute inset-x-6 top-2 h-16 rounded-2xl bg-background shadow-soft transition-transform duration-500 group-hover:-translate-y-2 group-hover:rotate-[-2deg]" />
              <div className="glass relative rounded-[30px] rounded-tl-[12px] bg-glass-strong p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-accent px-2.5 py-1 text-[12px] font-medium text-accent-foreground">{p.stage}</span>
                  <span className="text-[13px] text-muted-foreground">Due {p.due}</span>
                </div>
                <h3 className="mt-4 truncate text-[22px] font-semibold tracking-[-0.025em]">{p.name}</h3>
                <p className="text-[14px] text-muted-foreground">{p.client}</p>
                <div className="mt-5 h-2 overflow-hidden rounded-full bg-muted">
                  <motion.div className="bg-progress h-full rounded-full" initial={{ width: 0 }} animate={{ width: `${p.progress}%` }} transition={{ duration: 1.2, ease, delay: 0.6 + i * 0.1 }} />
                </div>
                <div className="mt-2.5 flex justify-between text-[13px] text-muted-foreground">
                  <span>{p.progress}% done</span>
                  <span>Revisions {p.revisionsUsed}/{p.revisionsIncluded}</span>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      )}
    </motion.section>
  );
}

function Heading({ title, count, action, onAction }: { title: string; count?: number; action?: string; onAction?: () => void }) {
  return (
    <div className="flex items-center justify-between px-1">
      <h2 className="text-[20px] font-semibold tracking-[-0.02em]">{title}{count !== undefined && <span className="ml-2 text-muted-foreground">{count}</span>}</h2>
      {action && <button onClick={onAction} className="gloss-btn rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors hover:bg-background">{action}</button>}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground"><Inbox className="h-6 w-6" /><p className="text-sm">{text}</p></div>;
}
