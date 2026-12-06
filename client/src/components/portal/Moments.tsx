import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { ArrowUpRight, Sparkles, X } from "lucide-react";
import { SecLabel, rise } from "./HomeSections";
import { Confetti, GiftBox } from "./Gifts";
import { haptic, useSheet } from "./Sheet";
import { ActionPill, CountTile, Layer, ThumbStack } from "./Widgets";
import { phaseProgress, type Phase } from "@/data/clientProjects";
import { useWorkspaceData } from "@/data/workspace";
import { momentState, openedCount, type Moment, type MomentState } from "@/data/welcome";
import { daysUntil } from "@/lib/dates";
import { useSession } from "@/lib/session";
import { useWelcome, welcome } from "@/lib/welcome";

/*
 * Moments: one wrapped gift per project phase on the client's overview. A finished phase can be
 * unwrapped (what was made, one number, a thank-you from the studio); the current phase shows its
 * progress on a capsule; later phases stay sealed with a countdown. "2 / 4 opened" keeps the
 * collection in view.
 */

const size = "min(40vw, clamp(150px, 12vw, 250px))";

function Caption({ phase, state, pct }: { phase: Phase; state: MomentState; pct: number }) {
  const clientToday = useWorkspaceData().client.today;
  const days = daysUntil(phase.when, clientToday);
  const sub = state === "unwrap" ? "Ready to unwrap" : state === "open" ? "Opened · tap to look again" : state === "progress" ? `In progress · ${pct}%` : days !== null && days > 0 ? `Opens ${phase.when} · ${days} days` : "Coming up";
  return (
    <span className="flex flex-col items-center text-center">
      <span className="t-sm font-semibold">{phase.name}</span>
      <span className={`t-xs mt-0.5 ${state === "unwrap" ? "font-medium text-primary" : "text-muted-foreground"}`}>{sub}</span>
    </span>
  );
}

function MomentTile({ m, phase, state, opening, i, onPick }: { m: Moment; phase: Phase; state: MomentState; opening: boolean; i: number; onPick: () => void }) {
  const clientToday = useWorkspaceData().client.today;
  const pct = phaseProgress(phase);
  const days = daysUntil(phase.when, clientToday) ?? 0;
  const live = state === "unwrap" || state === "open";
  const overlay = state === "unwrap" && !opening
    ? <span className="gift-capsule justify-center"><span className="t-xs flex items-center gap-1.5 font-semibold" style={{ color: "var(--g-ink)" }}><Sparkles className="h-3.5 w-3.5" />Tap to unwrap</span></span>
    : state === "progress"
      ? <span className="gift-capsule"><span className="gift-capsule-fill t-xs" style={{ width: `${Math.max(pct, 22)}%` }}>{pct}%</span></span>
      : state === "sealed" ? <span className="pointer-events-auto origin-bottom rotate-[-6deg]"><CountTile days={days} size={46} /></span> : null;
  return (
    <motion.li {...rise(9 + i)} className="flex min-w-0 justify-center">
      <motion.button type="button" disabled={!live} onClick={onPick} {...(live ? { whileHover: { y: -6 }, whileTap: { scale: 0.96 } } : {})}
        aria-label={`${phase.name}: ${state === "unwrap" ? "unwrap your gift" : state === "open" ? "open your gift" : state === "progress" ? "in progress" : "sealed until " + phase.when}`}
        className="relative flex flex-col items-center gap-3 rounded-[28px] px-2 pb-2 pt-4 outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-default">
        {opening && <Confetti n={24} spread={160} className="top-[35%]" />}
        <GiftBox tone={m.wrap} size={size} state={opening ? "opening" : state === "open" ? "open" : "sealed"} breathe={state === "unwrap"} overlay={overlay}
          style={state === "sealed" ? { filter: "saturate(0.75)" } : undefined}
          card={<span className="flex h-full flex-col justify-center gap-1 p-[10%] text-left"><span className="text-[10px] font-semibold uppercase tracking-[0.1em]" style={{ color: "var(--g-c)" }}>{phase.name}</span><span className="line-clamp-2 text-[clamp(11px,0.8vw,14px)] font-semibold leading-tight">{m.title}</span></span>} />
        <Caption phase={phase} state={opening ? "open" : state} pct={pct} />
      </motion.button>
    </motion.li>
  );
}

function Reveal({ m, phase, onClose }: { m: Moment; phase: Phase; onClose: () => void }) {
  const { deliverables, project } = useWorkspaceData().clientProjects;
  const { open } = useSheet();
  const made = deliverables.filter((d) => m.deliverables.includes(d.id));
  return (
    <Layer onClose={onClose}>
      <motion.div className="modal-scrim fixed inset-0 z-[85] grid place-items-center p-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
        <motion.div role="dialog" aria-modal="true" aria-label={`${phase.name} gift`} onClick={(e) => e.stopPropagation()}
          initial={{ y: 40, scale: 0.94, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 24, scale: 0.97, opacity: 0 }} transition={{ type: "spring", stiffness: 320, damping: 28 }}
          className={`modal-card gift-${m.wrap} relative w-[min(440px,100%)] overflow-hidden rounded-[34px] p-6`}>
          <span aria-hidden className="absolute inset-x-0 top-0 h-40 opacity-60" style={{ background: "linear-gradient(180deg, var(--g-a), transparent)" }} />
          <button onClick={onClose} aria-label="Close" className="gloss-btn absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full"><X className="h-4 w-4" /></button>
          <div className="relative flex justify-center pt-2">
            <Confetti n={26} spread={190} className="top-[40%]" />
            <GiftBox tone={m.wrap} size={200} state="open"
              card={<span className="flex h-full flex-col items-center justify-center gap-1 p-3 text-center"><span className="env-script text-[30px]">Thank you</span></span>} />
          </div>
          <p className="type-caption relative mt-5 text-muted-foreground">{phase.name} · done {phase.when}</p>
          <h3 className="type-title-2 relative mt-1">{m.title}</h3>
          <p className="type-subhead relative mt-1 text-muted-foreground">{m.stat}</p>
          {made.length > 0 && (
            <div className="relative mt-4 flex items-center gap-3">
              <ThumbStack size={46} fills={made.map((d) => `linear-gradient(150deg, ${d.tone[0]}, ${d.tone[1]})`)} />
              <span className="type-footnote min-w-0 text-muted-foreground">{made.map((d) => d.name).join(", ")}</span>
            </div>
          )}
          <blockquote className="relative mt-5 rounded-[20px] bg-foreground/[0.04] p-4">
            <p className="type-body">“{m.thanks}”</p>
            <footer className="type-footnote mt-2 font-medium text-muted-foreground">{project ? `${project.lead}, ${project.freelancer}` : ""}</footer>
          </blockquote>
          <div className="relative mt-5 flex flex-wrap justify-end gap-2">
            <ActionPill label="Keep it" onClick={onClose} icon={<X className="h-4 w-4" />} />
            <ActionPill tone="primary" label="See it in your project" icon={<ArrowUpRight className="h-4 w-4" />} onClick={() => { onClose(); setTimeout(() => open("projects"), 200); }} />
          </div>
        </motion.div>
      </motion.div>
    </Layer>
  );
}

export function Moments({ no = "03" }: { no?: string }) {
  const s = useSession();
  const id = s?.kind === "client" ? s.clientId ?? "" : "";
  const { moments, clientProjects: { phases } } = useWorkspaceData();
  const w = useWelcome(id);
  const [opening, setOpening] = useState<string | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const list = moments.flatMap((m) => { const phase = phases.find((p) => p.id === m.phaseId); return phase ? [{ m, phase }] : []; });
  const count = openedCount(list.map((x) => ({ phaseId: x.m.phaseId, status: x.phase.status })), w.moments);
  const pick = (m: Moment, state: MomentState) => {
    if (opening) return;
    if (state === "open") { haptic(); setShown(m.phaseId); return; }
    haptic(14); setOpening(m.phaseId);
    setTimeout(() => { welcome.unwrap(id, m.phaseId); setOpening(null); setShown(m.phaseId); }, 900);
  };
  const reveal = list.find((x) => x.m.phaseId === shown);
  if (!list.length) return null;
  return (
    <motion.section {...rise(8)} className="flex flex-col gap-g">
      <SecLabel no={no} title="Moments" />
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <p className="t-sm max-w-[60ch] text-muted-foreground">A gift for every step we finish together. {count.ready > 0 ? <span className="font-medium text-foreground">{count.ready} ready to unwrap.</span> : `Next one arrives with ${list.find((x) => x.phase.status === "current")?.phase.name ?? "launch"}.`}</p>
        <span className="capsule t-xs inline-flex h-8 items-center gap-2 rounded-full px-3 font-semibold tabular-nums">
          <span className="flex gap-1">{list.map((x) => <span key={x.m.phaseId} className={`h-2 w-2 rounded-full ${w.moments.includes(x.m.phaseId) ? "bg-primary" : "bg-foreground/15"}`} />)}</span>
          {count.opened} / {count.total} opened
        </span>
      </div>
      <ul className="grid grid-cols-2 gap-g lg:grid-cols-4">
        {list.map(({ m, phase }, i) => {
          const state = momentState(phase.status, w.moments.includes(m.phaseId));
          return <MomentTile key={m.phaseId} m={m} phase={phase} state={state} opening={opening === m.phaseId} i={i} onPick={() => pick(m, state)} />;
        })}
      </ul>
      <AnimatePresence>{reveal && <Reveal key={reveal.m.phaseId} m={reveal.m} phase={reveal.phase} onClose={() => setShown(null)} />}</AnimatePresence>
    </motion.section>
  );
}
