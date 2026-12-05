import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { Bell, Check, Download, Link2, Send, Wand2 } from "lucide-react";
import { docSteps, fdocsSeed, kindLabel, stageIndex, waitingOnClient, type FDoc, type FDocKind } from "@/data/freelancerDocs";
import { freelancerActivity, type ActivityThumb } from "@/data/activity";
import { inr } from "./useCountUp";
import { haptic, useSheet } from "./Sheet";
import { Thumb } from "./TopMenus";
import { SectionHead, Toast, Widget, springy } from "./Widgets";

const kindTone: Record<FDocKind, string> = { proposal: "tag-sky", contract: "tag-lilac", invoice: "tag-lime", nda: "tag-peach" };
const thumbFor = (d: FDoc): ActivityThumb => (d.kind === "invoice" ? "receipt" : d.stage === "signed" ? "signed" : "doc");

/* Paper stack that fans out on hover / tap; tapping filters the list. */
function Stack({ kind, count, active, onClick, i }: { kind: FDocKind; count: number; active: boolean; onClick: () => void; i: number }) {
  return (
    <motion.button onClick={onClick} initial="rest" animate={active ? "open" : "rest"} whileHover="open" whileTap={{ scale: 0.95 }}
      variants={{ rest: { y: 0 }, open: { y: -4 } }} transition={{ ...springy, delay: 0.04 * i }}
      className={`flex flex-col items-center gap-2 rounded-[26px] p-3 pb-3.5 transition-colors ${active ? "bg-foreground/[0.05]" : "hover:bg-foreground/[0.03]"}`}>
      <div className="relative h-24 w-20">
        {[2, 1, 0].map((k) => (
          <motion.div key={k} variants={{ rest: { rotate: k * 4 - 4, x: 0 }, open: { rotate: (k - 1) * 12, x: (k - 1) * 14, y: k === 1 ? -6 : 0 } }} transition={springy}
            className="paper-thumb absolute inset-0 flex flex-col gap-1.5 rounded-[8px] p-2.5" style={{ zIndex: 3 - k }}>
            <span className={`tag ${kindTone[kind]} h-2.5 w-8 rounded-full`} />
            {[80, 100, 70, 90].map((w, j) => <span key={j} className="h-[3px] rounded-full bg-muted-foreground/20" style={{ width: `${w}%` }} />)}
          </motion.div>
        ))}
        <span className="notif-badge absolute -right-2 -top-2 z-10 grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[11px] font-semibold">{count}</span>
      </div>
      <span className={`text-[13px] ${active ? "font-semibold" : "font-medium"}`}>{kindLabel[kind]}</span>
    </motion.button>
  );
}

function Steps({ d }: { d: FDoc }) {
  const steps = docSteps(d.kind); const at = stageIndex(d);
  return (
    <div className="flex items-center gap-1" title={steps.join(" → ")}>
      {steps.map((s, i) => (
        <motion.span key={s} layout className={`h-1.5 rounded-full ${i <= at ? (d.overdue && i === at ? "bg-[oklch(0.66_0.2_25)]" : "bg-[oklch(0.68_0.15_150)]") : "bg-muted"}`}
          animate={{ width: i === at ? 22 : 8 }} transition={springy} />
      ))}
      <span className={`ml-1.5 whitespace-nowrap text-[11px] font-medium capitalize ${d.overdue ? "text-destructive" : "text-muted-foreground"}`}>{d.overdue ? "Overdue" : d.stage}{d.views ? ` · ${d.views}×` : ""}</span>
    </div>
  );
}

function DocRow({ d, i, onSend, onNudge, nudged, onCopy }: { d: FDoc; i: number; onSend: () => void; onNudge: () => void; nudged: boolean; onCopy: () => void }) {
  const finished = d.stage === "signed" || d.stage === "paid";
  return (
    <motion.li layout="position" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.03 * i } }} exit={{ opacity: 0, scale: 0.97 }}
      className="flex items-center gap-3 border-b border-border/60 py-3 last:border-0">
      <Thumb kind={thumbFor(d)} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-medium">{d.name}</p>
        <p className="truncate text-[12px] text-muted-foreground">{d.client} · {d.date}{d.amount ? ` · ₹${inr(d.amount)}` : ""}</p>
        <div className="mt-1.5"><Steps d={d} /></div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <motion.button whileTap={{ scale: 0.88 }} onClick={onCopy} aria-label="Copy share link" className="gloss-btn hidden h-9 w-9 place-items-center rounded-full sm:grid"><Link2 className="h-4 w-4" /></motion.button>
        {d.stage === "draft" ? (
          <motion.button whileTap={{ scale: 0.92 }} onClick={onSend} aria-label="Send" className="bg-success flex h-10 w-10 items-center justify-center gap-1.5 rounded-full text-[12.5px] font-medium text-primary-foreground sm:h-9 sm:w-auto sm:px-3.5"><Send className="h-4 w-4 sm:h-3.5 sm:w-3.5" /><span className="hidden sm:inline">Send</span></motion.button>
        ) : finished ? (
          <motion.button whileTap={{ scale: 0.88 }} aria-label="Download" className="gloss-btn grid h-10 w-10 sm:h-9 sm:w-9 place-items-center rounded-full"><Download className="h-4 w-4" /></motion.button>
        ) : (
          <motion.button whileTap={{ scale: 0.92 }} disabled={nudged} onClick={onNudge} aria-label={nudged ? "Nudged" : "Nudge"} className={`flex h-10 w-10 items-center justify-center gap-1.5 rounded-full text-[12.5px] font-medium sm:h-9 sm:w-auto sm:px-3.5 ${nudged ? "bg-accent text-accent-foreground" : "bg-ink text-ink-foreground"}`}>
            {nudged ? <><Check className="h-4 w-4 sm:h-3.5 sm:w-3.5" strokeWidth={3} /><span className="hidden sm:inline">Nudged</span></> : <><span className="anim-bell grid"><Bell className="h-4 w-4 sm:h-3.5 sm:w-3.5" /></span><span className="hidden sm:inline">Nudge</span></>}
          </motion.button>
        )}
      </div>
    </motion.li>
  );
}

export function FreelancerDocumentsPage() {
  const [docs, setDocs] = useState(fdocsSeed);
  const [kind, setKind] = useState<FDocKind | "all">("all");
  const [nudged, setNudged] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const { open } = useSheet();
  const list = useMemo(() => docs.filter((d) => kind === "all" || d.kind === kind), [docs, kind]);
  const waiting = waitingOnClient(docs).length;
  const drafts = docs.filter((d) => d.stage === "draft").length;
  const docActivity = freelancerActivity.filter((a) => a.sheet === "documents" || a.icon === "paid");

  return (
    <>
      <SectionHead eyebrow="Proposals · contracts · invoices" title="Documents" sub={`${waiting} waiting on clients · ${drafts} draft${drafts === 1 ? "" : "s"}`}
        right={<motion.button whileTap={{ scale: 0.95 }} onClick={() => open("tools")} className="flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[13px] font-medium text-ink-foreground"><Wand2 className="h-4 w-4" />Create new</motion.button>} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Widget i={1} innerClassName="p-2 sm:p-3">
            <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
              {(Object.keys(kindLabel) as FDocKind[]).map((k, i) => <Stack key={k} i={i} kind={k} count={docs.filter((d) => d.kind === k).length} active={kind === k} onClick={() => { haptic(); setKind((c) => (c === k ? "all" : k)); }} />)}
            </div>
          </Widget>
          <Widget i={2} className="p-2" innerClassName="px-4 pb-1">
            <div className="flex items-center justify-between border-b border-border/70 py-3">
              <p className="text-[13px] text-muted-foreground">{kind === "all" ? "All documents" : kindLabel[kind]} · {list.length}</p>
              {kind !== "all" && <button onClick={() => setKind("all")} className="text-[12.5px] font-medium text-primary">Show all</button>}
            </div>
            <motion.ul layout>
              <AnimatePresence initial={false} mode="popLayout">
                {list.map((d, i) => (
                  <DocRow key={d.id} d={d} i={i} nudged={nudged.includes(d.id)}
                    onSend={() => { haptic(14); setDocs((l) => l.map((x) => (x.id === d.id ? { ...x, stage: "sent", date: "Today" } : x))); setToast(`Sent to ${d.client}`); }}
                    onNudge={() => { haptic(); setNudged((n) => [...n, d.id]); setToast(`Friendly reminder sent to ${d.client}`); }}
                    onCopy={() => { navigator.clipboard?.writeText(`https://arjun.studio/d/${d.id}`).catch(() => {}); haptic(); setToast("Share link copied"); }} />
                ))}
              </AnimatePresence>
            </motion.ul>
          </Widget>
        </div>
        <Widget i={3} className="h-fit p-2" innerClassName="px-3 pb-1">
          <p className="border-b border-border/70 px-1 py-3 text-[13px] text-muted-foreground">Latest</p>
          <ul>{docActivity.map((a) => (
            <li key={a.id} className="flex items-center gap-3 border-b border-border/60 px-1 py-3 last:border-0">
              <div className="min-w-0 flex-1"><p className="truncate text-[14px]"><span className="font-medium">{a.subject}</span> <span className="text-muted-foreground">{a.verb}</span></p><p className="text-[12px] text-muted-foreground">{a.time}</p></div>
              <Thumb kind={a.thumb} />
            </li>))}
          </ul>
        </Widget>
      </div>
      <Toast msg={toast} onDone={() => setToast(null)} />
    </>
  );
}
