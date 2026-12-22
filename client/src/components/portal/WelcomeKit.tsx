import { PeelFilm } from "./PeelFilm";
import { AnimatePresence, motion, type MotionStyle } from "framer-motion";
import { useReducedMotion } from "@/lib/motion-pref";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, CalendarCheck, Check, Clock, Eye, FileSignature, FileText, FolderKanban, Image as ImageIcon, LifeBuoy, MessageCircle, RefreshCcw, RotateCcw, ShieldCheck, Wallet, X } from "lucide-react";
import { Confetti, GiftBox, Halftone, HoldRing, MiniGift, useHold } from "./Gifts";
import { haptic, useSheet } from "./Sheet";
import { Layer } from "./Widgets";
import { Label, Panel, areaCls, fieldCls } from "./Forms";
import { MemberAvatar } from "./Workspace";
import { CountUp, inr } from "./useCountUp";
import type { ClientDoc } from "@/data/documents";
import { planSummary } from "@/data/clientPayments";
import { useWorkspaceData } from "@/data/workspace";
import { kitCode, kitPages, clampPage, defaultKit, wraps, wrapTones, type WelcomeKit, type WrapTone } from "@/data/welcome";
import { daysUntil } from "@/lib/dates";
import { clientsStore, membersStore, projectsStore, useSession } from "@/lib/session";
import { kitUi, useWelcome, welcome, welcomeOf, welcomeStore } from "@/lib/welcome";

/*
 * The client's welcome kit: a paginated, unwrap-able onboarding the studio hands every client
 * on their first visit to the portal. Seven pages: parcel → letter → project at a glance →
 * how we'll work → documents → promises → ready. Freelancers write the note and pick the
 * wrap in Clients → Portal (WelcomeKitPanel) and can preview it; they never get onboarding.
 */

const pop = { type: "spring", stiffness: 260, damping: 24 } as const;
const ease = [0.22, 1, 0.36, 1] as const;
const glow: string[] = ["oklch(0.6 0.18 290 / 0.5)", "oklch(0.75 0.18 128 / 0.42)", "oklch(0.72 0.15 55 / 0.4)", "oklch(0.6 0.17 268 / 0.45)", "oklch(0.7 0.16 350 / 0.4)", "oklch(0.75 0.17 135 / 0.38)", "oklch(0.65 0.17 290 / 0.5)"];
const firstName = (n: string) => n.trim().split(/\s+/)[0] ?? n;

export interface KitWho { clientId: string; name: string; company: string; city?: string | undefined; studio: string; lead: string }

/** The client-portal records the kit reads, with blanks when there is no project yet. */
function usePortalProject() {
  const d = useWorkspaceData();
  const project = d.client.project ?? { name: "", progress: 0, start: "", due: "", revisionsUsed: 0, revisionsIncluded: 0 };
  const cp = d.clientProjects.project;
  return { project, nextCall: cp?.nextCall ?? "", lead: cp?.lead ?? "", user: d.client.user, today: d.client.today, phases: d.clientProjects.phases, docs: d.clientDocs, plan: d.clientPayments.plan, moments: d.moments };
}

/** Everything the kit shows besides the freelancer's note. */
function useKitFacts(clientId: string) {
  const members = membersStore.use();
  const projects = projectsStore.use();
  const { project, plan, today } = usePortalProject();
  const full = projects.find((p) => p.clientId === clientId);
  const team = members.filter((m) => m.id === "owner" || (full && m.projects.includes(full.id))).slice(0, 4);
  const sum = planSummary(plan);
  const left = Math.max(0, daysUntil(project.due, today) ?? 0);
  const sinceStart = project.start ? -(daysUntil(project.start, today) ?? 0) : 0;
  const total = Math.max(1, sinceStart + left);
  return { team, sum, total, left, commitments: full?.commitments, type: full?.type ?? "Project", brief: full?.brief ?? "" };
}

/* ---------- Pages ---------- */

function Parcel({ kit, who, opened, onUnwrap }: { kit: WelcomeKit; who: KitWho; opened: boolean; onUnwrap: () => void }) {
  const hold = useHold(onUnwrap, 900);
  return (
    <div className="flex flex-col items-center text-center">
      <p className="type-caption kit-muted">Something arrived for you</p>
      <h1 className="mt-3 text-[clamp(30px,4.2vw,60px)] font-semibold leading-[1.03] tracking-[-0.035em]">A welcome kit<br /><span className="kit-muted">from {who.studio}.</span></h1>
      <div className="relative mt-[clamp(28px,4vh,56px)]">
        {opened && <Confetti n={36} spread={280} className="top-[30%]" />}
        <button type="button" {...hold.bind} aria-label="Press and hold to unwrap your welcome kit" className="relative block touch-none select-none rounded-[32px] outline-none focus-visible:ring-4 focus-visible:ring-white/30">
          <GiftBox tone={kit.wrap} size="min(300px, 64vw, 38vh)" state={opened ? "opening" : "sealed"} breathe
            card={<div className="grid h-full place-items-center p-2"><p className="env-script text-[clamp(22px,3vw,34px)]" style={{ color: "var(--g-c)" }}>Welcome</p></div>} />
          <motion.span initial={{ rotate: 14, opacity: 0, y: -8 }} animate={opened ? { opacity: 0, y: 20 } : { rotate: 9, opacity: 1, y: 0 }} transition={{ ...pop, delay: opened ? 0 : 0.5 }}
            className="kit-paper pointer-events-none absolute -right-[12%] top-[34%] z-10 flex items-center gap-2 rounded-[10px] py-2 pl-2.5 pr-3.5 text-left">
            <span className="h-2 w-2 rounded-full bg-[oklch(0.2_0_0/0.25)]" />
            <span><span className="block text-[11px] text-[oklch(0.45_0.01_260)]">For</span><span className="block text-[14px] font-semibold leading-tight">{firstName(who.name)}</span></span>
          </motion.span>
        </button>
      </div>
      <div className="kit-muted mt-[clamp(20px,3vh,36px)] flex h-9 items-center gap-2.5 text-[14px]">
        {opened ? <>Unwrapping…</> : <><span className="relative grid place-items-center text-white"><HoldRing p={hold.p} size={34} /></span>Press and hold the gift</>}
      </div>
    </div>
  );
}

function Letter({ kit, who }: { kit: WelcomeKit; who: KitWho }) {
  const { project: currentProject, today } = usePortalProject();
  const code = kitCode(currentProject.name, today.getFullYear(), today.getMonth() + 1);
  return (
    <div className="flex w-full max-w-[1100px] items-stretch justify-center gap-10">
      <aside className="kit-muted hidden w-36 shrink-0 pt-12 text-[11px] leading-[1.5] lg:block">
        <span className="mb-2 block h-2 w-2 bg-white" />Client:<br /><b className="font-semibold text-white">{who.company}</b><br />{who.city ?? "India"}
      </aside>
      <motion.div className="kit-folder aspect-[0.74] w-[min(640px,100%)] sm:aspect-[1.42]" initial={{ rotate: -5, y: 40, opacity: 0 }} animate={{ rotate: 0, y: 0, opacity: 1 }} transition={pop}>
        <span className="kit-folder-back" /><span className="kit-folder-code">{code}</span><span className="kit-folder-tab" />
        <div className="kit-folder-front">
          <Halftone letter={(who.company[0] ?? "A").toUpperCase()} className="pointer-events-none absolute -bottom-[4%] -right-[3%] text-[clamp(190px,30vw,380px)]" />
          <div className="relative flex h-full flex-col p-[clamp(18px,4.5%,36px)]">
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 0.7 }} transition={{ delay: 0.3 }} className="type-caption">Welcome kit · {who.company}</motion.p>
            <motion.h2 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.5, ease }} className="mt-2 text-[clamp(24px,3.2vw,42px)] font-semibold leading-[1.04] tracking-[-0.03em]">You chose well,<br />{firstName(who.name)}.</motion.h2>
            <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.5, ease }} className="mt-3 max-w-[38ch] whitespace-pre-line text-[clamp(13px,1.2vw,15.5px)] leading-[1.55]">{kit.note}</motion.p>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.75 }} className="mt-auto pt-4">
              <p className="env-script text-[clamp(24px,2.6vw,34px)]" style={{ color: "oklch(0.36 0.12 140)" }}>{kit.signedBy}</p>
              <p className="text-[clamp(15px,1.5vw,19px)] font-semibold leading-tight tracking-[-0.01em]">{who.studio}</p>
            </motion.div>
          </div>
        </div>
      </motion.div>
      <aside className="kit-muted hidden w-36 shrink-0 self-end pb-6 text-[11px] leading-[1.5] lg:block">
        ©{today.getFullYear()} · {who.studio}<br /><b className="font-semibold text-white">{who.lead}</b><br />{currentProject.name}<br />{currentProject.start} – {currentProject.due}
      </aside>
    </div>
  );
}

function PageTitle({ eyebrow, title, sub }: { eyebrow: string; title: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-[clamp(20px,3.5vh,44px)] text-center">
      <p className="type-caption kit-muted">{eyebrow}</p>
      <h2 className="mt-2 text-[clamp(26px,3.4vw,48px)] font-semibold leading-[1.05] tracking-[-0.03em]">{title}</h2>
      {sub && <p className="kit-muted mx-auto mt-3 max-w-[52ch] text-[clamp(14px,1.2vw,17px)] leading-[1.5]">{sub}</p>}
    </div>
  );
}

function Tile({ tone, i, className = "", children }: { tone: WrapTone; i: number; className?: string; children: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 26, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ ...pop, delay: 0.1 + i * 0.07 }}
      className={`kit-tile gift-${tone} rounded-[28px] p-[clamp(16px,1.6vw,24px)] ${className}`}>
      <span className="gift-pat" /><div className="relative flex h-full flex-col">{children}</div>
    </motion.div>
  );
}

function Glance({ who }: { who: KitWho }) {
  const f = useKitFacts(who.clientId);
  const { project: currentProject, plan, nextCall } = usePortalProject();
  const done = Math.min(1, Math.max(0, (f.total - f.left) / f.total));
  return (
    <div className="w-full max-w-[960px]">
      <PageTitle eyebrow="At a glance" title={<>Your project, in one look</>} sub="The few things worth knowing. Everything else is one tap away in your portal." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        <Tile tone="lilac" i={0} className="col-span-2">
          <p className="type-caption opacity-70">{f.type}</p>
          <p className="mt-1 text-[clamp(26px,3vw,40px)] font-semibold leading-[1.05] tracking-[-0.03em]">{currentProject.name}</p>
          <p className="mt-2 line-clamp-2 max-w-[52ch] text-[14px] leading-[1.45] opacity-80">{f.brief}</p>
        </Tile>
        <Tile tone="peach" i={1} className="col-span-2 md:col-span-1">
          <p className="type-caption opacity-70">Timeline</p>
          <p className="mt-1 text-[22px] font-semibold tracking-[-0.02em]">{currentProject.start} → {currentProject.due}</p>
          <div className="mt-auto pt-4">
            <div className="h-2 overflow-hidden rounded-full bg-white/50"><motion.div className="h-full rounded-full" style={{ background: "var(--g-c)", width: `${done * 100}%`, originX: 0 }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.5, duration: 1, ease }} /></div>
            <p className="mt-2 text-[12px] font-medium opacity-75">{f.left} days to launch</p>
          </div>
        </Tile>
        <Tile tone="lime" i={2}>
          <p className="type-caption opacity-70">Investment</p>
          <p className="display-num mt-1 text-[clamp(24px,2.6vw,34px)] leading-none">₹<CountUp to={f.sum.total} /></p>
          <p className="mt-auto pt-3 text-[12.5px] leading-snug opacity-80">In {plan.length} parts, only as work is done</p>
        </Tile>
        <Tile tone="sky" i={3}>
          <p className="type-caption opacity-70">Revisions</p>
          <p className="display-num mt-1 text-[clamp(24px,2.6vw,34px)] leading-none">{currentProject.revisionsIncluded}</p>
          <p className="mt-auto pt-3 text-[12.5px] leading-snug opacity-80">Change rounds included</p>
        </Tile>
        <Tile tone="rose" i={4} className="col-span-2 md:col-span-1">
          <p className="type-caption opacity-70">Who's building it</p>
          <ul className="mt-2 flex flex-col gap-2">
            {f.team.map((m) => <li key={m.id} className="flex items-center gap-2.5"><MemberAvatar m={m} size={30} /><span className="min-w-0"><span className="block truncate text-[13px] font-semibold leading-tight">{m.name}</span><span className="block truncate text-[11.5px] opacity-75">{m.title}</span></span></li>)}
          </ul>
        </Tile>
      </div>
      {who.lead && <p className="kit-muted mt-4 text-center text-[13px]">Your lead is {who.lead}.{nextCall ? ` Next call: ${nextCall}.` : ""}</p>}
    </div>
  );
}

const countWord = (n: number) => ["No", "One", "Two", "Three", "Four", "Five", "Six"][n] ?? String(n);

function Steps() {
  const still = useReducedMotion();
  const { phases, moments } = usePortalProject();
  return (
    <div className="w-full max-w-[1040px]">
      <PageTitle eyebrow="How we'll work" title={`${countWord(phases.length)} step${phases.length === 1 ? "" : "s"}. You approve each one.`} sub="Nothing moves forward without your go-ahead. And every step we finish together comes with a small gift on your portal." />
      <div className="relative">
        <motion.span aria-hidden className="absolute left-[12.5%] right-[12.5%] top-[30px] hidden h-[2px] rounded-full bg-white/25 md:block" style={{ originX: 0 }} initial={{ scaleX: still ? 1 : 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1, ease, delay: 0.2 }} />
        <motion.span aria-hidden className="absolute bottom-6 left-[29px] top-6 w-[2px] rounded-full bg-white/25 md:hidden" style={{ originY: 0 }} initial={{ scaleY: still ? 1 : 0 }} animate={{ scaleY: 1 }} transition={{ duration: 1, ease, delay: 0.2 }} />
        <ol className="relative grid gap-5 md:grid-cols-4 md:gap-4">
          {phases.map((p, i) => {
            const tone = moments.find((m) => m.phaseId === p.id)?.wrap ?? "lilac";
            return (
              <motion.li key={p.id} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ ...pop, delay: 0.35 + i * 0.15 }} className="flex items-start gap-4 md:flex-col md:items-center md:text-center">
                <span className={`kit-tile gift-${tone} grid h-[60px] w-[60px] shrink-0 place-items-center rounded-[20px] text-[18px] font-semibold`}>
                  <span className="gift-pat" /><span className="relative">{p.status === "done" ? <Check className="h-6 w-6" strokeWidth={3} /> : i + 1}</span>
                </span>
                <div className="min-w-0">
                  <p className="text-[17px] font-semibold tracking-[-0.01em]">{p.name}</p>
                  <p className="kit-muted mt-0.5 text-[13px] leading-snug">{p.headline}</p>
                  <p className={`mt-2 inline-flex h-7 items-center rounded-full px-3 text-[12px] font-medium ${p.status === "done" ? "bg-[oklch(0.75_0.17_150/0.22)] text-[oklch(0.88_0.13_150)]" : p.status === "current" ? "bg-white text-[oklch(0.2_0.02_150)]" : "kit-btn"}`}>
                    {p.status === "done" ? "Done" : p.status === "current" ? "In progress" : `Up next · ${p.when}`}
                  </p>
                </div>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

const docTone: Record<ClientDoc["kind"], WrapTone> = { proposal: "lilac", contract: "sky", invoice: "lime", file: "peach" };
const docIcon: Record<ClientDoc["kind"], typeof FileText> = { proposal: FileText, contract: FileSignature, invoice: Wallet, file: ImageIcon };
const docStatus: Record<ClientDoc["status"], string> = { waiting: "Waiting for you", accepted: "Accepted", paid: "Paid", shared: "Shared with you", declined: "Declined" };

function Documents({ onOpen }: { onOpen: () => void }) {
  const { docs } = usePortalProject();
  // Up to four papers: the proposal, what's waiting on the client, then shared files.
  const rank = (d: ClientDoc) => (d.kind === "proposal" ? 0 : d.status === "waiting" ? 1 : d.kind === "file" ? 2 : 3);
  const picks = [...docs].sort((a, b) => rank(a) - rank(b)).slice(0, 4);
  const waitingDoc = picks.find((d) => d.status === "waiting");
  const fan = [-13, -4.5, 4.5, 13], lift = [18, 4, 4, 18];
  return (
    <div className="w-full max-w-[960px]">
      <PageTitle eyebrow="Your documents" title="Everything in writing" sub={`Proposal, contract and files, all kept in Documents.${waitingDoc ? ` One thing is waiting for you: the ${waitingDoc.kind}.` : ""}`} />
      <div className="relative mx-auto h-[clamp(250px,36vh,320px)] w-full">
        {picks.map((d, i) => {
          const Icon = docIcon[d.kind];
          const waiting = d.status === "waiting";
          return (
            <motion.button key={d.id} type="button" onClick={onOpen} aria-label={`${d.name} · ${docStatus[d.status]}`}
              initial={{ x: "-50%", y: 40, rotate: 0, opacity: 0 }} animate={{ x: `${-50 + (i - 1.5) * 52}%`, y: lift[i]!, rotate: fan[i]!, opacity: 1 }} whileHover={{ y: lift[i]! - 16 }} whileTap={{ scale: 0.97 }}
              transition={{ ...pop, delay: 0.15 + i * 0.08 }}
              className={`kit-paper absolute left-1/2 top-0 flex h-[clamp(210px,31vh,270px)] w-[clamp(138px,19vw,210px)] flex-col overflow-hidden rounded-[18px] text-left ${waiting ? "z-10" : ""}`}>
              <span className={`kit-tile gift-${docTone[d.kind]} flex h-14 shrink-0 items-center gap-2 rounded-none px-3.5 !shadow-none`}><span className="gift-pat" /><Icon className="relative h-4 w-4" strokeWidth={2.2} /><span className="relative text-[11px] font-semibold uppercase tracking-[0.08em]">{d.kind}</span></span>
              <span className="flex min-h-0 flex-1 flex-col p-3.5">
                <span className="line-clamp-2 text-[13.5px] font-semibold leading-tight">{d.name}</span>
                <span className="mt-1.5 line-clamp-4 text-[11.5px] leading-[1.45] text-[oklch(0.45_0.01_260)]">{d.summary}</span>
                <span className={`mt-auto inline-flex h-6 w-fit items-center rounded-full px-2.5 text-[11px] font-semibold ${waiting ? "bg-[oklch(0.93_0.06_60)] text-[oklch(0.45_0.13_50)]" : "bg-[oklch(0.93_0.06_150)] text-[oklch(0.4_0.11_152)]"}`}>{docStatus[d.status]}</span>
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

function Promises({ who }: { who: KitWho }) {
  const f = useKitFacts(who.clientId);
  const { project: currentProject, plan, nextCall } = usePortalProject();
  const c = f.commitments;
  const items: { tone: WrapTone; Icon: typeof Clock; big: string; label: string; stub: string }[] = [
    { tone: "lilac", Icon: Clock, big: `${c?.responseHours ?? 24}h`, label: "We reply within a working day", stub: c?.channel ?? "WhatsApp + email" },
    { tone: "sky", Icon: RefreshCcw, big: String(currentProject.revisionsIncluded), label: "Revision rounds included", stub: `Extra rounds ₹${inr(c?.extraRevisionRate ?? 2500)}` },
    { tone: "lime", Icon: LifeBuoy, big: `${c?.supportDays ?? 14} days`, label: "Support after launch", stub: "Bugs fixed free" },
    { tone: "peach", Icon: CalendarCheck, big: "Weekly", label: c?.meetings ?? "Check-in call", stub: nextCall ? `Next ${nextCall.split("·")[0]?.trim()}` : "Set with your studio" },
    { tone: "rose", Icon: Wallet, big: `${plan.length} parts`, label: "You pay only as work is done", stub: plan.map((p) => p.share).join(" · ") + " %" },
    { tone: "lilac", Icon: ShieldCheck, big: "100%", label: "The final files are yours", stub: "From launch day" },
  ];
  return (
    <div className="w-full max-w-[880px]">
      <PageTitle eyebrow="Our promises" title="What you can hold us to" sub="Written into your contract. If we ever miss one, tell us. We take them personally." />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
        {items.map((t, i) => (
          <motion.div key={t.label} initial={{ opacity: 0, rotateX: -75, y: 10 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} transition={{ ...pop, delay: 0.1 + i * 0.08 }} style={{ transformPerspective: 900, originY: 0 }}
            className={`kit-tile ticket gift-${t.tone} flex items-stretch rounded-[20px]`}>
            <span className="gift-pat" />
            <span className="relative flex min-w-0 flex-1 items-center gap-3 py-3.5 pl-5 pr-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/70"><t.Icon className="h-[18px] w-[18px]" strokeWidth={2.2} /></span>
              <span className="min-w-0"><span className="display-num block text-[22px] leading-none">{t.big}</span><span className="mt-1 block truncate text-[13px] font-medium opacity-85">{t.label}</span></span>
            </span>
            <span className="ticket-cut relative flex w-[34%] shrink-0 items-center py-3.5 pl-3.5 pr-5 text-[11.5px] font-medium leading-snug opacity-80">{t.stub}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function Ready({ kit, who, onFirst }: { kit: WelcomeKit; who: KitWho; onFirst: () => void }) {
  const tour = [
    { Icon: FolderKanban, label: "Projects", hint: "Progress & approvals" },
    { Icon: FileText, label: "Documents", hint: "Sign & download" },
    { Icon: Wallet, label: "Payments", hint: "Pay in one slide" },
    { Icon: MessageCircle, label: "Messages", hint: `Talk to ${firstName(who.lead)}` },
  ];
  return (
    <div className="flex w-full max-w-[860px] flex-col items-center text-center">
      <div className="relative">
        <Confetti n={40} spread={300} className="top-[35%]" />
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...pop, delay: 0.05 }}>
          <GiftBox tone={kit.wrap} size="min(220px, 46vw, 26vh)" state="open"
            card={<div className="grid h-full place-items-center"><span className="bg-success grid h-[42%] max-h-12 w-[42%] max-w-12 place-items-center rounded-full text-white"><Check className="h-1/2 w-1/2" strokeWidth={3} /></span></div>} />
        </motion.div>
      </div>
      <h2 className="mt-[clamp(18px,3vh,32px)] text-[clamp(28px,3.8vw,54px)] font-semibold leading-[1.04] tracking-[-0.035em]">You're all set, {firstName(who.name)}.</h2>
      <p className="kit-muted mt-3 max-w-[48ch] text-[clamp(14px,1.2vw,17px)] leading-[1.5]">Progress, files, payments and {firstName(who.lead)} are all one tap away. You'll find a gift here every time a step is done.</p>
      <ul className="mt-[clamp(18px,3vh,32px)] grid w-full grid-cols-2 gap-2.5 sm:grid-cols-4">
        {tour.map((t, i) => (
          <motion.li key={t.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.06, duration: 0.45, ease }} className="kit-btn flex items-center gap-2.5 rounded-[18px] px-3 py-3 text-left">
            <t.Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={2} /><span className="min-w-0"><span className="block text-[13px] font-semibold">{t.label}</span><span className="kit-muted block truncate text-[11.5px]">{t.hint}</span></span>
          </motion.li>
        ))}
      </ul>
      <button type="button" onClick={onFirst} className="kit-btn mt-4 inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-medium">First up: review contract v2<ArrowRight className="h-4 w-4" /></button>
    </div>
  );
}

/* ---------- The kit ---------- */

export function WelcomeKitView({ kit, who, preview, onClose, onGo }: { kit: WelcomeKit; who: KitWho; preview?: boolean; onClose: () => void; onGo?: (sheet: string) => void }) {
  const saved = welcomeOf(welcomeStore.get(), who.clientId);
  const start = preview || saved.opened ? 0 : clampPage(saved.page);
  const [page, setPage] = useState(start);
  const [dir, setDir] = useState(1);
  const [unwrapped, setUnwrapped] = useState(start > 0);
  const last = kitPages.length - 1;

  const go = (n: number) => {
    const to = clampPage(n);
    if (to === page) return;
    if (to > 0 && !unwrapped) setUnwrapped(true);
    setDir(to > page ? 1 : -1); setPage(to); haptic();
    if (!preview) welcome.setPage(who.clientId, to);
  };
  const finish = () => { if (!preview) welcome.finish(who.clientId); onClose(); };
  const goTo = (sheet: string) => { finish(); if (!preview) setTimeout(() => onGo?.(sheet), 260); };
  const unwrap = () => { if (unwrapped) return; setUnwrapped(true); setTimeout(() => go(1), 1150); };
  const next = () => (page === 0 && !unwrapped ? unwrap() : page === last ? finish() : go(page + 1));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") { e.preventDefault(); next(); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(page - 1); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const key = kitPages[page]!;
  return (
    <Layer onClose={finish}>
      <motion.div role="dialog" aria-modal="true" aria-label={`Welcome kit from ${who.studio}`} className="kit-stage fixed inset-0 z-[85] flex flex-col overflow-hidden"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.3 } }} transition={{ duration: 0.4 }}>
        <AnimatePresence initial={false}>
          <motion.span key={page} aria-hidden className="kit-glow" style={{ "--glow": glow[page] } as MotionStyle} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }} />
        </AnimatePresence>

        <header className="relative z-10 flex items-center justify-between gap-3 px-[clamp(16px,3vw,40px)] pt-[max(16px,env(safe-area-inset-top))]">
          <div className="flex min-w-0 items-center gap-3">
            <MiniGift tone={kit.wrap} size={34} />
            <span className="min-w-0"><span className="block text-[13px] font-semibold leading-tight">Welcome kit</span><span className="kit-muted block truncate text-[12px]">{who.studio} × {who.company}</span></span>
            {preview && <span className="ml-1 inline-flex h-7 items-center rounded-full bg-white px-2.5 text-[11px] font-semibold text-[oklch(0.2_0.02_150)]">Preview</span>}
          </div>
          {page < last && <button type="button" onClick={finish} className="kit-btn h-10 shrink-0 rounded-full px-4 text-[13px] font-medium">{preview ? "Close" : "Skip"}</button>}
          {page === last && <button type="button" onClick={finish} aria-label="Close" className="kit-btn grid h-10 w-10 shrink-0 place-items-center rounded-full"><X className="h-4 w-4" /></button>}
        </header>

        <main className="relative z-0 flex min-h-0 flex-1 overflow-y-auto overflow-x-hidden [scrollbar-width:none]">
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.div key={key} custom={dir}
              variants={{ enter: (d: number) => ({ opacity: 0, x: d * 70 }), center: { opacity: 1, x: 0 }, exit: (d: number) => ({ opacity: 0, x: d * -70 }) }}
              initial="enter" animate="center" exit="exit" transition={{ duration: 0.38, ease }}
              drag={page > 0 ? "x" : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.16} dragSnapToOrigin
              onDragEnd={(_, info) => { if (info.offset.x < -80) next(); else if (info.offset.x > 80) go(page - 1); }}
              className="m-auto flex w-full justify-center px-[clamp(16px,4vw,56px)] py-[clamp(16px,3vh,40px)]">
              {key === "parcel" && <Parcel kit={kit} who={who} opened={unwrapped} onUnwrap={unwrap} />}
              {key === "letter" && <Letter kit={kit} who={who} />}
              {key === "glance" && <Glance who={who} />}
              {key === "steps" && <Steps />}
              {key === "documents" && <Documents onOpen={() => goTo("documents")} />}
              {key === "promises" && <Promises who={who} />}
              {key === "ready" && <Ready kit={kit} who={who} onFirst={() => goTo("documents")} />}
            </motion.div>
          </AnimatePresence>
        </main>

        <footer className="relative z-10 mx-auto w-full max-w-[720px] px-[clamp(16px,3vw,40px)] pb-[max(18px,env(safe-area-inset-bottom))] pt-3">
          <div className="flex gap-1.5" aria-hidden>
            {kitPages.map((p, i) => (
              <span key={p} className="kit-seg h-1 flex-1 overflow-hidden rounded-full">
                <motion.span className="kit-seg-fill block h-full rounded-full" initial={false} animate={{ scaleX: i <= page ? 1 : 0 }} transition={{ duration: 0.45, ease }} />
              </span>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <button type="button" onClick={() => go(page - 1)} disabled={page === 0} aria-label="Previous page" className="kit-btn grid h-12 w-12 shrink-0 place-items-center rounded-full disabled:opacity-30"><ArrowLeft className="h-5 w-5" /></button>
            <span className="kit-muted text-[13px] font-medium tabular-nums" aria-live="polite">{page + 1} / {kitPages.length}</span>
            <div className="relative shrink-0 rounded-full">
              <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={next} disabled={page === 0 && unwrapped}
                className="kit-cta flex h-12 shrink-0 items-center gap-2 rounded-full px-6 text-[14px] font-semibold disabled:opacity-50">
                {page === 0 ? (unwrapped ? "Opening…" : "Unwrap") : page === last ? "Enter your portal" : "Continue"}<ArrowRight className="h-4 w-4" />
              </motion.button>
              {page === 0 && <PeelFilm onPeel={unwrap} />}
            </div>
          </div>
        </footer>
      </motion.div>
    </Layer>
  );
}

/** The client's own kit: what the studio wrote for them (or the default note). */
export function useClientKit(clientId: string): { kit: WelcomeKit; who: KitWho } {
  const clients = clientsStore.use();
  const c = clients.find((x) => x.id === clientId);
  const { user, project, lead } = usePortalProject();
  const name = c?.name ?? user.name;
  const company = c?.company ?? user.company;
  const who: KitWho = { clientId, name, company, city: c?.city, studio: user.freelancer, lead };
  const kit = c?.portal?.welcome ?? defaultKit({ client: name, project: project.name || undefined, studio: who.studio || "your studio", signedBy: lead });
  return { kit, who };
}

/** Mounted on /client (inside the sheet provider): the kit the signed-in client unwraps. */
export function ClientWelcome({ clientId }: { clientId: string }) {
  const { kit, who } = useClientKit(clientId);
  const { open } = useSheet();
  return <WelcomeKitView kit={kit} who={who} onClose={kitUi.close} onGo={open} />;
}

/* ---------- Freelancer side: write the kit (Clients → Portal) ---------- */

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/**
 * Write the note, sign it and pick the wrap. Preview shows exactly what the client unwraps.
 * The status line tells the studio when the client opened it.
 */
export function WelcomeKitPanel({ kit: value, onChange, who: w }: { kit?: WelcomeKit | undefined; onChange: (k: WelcomeKit) => void; who: { clientId?: string | undefined; name: string; company: string; city?: string | undefined } }) {
  const s = useSession();
  const projects = projectsStore.use();
  const studio = s?.workspace ?? "";
  const signer = s?.name ?? "";
  const fresh = defaultKit({ client: w.name || "there", project: projects.find((p) => p.clientId === w.clientId)?.name, studio: studio || "our studio", signedBy: signer });
  const kit = value ?? fresh;
  const state = useWelcome(w.clientId ?? "_new");
  const [preview, setPreview] = useState(false);
  const set = <K extends keyof WelcomeKit>(k: K, v: WelcomeKit[K]) => onChange({ ...kit, [k]: v });
  const who: KitWho = { clientId: w.clientId ?? "_preview", name: w.name || "Your client", company: w.company || "Their company", city: w.city, studio, lead: signer };
  return (
    <Panel title="Welcome kit" right={w.clientId ? <span className="type-footnote flex items-center gap-1.5 text-muted-foreground"><span className={`h-2 w-2 rounded-full ${state.opened ? "bg-primary" : "bg-foreground/25"}`} />{state.opened && state.openedAt ? `Opened ${when(state.openedAt)}` : "Not opened yet"}</span> : undefined}>
      <p className="type-footnote text-muted-foreground">A wrapped welcome they unwrap the first time they sign in: your note, their project at a glance, the steps, documents and your promises.</p>
      <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Wrapping">
        {wrapTones.map((t) => (
          <button key={t} type="button" role="radio" aria-checked={kit.wrap === t} onClick={() => { haptic(); set("wrap", t); }}
            className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3.5 transition-colors ${kit.wrap === t ? "bg-ink text-ink-foreground" : "bg-foreground/[0.05] hover:bg-foreground/[0.08]"}`}>
            <MiniGift tone={t} size={32} /><span className="type-footnote font-medium">{wraps[t].label}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-col gap-3">
        <Label label="Your note" hint={<button type="button" onClick={() => set("note", fresh.note)} className="inline-flex items-center gap-1 font-medium hover:text-foreground"><RotateCcw className="h-3 w-3" />Reset</button>}>
          <textarea rows={5} value={kit.note} onChange={(e) => set("note", e.target.value)} className={areaCls} />
        </Label>
        <Label label="Signed by"><input value={kit.signedBy} onChange={(e) => set("signedBy", e.target.value)} className={fieldCls} /></Label>
      </div>
      <button type="button" onClick={() => { haptic(); setPreview(true); }} className="gloss-btn type-subhead mt-4 inline-flex h-10 items-center gap-2 rounded-full px-4 font-medium"><Eye className="h-4 w-4" />Preview what they'll see</button>
      <AnimatePresence>{preview && <WelcomeKitView key="preview" kit={kit} who={who} preview onClose={() => setPreview(false)} />}</AnimatePresence>
    </Panel>
  );
}
