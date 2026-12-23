import { StateArt } from "@/components/brand/StateArt";
import { useRevisionRequest } from "@/lib/portal-revision";
import { AnimatePresence, motion } from "framer-motion";
import { tabSwap } from "./reveal";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { BellRing, Check, Download, FileText, Loader2, MessageCircle, PenLine, Send, X } from "lucide-react";
import { toast as notify } from "sonner";
import { portalFileAnswer, portalFileLink, saveFile, usePortalFiles } from "@/lib/files-api";
import { portalProject } from "@/lib/portal-project";
import { FilePick } from "./FilePick";
import { fileSize, previewable, type PortalFile } from "@/lib/project-files";
import { dayMonth } from "@/lib/dates";
import { usePortalLive } from "./useMessages";
import { phaseLabel, phaseProgress, type Deliverable, type Task } from "@/data/clientProjects";
import { useWorkspaceData } from "@/data/workspace";
import { daysUntil } from "@/lib/dates";
import { haptic, useSheet } from "./Sheet";
import { Chips, GhostBtn, InkBtn, Label, areaCls } from "./Forms";
import { ProjectFlow } from "./ProjectFlow";
import { SlideToAct } from "./SlideToAct";
import { EventRow, SectionHead, Toast, Widget, ease, springy } from "./Widgets";
import { Celebrate, WaxSeal, type Celebration } from "./Gifts";

function Ring({ value, size = 56, stroke = 6, tone = "oklch(0.68 0.15 150)" }: { value: number; size?: number; stroke?: number; tone?: string }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: "var(--skeleton-2)" }} strokeWidth={stroke} />
      <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tone} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c}
        initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value / 100) }} transition={{ duration: 1, ease, delay: 0.2 }} />
    </svg>
  );
}

const phaseChip = { done: "capsule-done", current: "tag tag-peach", next: "capsule text-muted-foreground" } as const;

/* ---------- Journey: swipeable phase cards + task detail ---------- */
/** The client's project. Only used under ProjectView, which renders when there is one. */
function useClientProject() {
  const d = useWorkspaceData();
  return { ...d.clientProjects, project: d.clientProjects.project!, today: d.client.today };
}

function Journey() {
  const { phases, project } = useClientProject();
  const [selection, setSel] = useState<string>();
  const [mode, setMode] = useState<"flow" | "list">("flow");
  const { open } = useSheet();
  const phase = phases.find((p) => p.id === selection) ?? phases.find((p) => p.current ?? p.status === "current") ?? phases[0];
  if (!phase) return null;
  const sel = phase.id;
  return (
    <Widget i={1} innerClassName="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 px-1">
        <p className="shrink-0 text-[15px] font-semibold">Project timeline</p>
        {mode === "flow" ? <p className="min-w-0 text-right text-[12px] leading-tight text-muted-foreground">Tap a step · drag to move</p>
          : <button onClick={() => { haptic(); setMode("flow"); }} className="gloss-btn rounded-full px-3 py-1.5 text-[12px] font-medium">Flow view</button>}
      </div>
      {mode === "flow" ? (
        <div className="mt-4"><ProjectFlow phases={phases} askLabel={project.lead ? `Ask ${project.lead.split(" ")[0]}` : "Ask your studio"} selected={sel} onSelect={setSel} onAsk={() => open("messages")} onList={() => setMode("list")} /></div>
      ) : (
      <div className="-mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:-mx-5 sm:px-5 lg:grid lg:grid-cols-4 lg:overflow-visible">
        {phases.map((p, i) => {
          const on = p.id === sel; const v = phaseProgress(p);
          return (
            <motion.button key={p.id} onClick={() => { haptic(); setSel(p.id); }} whileTap={{ scale: 0.95 }}
              initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: on ? -4 : 0 }} transition={{ ...springy, delay: 0.05 * i }}
              className={`relative flex w-[42%] shrink-0 snap-start flex-col items-start gap-3 rounded-[24px] p-3.5 text-left transition-shadow min-[480px]:w-[30%] lg:w-auto ${on ? "bg-ink text-ink-foreground shadow-[0_16px_30px_-14px_oklch(0.2_0_0/0.22)]" : "bg-muted/60"}`}>
              <div className="relative"><Ring value={v} size={48} stroke={5} tone={p.status === "next" ? "oklch(0.75 0.005 260)" : "oklch(0.72 0.17 150)"} />
                <span className="absolute inset-0 grid place-items-center text-[11px] font-semibold">{p.status === "done" ? <Check className="h-4 w-4" strokeWidth={3} /> : `${v}%`}</span></div>
              <div className="min-w-0"><p className="text-[14px] font-semibold">{p.name}</p><p className={`text-[11.5px] ${on ? "opacity-70" : "text-muted-foreground"}`}>{p.when}</p></div>
              {(p.current ?? p.status === "current") && <span className="anim-pulse absolute right-3 top-3 h-2 w-2 rounded-full bg-[oklch(0.75_0.18_150)]" />}
            </motion.button>
          );
        })}
      </div>
      )}
      <AnimatePresence mode="wait">
        <motion.div key={phase.id} {...tabSwap} className="mt-3 rounded-[22px] bg-muted/50 p-4">
          <div className="flex items-start justify-between gap-3"><div><p className="font-semibold">{phase.name}</p><p className="text-[12.5px] text-muted-foreground">{phase.summary}</p></div>
            <span className={`${phaseChip[phase.status]} shrink-0 px-2.5 py-1 text-[11px] font-semibold capitalize`}>{phaseLabel(phase)}{phase.stageLabel && ` · ${phaseProgress(phase)}%`}</span></div>
          <TaskList tasks={phase.tasks} />
        </motion.div>
      </AnimatePresence>
    </Widget>
  );
}

function TaskList({ tasks }: { tasks: Task[] }) {
  if (!tasks.length) return <p className="mt-3 text-[13px] text-muted-foreground">No tasks shared for this stage yet.</p>;
  return (
    <ul className="mt-3 flex flex-col gap-2">
      {tasks.map((t, i) => (
        <motion.li key={t.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i }} className="flex items-center gap-3 rounded-[16px] bg-background px-3 py-2.5 shadow-soft">
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...springy, delay: 0.1 + 0.05 * i }}
            className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${t.done ? "bg-success text-primary-foreground" : "gloss-btn"}`}>{t.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</motion.span>
          <span className={`min-w-0 flex-1 text-[13px] leading-snug sm:truncate ${t.done ? "text-muted-foreground" : "font-medium"}`}>{t.name}</span>
          {!t.done && t.progress !== undefined && (
            <span className="flex w-16 shrink-0 items-center gap-2 sm:w-24"><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><motion.span className="bg-progress block h-full rounded-full" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} style={{ width: `${t.progress}%`, originX: 0 }} transition={{ duration: 0.8, ease }} /></span><span className="text-[11px] text-muted-foreground">{t.progress}%</span></span>
          )}
        </motion.li>
      ))}
    </ul>
  );
}

/* ---------- Countdown ---------- */
function Countdown({ onRemind, reminded }: { onRemind: () => void; reminded: boolean }) {
  const { open } = useSheet();
  const { project, today } = useClientProject();
  const left = project.due ? daysUntil(project.due, today) : null;
  const days = Math.max(0, left ?? 0);
  return (
    <Widget i={2} innerClassName="p-5">
      <div className="flex items-start justify-between gap-3">
        {project.progress >= 100
          ? <div><p className="text-[13px] text-muted-foreground">Launch</p><p className="type-title-2 mt-1">Delivered</p>{project.due && <p className="mt-1 text-[13px] text-muted-foreground">Planned for {project.due}</p>}</div>
          : left === null
          ? <div><p className="text-[13px] text-muted-foreground">Launch</p><p className="type-title-2 mt-1">No date set yet</p><p className="mt-1 text-[13px] text-muted-foreground">{project.lead.split(" ")[0] || "Your studio"} will share it here.</p></div>
          : <div><p className="text-[13px] text-muted-foreground">{left < 0 ? "Launch was due" : "Launch in"}</p>
          <p className="display-num text-[64px] leading-[0.9]">{left < 0 ? -left : days}<span className="ml-1 text-[18px] font-semibold tracking-normal text-muted-foreground">day{(left < 0 ? -left : days) === 1 ? "" : "s"}{left < 0 ? " ago" : ""}</span></p>
          <p className="mt-1 text-[13px] text-muted-foreground">{project.due}</p></div>}
        <div className="relative"><Ring value={project.progress} size={92} stroke={10} /><span className="absolute inset-0 grid place-items-center text-[17px] font-bold">{project.progress}%</span></div>
      </div>
      <div className="mt-4 flex flex-col gap-2">
        {project.nextCall && <EventRow color="oklch(0.78 0.15 70)" title="Next call" sub={project.nextCall}
          right={<motion.button whileTap={{ scale: 0.85 }} onClick={onRemind} aria-label="Remind me" className={`grid h-9 w-9 place-items-center rounded-full ${reminded ? "bg-success text-primary-foreground" : "gloss-btn"}`}>
            <motion.span animate={reminded ? { rotate: [0, 18, -14, 8, 0] } : {}} transition={{ duration: 0.6 }}><BellRing className="h-4 w-4" /></motion.span></motion.button>} />}
        {project.due && project.progress < 100 && <EventRow color="oklch(0.62 0.13 150)" title="Goes live" sub={project.due} />}
      </div>
      <button onClick={() => open("messages")} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink text-[13px] font-medium text-ink-foreground"><MessageCircle className="h-4 w-4" />Message {project.lead.split(" ")[0] || "your studio"}</button>
    </Widget>
  );
}

/* ---------- Deliverables gallery + lightbox ---------- */
function Screen({ d, big }: { d: Deliverable; big?: boolean }) {
  if (d.file) return <FileScreen d={d} file={d.file} big={big} />;
  return (
    <div className={`relative overflow-hidden ${big ? "rounded-[24px]" : "rounded-[16px]"} bg-white shadow-[0_0_0_1px_var(--hairline)]`}>
      <div className="flex items-center gap-1 px-3 py-2"><span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.7_0.18_25)]" /><span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.8_0.15_85)]" /><span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.72_0.17_150)]" /></div>
      <div className={`${big ? "h-56 sm:h-72" : "h-24"} mx-2 rounded-[12px]`} style={{ background: `linear-gradient(150deg, ${d.tone[0]}, ${d.tone[1]})` }}>
        <div className="flex h-full flex-col justify-end gap-1.5 p-3">
          <span className="h-2 w-1/2 rounded-full bg-white/80" /><span className="h-1.5 w-1/3 rounded-full bg-white/60" />
          <span className="mt-1 h-4 w-14 rounded-full bg-white/90" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1.5 p-2">{[0, 1, 2].map((k) => <span key={k} className={`${big ? "h-14" : "h-6"} rounded-[8px] bg-muted`} />)}</div>
    </div>
  );
}

/** A shared file: the image itself when the browser can show it, else its type. */
function FileScreen({ d, file, big }: { d: Deliverable; file: NonNullable<Deliverable["file"]>; big?: boolean | undefined }) {
  const [src, setSrc] = useState<string | null>(null);
  const image = previewable(file.mime);
  useEffect(() => {
    if (!image) return;
    let on = true;
    void portalFileLink(d.id, true).then((r) => { if (on && r.ok) setSrc(r.data); });
    return () => { on = false; };
  }, [d.id, image]);
  const ext = d.name.includes(".") ? d.name.split(".").pop()!.slice(0, 5).toUpperCase() : "FILE";
  return (
    <div className={`relative grid ${big ? "h-72 rounded-[24px] sm:h-96" : "h-[156px] rounded-[16px]"} place-items-center overflow-hidden bg-white shadow-[0_0_0_1px_var(--hairline)] dark:bg-foreground/[0.04]`}>
      {image && src ? <img src={src} crossOrigin="anonymous" alt={d.name} className={`h-full w-full ${big ? "object-contain" : "object-cover"}`} />
        : image ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        : <span className="flex flex-col items-center gap-2 text-muted-foreground"><FileText className={big ? "h-10 w-10" : "h-7 w-7"} /><span className="type-footnote font-semibold tracking-wide">{ext} · {fileSize(file.size)}</span></span>}
    </div>
  );
}

async function download(d: Deliverable) {
  const r = await portalFileLink(d.id);
  if (!r.ok) return void notify.error(r.message);
  saveFile(r.data, d.name);
}

function Lightbox({ d, onClose, onApprove, onChanges, onSendChanges }: { d: Deliverable; onClose: () => void; onApprove: () => Promise<void>; onChanges: () => void; onSendChanges?: (note: string) => Promise<boolean> }) {
  const [approving, setApproving] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  useEffect(() => {
    // Closes this view, not the page under it.
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [onClose]);
  const send = async () => {
    if (!onSendChanges || !note?.trim()) return;
    setSending(true);
    if (await onSendChanges(note.trim())) setNote(null);
    setSending(false);
  };
  return createPortal(
    <motion.div role="dialog" aria-modal="true" aria-label={d.name} className="fixed inset-0 z-[85] flex items-end justify-center p-3 sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="modal-scrim absolute inset-0" onClick={onClose} />
      <motion.div layoutId={`deliv-${d.id}`} transition={springy} className="relative w-full max-w-[640px] rounded-[34px] bg-background p-3">
        <div className="relative">
          <Screen d={d} big />
          {d.status === "approved" && <span className="absolute bottom-5 right-5"><WaxSeal size={76} tone="green" delay={0.05} /></span>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 p-3">
          <div className="min-w-0"><p className="truncate text-[16px] font-semibold">{d.name}</p><p className="text-[12.5px] text-muted-foreground">{d.phase} · delivered {d.date}</p></div>
          <div className="flex w-full flex-wrap items-center gap-2">
            {d.file && <button onClick={() => void download(d)} aria-label={`Download ${d.name}`} className="gloss-btn flex h-12 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium"><Download className="h-4 w-4" />Download</button>}
            {d.status === "review" && <button disabled={approving} onClick={d.file ? () => setNote((n) => (n === null ? "" : null)) : onChanges} aria-expanded={d.file ? note !== null : undefined} className="gloss-btn flex h-12 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium"><PenLine className="h-4 w-4" />Changes</button>}
            {note === null && (d.status === "review" || d.status === "approved") && (
              <div className="flex-[1_1_210px]">
                <SlideToAct label="Slide to approve" doneLabel="Approved" busyLabel="Approving…"
                  state={d.status === "approved" ? "done" : approving ? "busy" : "idle"}
                  onComplete={async () => {
                    setApproving(true);
                    try { await onApprove(); }
                    catch { notify.error("Couldn't approve the delivery. Please try again."); }
                    finally { setApproving(false); }
                  }} />
              </div>
            )}
          </div>
        </div>
        {d.status === "changes" && d.file?.note && <p className="type-footnote mx-3 mb-3 rounded-[16px] bg-foreground/[0.04] px-3 py-2"><span className="font-medium">You asked for changes:</span> “{d.file.note}”</p>}
        {note !== null && d.status === "review" && (
          <div className="mx-3 mb-3 space-y-2">
            <textarea autoFocus value={note} maxLength={3000} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="What should change?" aria-label="What should change" className={areaCls} />
            <div className="flex justify-end"><InkBtn disabled={sending || !note.trim()} onClick={() => void send()}><Send className="h-4 w-4" />{sending ? "Sending…" : "Send"}</InkBtn></div>
          </div>
        )}
        <button onClick={onClose} aria-label="Close" className="gloss-btn absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-full"><X className="h-4 w-4" /></button>
      </motion.div>
    </motion.div>,
    document.body,
  );
}

function Deliverables({ items, onOpen }: { items: Deliverable[]; onOpen: (d: Deliverable) => void }) {
  const waiting = items.filter((d) => d.status === "review").length;
  if (!items.length) return (
    <Widget i={3} innerClassName="p-4 sm:p-5">
      <p className="type-headline">Deliveries</p>
      <p className="type-footnote mt-0.5 text-muted-foreground">Nothing to review yet. Screens and files your studio delivers show up here for you to approve.</p>
    </Widget>);
  return (
    <Widget i={3} innerClassName="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3"><div><p className="type-headline">Deliveries</p><p className="type-footnote mt-0.5 text-muted-foreground">Tap a screen to review it full size</p></div>
        {(waiting > 0 || items.every((d) => d.status === "approved")) && <span className={`${waiting ? "tag tag-peach" : "capsule-done"} type-footnote shrink-0 rounded-full px-3 py-1.5 font-medium`}>{waiting ? `${waiting} to review` : "All approved"}</span>}</div>
      {/* py-3/-my-1 leaves room for the hover lift and shadows inside the scroller (it clips both axes). */}
      <div className="-mx-4 mt-3 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-3 pt-2 [scrollbar-width:none] sm:-mx-5 sm:scroll-px-5 sm:px-5">
        {items.map((d, i) => (
          <motion.button key={d.id} layoutId={`deliv-${d.id}`} onClick={() => { haptic(); onOpen(d); }} whileHover={{ y: -4 }} whileTap={{ scale: 0.96 }}
            initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ ...springy, delay: 0.05 * i }}
            className="w-[clamp(200px,14vw,260px)] shrink-0 snap-start rounded-[24px] bg-muted/60 p-2 text-left transition-shadow hover:shadow-soft">
            <Screen d={d} />
            <div className="flex items-center justify-between gap-2 px-2 pb-1.5 pt-3">
              <div className="min-w-0"><p className="type-callout truncate font-medium">{d.name}</p><p className="type-footnote text-muted-foreground">{d.date}</p></div>
              {d.status === "approved" ? <span className="bg-success grid h-6 w-6 shrink-0 place-items-center rounded-full text-primary-foreground"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>
                : d.status === "review" ? <span className="anim-pulse h-2.5 w-2.5 shrink-0 rounded-full bg-[oklch(0.78_0.15_65)]" />
                : d.status === "changes" ? <span className="tag tag-lilac type-caption shrink-0 rounded-full px-2 py-0.5 font-medium">Changes</span>
                : <Download className="h-4 w-4 shrink-0 text-muted-foreground" aria-label="Download" />}
            </div>
          </motion.button>
        ))}
      </div>
    </Widget>
  );
}

/* ---------- Revisions: rounds in the contract ---------- */
function Revisions({ asking, setAsking, onSent }: { asking: boolean; setAsking: (v: boolean) => void; onSent: () => void }) {
  const { project } = useClientProject();
  const studio = project.lead.split(" ")[0] || "Your studio";
  const [kind, setKind] = useState("Design");
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const used = project.revisionsUsed;
  const left = Math.max(0, project.revisionsIncluded - used);
  const rev = useRevisionRequest();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // No rounds set in the contract: changes can still be asked for, without a count.
  const counted = project.revisionsIncluded > 0;
  const extra = counted && left === 0;
  const send = async () => {
    if (text.trim().length < 3 || !rev.send || busy) return;
    setBusy(true); setError("");
    const ok = await rev.send(`${extra ? "Extra round · " : ""}${kind}: ${text.trim()}`, files);
    setBusy(false);
    if (!ok) { setError("Couldn't send that. Check your connection and try again."); return; }
    setText(""); setFiles([]); setAsking(false);
    onSent();
  };
  if (!counted && !rev.send) return null;
  return (
    <Widget i={4} innerClassName="p-5">
      <div className="flex items-center justify-between"><p className="text-[15px] font-semibold">{counted ? "Revisions" : "Changes"}</p>{counted && <p className="text-[12px] text-muted-foreground">{left} of {project.revisionsIncluded} left</p>}</div>
      {!counted && <p className="type-footnote mt-1 text-muted-foreground">Ask for a change and your studio gets it in Messages.</p>}
      {counted && <div className="mt-4 flex flex-wrap items-center gap-3">
        {Array.from({ length: Math.min(6, project.revisionsIncluded) }).map((_, i) => (
          <span key={i} className={`grid h-14 w-14 place-items-center rounded-[18px] text-[15px] font-bold ${i < used ? "scale-[0.86] bg-muted text-muted-foreground line-through opacity-60" : "money-tile"}`}>#{i + 1}</span>
        ))}
        <p className="min-w-[160px] flex-1 text-[12.5px] leading-snug text-muted-foreground">{extra ? `Your included rounds are used. You can still ask: ${studio} sends a payment request before starting an extra round.` : `A round is used when ${studio} finishes a change you asked for.`}</p>
      </div>}
      <AnimatePresence initial={false} mode="wait">
        {asking && rev.send ? (
          <motion.div key="form" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="mt-4 space-y-4 px-px pb-px">
              <Label group label="What kind of change?"><Chips items={["Design", "Text", "Feature", "Bug"]} value={kind} onChange={setKind} /></Label>
              <Label label="Describe it"><textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder={`What ${kind.toLowerCase()} change do you need?`} className={areaCls} /></Label>
              <FilePick files={files} onChange={setFiles} disabled={busy} label="Attach a screenshot or file" />
              <div className="flex flex-wrap items-center gap-2">
                <GhostBtn onClick={() => setAsking(false)}>Cancel</GhostBtn>
                <div className="flex-[1_1_200px]">
                  <SlideToAct label="Slide to send" doneLabel="Sent" busyLabel="Sending…"
                    disabled={text.trim().length < 3} state={busy ? "busy" : "idle"} onComplete={send} />
                </div>
              </div>
              {error && <p role="alert" className="type-footnote text-destructive">{error}</p>}
            </div>
          </motion.div>
        ) : !rev.send ? (
          <p key="off" className="type-footnote mt-4 text-muted-foreground">Change requests are off in this portal. To ask for a change, message your studio.</p>
        ) : (
          <motion.button key="btn" initial={{ opacity: 0 }} animate={{ opacity: 1 }} whileTap={{ scale: 0.97 }} onClick={() => setAsking(true)}
            className="gloss-btn mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full text-[13px] font-medium"><PenLine className="h-4 w-4" />{extra ? "Ask for an extra round" : "Request a change"}</motion.button>
        )}
      </AnimatePresence>
    </Widget>
  );
}

const fileTones: [string, string][] = [["oklch(0.86 0.08 150)", "oklch(0.78 0.1 190)"], ["oklch(0.88 0.08 70)", "oklch(0.8 0.11 40)"], ["oklch(0.86 0.07 280)", "oklch(0.78 0.1 320)"]];
/** A file the studio shared, as a delivery card. */
function toDeliverable(f: PortalFile): Deliverable {
  return {
    id: f.id, name: f.name, phase: f.project, date: dayMonth(f.createdAt.slice(0, 10)), status: f.status,
    tone: fileTones[f.name.length % fileTones.length]!, file: { mime: f.mime, size: f.size, note: f.note },
  };
}

export function ProjectsPage() {
  const { project } = useWorkspaceData().clientProjects;
  if (!project) return <><SectionHead eyebrow="Projects" title="No project yet" sub="Your studio hasn't shared a project with you yet. It will show up here once they do." /><StateArt scene="projects" large /></>;
  return <ProjectView />;
}

function ProjectView() {
  const { project, phases, deliverables, requirements } = useClientProject();
  const { all, openId } = useWorkspaceData().clientProjects;
  const lead = project.lead.split(" ")[0] || "your studio";
  const live = usePortalLive();
  // Files the studio shared; the demo's oldest project also has hand-made sample deliveries.
  const [files, setFiles] = usePortalFiles(!!live);
  const [samples, setSamples] = useState(deliverables);
  const items = useMemo(() => [...(files ?? []).filter((f) => !openId || f.projectId === openId).map(toDeliverable), ...samples], [files, samples, openId]);
  const [open, setOpen] = useState<Deliverable | null>(null);
  const [asking, setAsking] = useState(false);
  const [reminded, setReminded] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [cele, setCele] = useState<Celebration | null>(null);
  const approve = async (id: string) => {
    const d = items.find((x) => x.id === id);
    if (d?.status !== "review") return;
    if (d.file) {
      const r = await portalFileAnswer(id, "approve");
      if (!r.ok) return void notify.error(r.message);
      setFiles(r.data);
    } else setSamples((l) => l.map((x) => (x.id === id ? { ...x, status: "approved" } : x)));
    setCele({ kind: "approve", title: `Sealed · ${d?.name ?? "delivery"} approved`, body: `${lead} has your go-ahead. Thank you for the quick sign-off.` });
    setTimeout(() => setOpen(null), 1300);
  };
  return (
    <>
      <SectionHead eyebrow={`Built by ${project.freelancer}`} title={project.name} sub={[`${project.progress}% done`, project.start && `started ${project.start}`, project.due && `launch ${project.due}`].filter(Boolean).join(" · ")} />
      {all && (
        <div className="-my-1 mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Your projects">
          {all.map((x) => (
            <button key={x.id} type="button" aria-pressed={x.id === openId} onClick={() => { haptic(); portalProject.set(x.id); }}
              className={`type-subhead flex h-10 items-center gap-1.5 rounded-full px-4 font-medium ${x.id === openId ? "bg-ink text-ink-foreground" : "capsule"}`}>{x.done && <Check className="h-3.5 w-3.5" />}{x.name}</button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {phases.length > 0 && <div className="flex min-w-0 flex-col gap-5">
          <Journey />
          {!!requirements?.length && <Widget i={1} innerClassName="p-5">
            <h3 className="font-semibold">Project requirements</h3>
            <TaskList tasks={requirements} />
          </Widget>}
        </div>}
        <div className="flex min-w-0 flex-col gap-5">
          <Countdown reminded={reminded} onRemind={() => { haptic(); setReminded((r) => !r); if (!reminded) setToast("We'll remind you an hour before"); }} />
          <Revisions asking={asking} setAsking={setAsking} onSent={() => setToast(`Sent to ${lead}. You'll find it, and the reply, in Messages.`)} />
          <Deliverables items={items} onOpen={setOpen} />
        </div>
      </div>
      <AnimatePresence>{open && <Lightbox d={items.find((x) => x.id === open.id) ?? open} onClose={() => setOpen(null)} onApprove={() => approve(open.id)} onChanges={() => { setOpen(null); setAsking(true); }}
        {...(open.file ? { onSendChanges: async (note: string) => {
          const r = await portalFileAnswer(open.id, "changes", note);
          if (!r.ok) { notify.error(r.message); return false; }
          setFiles(r.data);
          setToast(`Sent to ${lead}. You'll see the new version here.`);
          return true;
        } } : {})} />}</AnimatePresence>
      <Toast msg={toast} onDone={() => setToast(null)} />
      <Celebrate c={cele} onDone={() => setCele(null)} />
    </>
  );
}
