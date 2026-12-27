import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Copy, FileText, Flame, FolderPlus, Globe, Hand, Instagram, Linkedin, MessageCircle, Plus, Snowflake, Sun, UserPlus, Users, X, Briefcase } from "lucide-react";
import { Layer, SectionHead, Segmented } from "./Widgets";
import { Chips, GhostBtn, InkBtn, Label, Modal, areaCls, fieldCls, intent } from "./Forms";
import { Lee } from "@/components/brand/Brand";
import { docLabel, leeFollowUp, needsProject, packFor, totals, type PDoc } from "@/data/pipeline";
import { docOpener, leadOpener, pipelineStore, publishDocuments, pipe, toast, useNow, usePipeline } from "@/lib/pipeline-store";
import { projectsStore, useSession } from "@/lib/session";
import { DocSteps } from "./DocPaper";
import { setProjectPrefill } from "./projectPrefill";
import { prefillProject } from "@/lib/project-start";
import { haptic, useSheet } from "./Sheet";
import { nextStage, pipelineValue, prevStage, qualities, sources, stages, type Lead, type LeadQuality, type LeadSource } from "@/data/leads";
import { DeleteButton } from "./DeleteButton";
import { removeWithUndo } from "./UndoToast";
import { SearchBox } from "./SearchBox";
import { RollLabel } from "./RollLabel";
import { COPY_FAILED, copyText } from "@/lib/copy";

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
const short = (n: number) => (n >= 100000 ? `₹${(n / 100000).toFixed(1)}L` : `₹${Math.round(n / 1000)}k`);
const initials = (s: string) => s.split(" ").map((w) => w[0]).slice(0, 2).join("");
const ease = [0.22, 1, 0.36, 1] as const;
const srcIcon: Record<LeadSource, typeof Globe> = { LinkedIn: Linkedin, Referral: Users, Instagram: Instagram, Website: Globe, Upwork: Briefcase };
const qIcon: Record<LeadQuality, typeof Flame> = { hot: Flame, warm: Sun, cold: Snowflake };
const qTag: Record<LeadQuality, string> = { hot: "tag tag-peach", warm: "tag tag-lime", cold: "tag tag-sky" };

function Avatar({ name, size = 34 }: { name: string; size?: number }) {
  return <span style={{ width: size, height: size, fontSize: size * 0.36 }} className="metal grid shrink-0 place-items-center rounded-full font-semibold text-foreground/80">{initials(name)}</span>;
}


/* ---------- Bento: pipeline, sources, quality stack ---------- */
function PipelineCard({ leads }: { leads: Lead[] }) {
  const open = pipelineValue(leads);
  const won = leads.filter((l) => l.stage === "won").length;
  const rate = leads.length ? Math.round((won / leads.length) * 100) : 0;
  const bars = stages.map((s) => leads.filter((l) => l.stage === s.id).length);
  const max = Math.max(1, ...bars);
  return (
    <div className="glass relative overflow-hidden rounded-[32px] p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div><p className="text-[12px] text-muted-foreground">Open pipeline</p>
          <p className="display-num mt-1 text-[34px] leading-none sm:text-[40px]">{inr(open)}</p>
          <p className="mt-2 text-[12px] text-muted-foreground"><span className="capsule-done rounded-full px-2 py-0.5 text-[11px] font-medium">{rate}% won</span> · {leads.length} leads total</p>
        </div>
        <span className="gloss-btn grid h-10 w-10 shrink-0 place-items-center rounded-full"><ArrowUpRight className="h-4 w-4" /></span>
      </div>
      <div className="mt-6 grid grid-cols-4 items-end gap-2.5">
        {stages.map((s, i) => (
          <div key={s.id} className="flex min-w-0 flex-col items-center gap-2">
            <div className="flex h-24 w-full items-end">
              <motion.div initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} style={{ height: `${(bars[i]! / max) * 100}%`, originY: 1 }} transition={{ delay: 0.1 + i * 0.07, duration: 0.7, ease }}
                className={`w-full min-h-3 rounded-[14px] shadow-[inset_0_1px_0_rgb(255_255_255/0.7),inset_0_-2px_6px_rgb(0_0_0/0.06)] ${i === 3 ? "bg-progress" : "bg-foreground/[0.07]"}`} />
            </div>
            <span className="flex w-full min-w-0 flex-col items-center text-center leading-tight"><span className="w-full truncate text-[11px] text-muted-foreground">{s.label}</span><b className="text-[13px] font-semibold tabular-nums text-foreground">{bars[i]}</b></span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SourcesCard({ leads, active, onPick }: { leads: Lead[]; active: LeadSource | null; onPick: (s: LeadSource | null) => void }) {
  const total = Math.max(1, leads.length);
  return (
    <div className="glass rounded-[32px] p-5">
      <div className="flex items-center justify-between"><p className="text-[14px] font-semibold">Lead sources</p>{active && <button onClick={() => onPick(null)} className="capsule rounded-full px-2.5 py-1 text-[11px]">Clear</button>}</div>
      <p className="text-[11.5px] text-muted-foreground">Tap a source to filter</p>
      <div className="mt-4 flex flex-col gap-2">
        {sources.map((s, i) => {
          const n = leads.filter((l) => l.source === s).length; const pct = Math.round((n / total) * 100); const Icon = srcIcon[s]; const on = active === s;
          return (
            <motion.button key={s} whileTap={{ scale: 0.97 }} onClick={() => onPick(on ? null : s)}
              className={`relative flex h-10 items-center gap-2.5 overflow-hidden rounded-full pl-1 pr-3 text-left transition-shadow ${on ? "ring-2 ring-primary/40" : ""} capsule`}>
              <motion.span className="absolute inset-y-0 left-0 rounded-full bg-primary/12" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} style={{ width: `${pct}%`, originX: 0 }} transition={{ delay: 0.15 + i * 0.05, duration: 0.7, ease }} />
              <span className="gloss-btn relative grid h-8 w-8 place-items-center rounded-full"><Icon className="h-3.5 w-3.5" /></span>
              <span className="relative flex-1 text-[12.5px] font-medium">{s}</span>
              <span className="relative text-[12px] text-muted-foreground">{n} · <b className="text-foreground">{pct}%</b></span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

function QualityStack({ leads, active, onPick }: { leads: Lead[]; active: LeadQuality | "all"; onPick: (q: LeadQuality | "all") => void }) {
  const look: Record<LeadQuality, string> = { hot: "bg-ink text-ink-foreground", warm: "stat-card stat-lime", cold: "glass-thin pill-glass" };
  return (
    <div className="glass rounded-[32px] p-5">
      <div className="flex items-center justify-between"><p className="text-[14px] font-semibold">Lead quality</p><span className="text-[11.5px] text-muted-foreground">Tap to sort</span></div>
      <div className="mt-4 flex flex-col">
        {qualities.map((q, i) => {
          const list = leads.filter((l) => l.quality === q.id); const Icon = qIcon[q.id]; const on = active === q.id;
          return (
            <motion.button key={q.id} onClick={() => onPick(on ? "all" : q.id)} initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1, scale: on ? 1.02 : 1 }} whileHover={{ y: -4 }}
              transition={{ delay: i * 0.06, type: "spring", stiffness: 300, damping: 24 }}
              style={{ marginTop: i ? -14 : 0, zIndex: on ? 10 : 3 - i }}
              className={`relative flex items-center gap-3 rounded-[24px] px-4 pb-5 pt-3.5 text-left shadow-soft ${look[q.id]}`}>
              <span className="grid h-9 w-9 place-items-center rounded-full bg-background/80 text-foreground"><Icon className="h-4 w-4" /></span>
              <span className="flex-1"><b className="block text-[14px] font-semibold">{q.label}</b><span className="text-[11.5px] opacity-70">{q.hint}</span></span>
              <span className="text-right"><b className="display-num block text-[18px] leading-none">{list.length}</b><span className="text-[11px] opacity-70">{short(list.reduce((s, l) => s + l.value, 0))}</span></span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Lead card with swipe ---------- */
function LeadCard({ lead, onMove, onOpen }: { lead: Lead; onMove: (id: string, dir: 1 | -1) => void; onOpen: () => void }) {
  const [hint, setHint] = useState<0 | 1 | -1>(0);
  const Icon = srcIcon[lead.source]; const QI = qIcon[lead.quality];
  const end = (_: unknown, info: PanInfo) => { setHint(0); if (info.offset.x > 80) onMove(lead.id, 1); else if (info.offset.x < -80) onMove(lead.id, -1); };
  return (
    <motion.div layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ type: "spring", stiffness: 380, damping: 32 }} className="relative shrink-0">
      <div className="absolute inset-0 flex items-center justify-between rounded-[24px] px-4 text-[11px] font-medium">
        <span className={`flex items-center gap-1 transition-opacity ${hint === -1 ? "opacity-100" : "opacity-0"}`}><ArrowLeft className="h-3.5 w-3.5" /> Back</span>
        <span className={`flex items-center gap-1 text-primary transition-opacity ${hint === 1 ? "opacity-100" : "opacity-0"}`}>Next stage <ArrowRight className="h-3.5 w-3.5" /></span>
      </div>
      <motion.article drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.5} dragSnapToOrigin
        onDrag={(_, i) => setHint(i.offset.x > 30 ? 1 : i.offset.x < -30 ? -1 : 0)} onDragEnd={end} whileDrag={{ scale: 1.03, rotate: hint * 1.5 }}
        className="glass relative cursor-grab touch-pan-y rounded-[24px] p-3.5 active:cursor-grabbing">
        <button onClick={onOpen} className="flex w-full items-center gap-2.5 text-left">
          <Avatar name={lead.name} />
          <span className="min-w-0 flex-1"><b className="block truncate text-[13px] font-semibold">{lead.name}</b><span className="block truncate text-[11.5px] text-muted-foreground">{lead.company} · {lead.need}</span></span>
        </button>
        <div className="mt-3 flex min-w-0 items-center gap-1.5">
          <span className={`${qTag[lead.quality]} flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium`}><QI className="h-3 w-3" />{lead.quality}</span>
          <span className="capsule flex min-w-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px]"><Icon className="h-3 w-3 shrink-0" /><span className="truncate">{lead.source}</span></span>
          <b className="ml-auto shrink-0 pl-1 text-[13px] font-semibold">{short(lead.value)}</b>
        </div>
        <div className="mt-2.5 flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-[11.5px] text-muted-foreground">↳ {lead.next}</p>
          {lead.stage !== "won" && <button onClick={() => onMove(lead.id, 1)} aria-label="Move to next stage" className="capsule-done grid h-7 w-7 shrink-0 place-items-center rounded-full"><ArrowRight className="h-3.5 w-3.5" /></button>}
        </div>
      </motion.article>
    </motion.div>
  );
}

/* ---------- Add / detail sheets ---------- */
function Sheet({ onClose, children, title }: { onClose: () => void; children: ReactNode; title: string }) {
  return (
    <Layer onClose={onClose}>
    <motion.div className="modal-scrim fixed inset-0 z-[85] flex justify-end p-2 sm:p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.aside role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ type: "spring", stiffness: 320, damping: 32 }}
        className="modal-card flex h-full w-full max-w-[440px] flex-col overflow-y-auto rounded-[32px] p-5 [scrollbar-width:none]">
        <div className="flex items-center justify-between"><p className="text-[16px] font-semibold">{title}</p><button onClick={onClose} aria-label="Close" className="gloss-btn grid h-9 w-9 place-items-center rounded-full"><X className="h-4 w-4" /></button></div>
        {children}
      </motion.aside>
    </motion.div>
    </Layer>
  );
}

const qualityItems = [{ id: "hot" as LeadQuality, label: "Hot" }, { id: "warm" as LeadQuality, label: "Warm" }, { id: "cold" as LeadQuality, label: "Cold" }];

function AddLead({ onAdd, onClose }: { onAdd: (l: Lead) => void; onClose: () => void }) {
  const [f, setF] = useState({ name: "", company: "", email: "", phone: "", need: "", value: "", source: "LinkedIn" as LeadSource, quality: "warm" as LeadQuality, next: "" });
  const ok = !!(f.name.trim() && f.value);
  const submit = () => { if (!ok) return; onAdd({ id: `l${Date.now()}`, name: f.name.trim(), company: f.company.trim() || "—", ...(f.email.trim() ? { email: f.email.trim() } : {}), ...(f.phone.trim() ? { phone: f.phone.trim() } : {}), need: f.need.trim() || "New enquiry", value: Number(f.value), source: f.source, quality: f.quality, stage: "new", next: f.next.trim() || "First reply", added: "Just now" }); };
  const field = (k: "name" | "company" | "email" | "phone" | "need" | "value" | "next", label: string, ph: string, hint?: string) => (
    <Label label={label} hint={hint}>
      <input autoFocus={k === "name"} value={f[k]} type={k === "email" ? "email" : k === "phone" ? "tel" : "text"} inputMode={k === "value" ? "numeric" : undefined} onChange={(e) => setF({ ...f, [k]: k === "value" ? e.target.value.replace(/\D/g, "") : e.target.value })} placeholder={ph} className={fieldCls} />
    </Label>
  );
  return (
    <Modal label="Add a lead" title="Add a lead" sub="Someone who might hire you" icon={<UserPlus />} onClose={onClose}
      footer={<><GhostBtn onClick={onClose}>Cancel</GhostBtn><span className="flex-1" /><InkBtn type="submit" form="add-lead" disabled={!ok}>Add to pipeline</InkBtn></>}>
      <form id="add-lead" className="space-y-6" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">{field("name", "Name", "Ravi Menon")}{field("company", "Company", "Menon Realty", "Optional")}</div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">{field("email", "Email", "ravi@menonrealty.in", "Optional")}{field("phone", "Phone or WhatsApp", "+91 98200 11223", "Optional")}</div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">{field("need", "What they need", "Website redesign")}{field("value", "Expected value", "50000", "₹")}</div>
        <Label group label="Where did they come from?"><Chips items={sources} value={f.source} onChange={(v) => setF({ ...f, source: v })} /></Label>
        <Label group label="How likely to buy?"><Chips items={qualityItems} value={f.quality} onChange={(v) => setF({ ...f, quality: v })} /></Label>
        {field("next", "Next step", "Discovery call Friday", "Optional")}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

function LeadDetail({ lead, onClose, onChange }: { lead: Lead; onClose: () => void; onChange: (l: Lead) => void }) {
  const idx = stages.findIndex((s) => s.id === lead.stage);
  return (
    <Sheet title="Lead" onClose={onClose}>
      <div className="stat-card stat-mint mt-5 rounded-[24px] p-4 text-center">
        <div className="flex justify-center"><Avatar name={lead.name} size={52} /></div>
        <p className="mt-2 text-[15px] font-semibold">{lead.name}</p><p className="text-[12px] text-muted-foreground">{lead.company} · added {lead.added}</p>
        <p className="display-num mt-3 text-[28px] leading-none">{inr(lead.value)}</p><p className="text-[11.5px] text-muted-foreground">{lead.need}</p>
      </div>
      <NextStep lead={lead} onChange={onChange} />
      <p className="mt-5 text-[12px] font-medium">Progress {lead.stage === "lost" && <span className="tag tag-peach ml-1 rounded-full px-2 py-0.5 text-[10.5px]">Archived</span>}</p>
      <div className="mt-2 grid grid-cols-4 gap-1.5">
        {stages.map((s, i) => (
          <button key={s.id} onClick={() => onChange({ ...lead, stage: s.id })} className="flex flex-col items-center gap-1.5">
            <span className={`h-2 w-full rounded-full transition-colors ${i <= idx ? "bg-progress" : "bg-muted"}`} />
            <span className={`text-[11px] ${i === idx ? "font-semibold" : "text-muted-foreground"}`}>{s.label}</span>
          </button>
        ))}
      </div>
      <div className="mt-6 space-y-6">
        <Label group label="Quality"><Chips items={qualityItems} value={lead.quality} onChange={(q) => onChange({ ...lead, quality: q })} /></Label>
        <Label group label="Source"><Chips items={sources} value={lead.source} onChange={(s) => onChange({ ...lead, source: s })} /></Label>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
          <Label label="Email"><input type="email" value={lead.email ?? ""} maxLength={320} onChange={(e) => onChange({ ...lead, email: e.target.value })} className={fieldCls} /></Label>
          <Label label="Phone"><input type="tel" value={lead.phone ?? ""} maxLength={40} onChange={(e) => onChange({ ...lead, phone: e.target.value })} className={fieldCls} /></Label>
        </div>
        <Label label="Notes"><textarea rows={4} value={lead.note ?? ""} onChange={(e) => onChange({ ...lead, note: e.target.value })} placeholder="Budget, timeline, what they liked…" className={areaCls} /></Label>
      </div>
      <div className="mt-auto flex gap-2 pt-5">
        <button onClick={() => onChange({ ...lead, stage: lead.stage === "lost" ? "new" : "lost" })} className="gloss-btn h-11 flex-1 rounded-full text-[12.5px] font-medium">{lead.stage === "lost" ? "Restore" : "Archive"}</button>
        <button onClick={() => onChange({ ...lead, stage: nextStage(lead.stage) })} disabled={lead.stage === "won" || lead.stage === "lost"} className="h-11 flex-1 rounded-full bg-ink text-[12.5px] font-medium text-ink-foreground disabled:opacity-40">Move ahead</button>
      </div>
      <div className="mt-4 flex justify-center">
        <DeleteButton onClick={()=>{
          const at = pipelineStore.get().leads.findIndex((l) => l.id === lead.id);
          void removeWithUndo({ title: `Delete ${lead.name}?`, body: "Existing documents will be kept.", confirm: "Delete lead", done: `${lead.name} deleted`,
            remove: () => { pipe.deleteLead(lead.id); onClose(); }, undo: () => pipe.restoreLead(lead, at) });
        }}>Delete lead</DeleteButton>
      </div>
    </Sheet>
  );
}


/* ---------- Lee's next step for a lead: the message, the document, the hand-off ---------- */
function NextStep({ lead, onChange }: { lead: Lead; onChange: (l: Lead) => void }) {
  const p = usePipeline();
  const now = useNow();
  const studio = useSession()?.workspace ?? "Studio";
  const { open } = useSheet();
  const proposal = p.docs.find((d) => d.leadId === lead.id && d.kind === "proposal" && d.stage !== "void");
  const pack = proposal ? packFor(p, proposal.id) : [];
  const projects = projectsStore.use();
  const [msg, setMsg] = useState(() => leeFollowUp(lead, studio));
  useEffect(() => setMsg(leeFollowUp(lead, studio)), [lead.stage, lead, studio]);
  const [copied, setCopied] = useState(false);
  const draft = () => { const d = pipe.draftProposal(lead.id); if (d) { haptic(14); docOpener.open(d.id); toast.show("Lee drafted the proposal from the enquiry"); } };
  const setUp = () => {
    if (proposal) { prefillProject(proposal.id); open("projects"); return; }
    setProjectPrefill({ name: lead.need, brief: lead.note ?? lead.need, client: { name: lead.name, company: lead.company === "—" ? lead.name : lead.company, email: lead.email ?? "", phone: lead.phone ?? "" }, items: [] });
    intent.set("new-project"); open("projects");
  };
  const DocLine = ({ d }: { d: PDoc }) => (
    <button type="button" onClick={() => docOpener.open(d.id)} className="flex w-full items-center gap-3 rounded-[16px] px-2 py-2 text-left hover:bg-foreground/[0.04]">
      <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1"><span className="block truncate text-[12.5px] font-medium">{d.number} · {docLabel(d)}</span><DocSteps d={d} now={now} /></span>
      <span className="shrink-0 text-[12px] tabular-nums text-muted-foreground">{inr(totals(d).total)}</span>
    </button>
  );
  if (lead.stage === "lost") return null;
  return (
    <section className="mt-5 rounded-[24px] bg-foreground/[0.04] p-3.5">
      <p className="flex items-center gap-2 text-[12.5px] font-semibold"><Lee mood={lead.stage === "won" ? "celebrate" : "thinking"} size={24} flat />Next step</p>
      {lead.stage !== "won" && (
        <>
          <textarea rows={3} value={msg} onChange={(e) => setMsg(e.target.value)} aria-label="Message to send" className="form-field mt-2.5 w-full resize-none px-3 py-2.5 text-[12.5px]" />
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => { void copyText(msg).then((ok) => { if (!ok) { toast.show(COPY_FAILED); return; } setCopied(true); setTimeout(() => setCopied(false), 1400); }); }} className="capsule flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium"><RollLabel at={copied ? 1 : 0} className="gap-1.5" labels={[<><Copy className="h-3.5 w-3.5" />Copy</>, <><Check className="h-3.5 w-3.5" />Copied</>]} /></button>
            <button type="button" onClick={() => { window.open(`https://wa.me/${(lead.phone ?? "").replace(/\D/g, "")}?text=${encodeURIComponent(msg)}`, "_blank", "noopener"); if (lead.stage === "new") onChange({ ...lead, stage: "contacted", next: "Wait for their reply" }); }} className="capsule flex h-9 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium"><MessageCircle className="h-3.5 w-3.5" />WhatsApp</button>
            {lead.stage === "new" && <button type="button" onClick={() => onChange({ ...lead, stage: "contacted", next: "Book a discovery call" })} className="ml-auto h-9 rounded-full bg-ink px-3.5 text-[12px] font-medium text-ink-foreground">Mark contacted</button>}
          </div>
        </>
      )}
      {(lead.stage === "contacted" || lead.stage === "proposal") && !proposal && (
        <button type="button" onClick={draft} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink text-[13px] font-medium text-ink-foreground"><FileText className="h-4 w-4" />Draft the proposal with Lee</button>
      )}
      {proposal && <div className="mt-2">{[proposal, ...pack].map((d) => <DocLine key={d.id} d={d} />)}</div>}
      {lead.stage === "won" && (
        <div className="mt-2 flex flex-col gap-2">
          {pack.some((d) => d.stage === "draft") && <button type="button" onClick={() => { publishDocuments(pack.filter((d) => d.stage === "draft").map((d) => d.id)); }} className="flex h-11 items-center justify-center gap-2 rounded-full bg-success text-[13px] font-medium text-primary-foreground">Send contract & advance invoice</button>}
          {(!proposal || needsProject(p, proposal, projects, now)) && <button type="button" onClick={setUp} className="flex h-11 items-center justify-center gap-2 rounded-full bg-ink text-[13px] font-medium text-ink-foreground"><FolderPlus className="h-4 w-4" />Set up client & project</button>}
        </div>
      )}
    </section>
  );
}

/* ---------- Page ---------- */
export function LeadsPage({ top }: { top: ReactNode }) {
  // Leads live in the shared paper trail, so a signed proposal wins its lead everywhere.
  const leads = usePipeline().leads;
  const want = intent.use();
  const asked = leadOpener.use();
  const [q, setQ] = useState<LeadQuality | "all">("all");
  const [src, setSrc] = useState<LeadSource | null>(null);
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [tip, setTip] = useState(true);
  useEffect(() => { if (want === "new-lead" && intent.take("new-lead")) setAdding(true); }, [want]);
  useEffect(() => { if (asked) { const id = leadOpener.take(); if (id) setOpenId(id); } }, [asked]);

  const shown = useMemo(() => leads.filter((l) => (q === "all" || l.quality === q) && (!src || l.source === src) && (`${l.name} ${l.company} ${l.need}`.toLowerCase().includes(search.toLowerCase()))), [leads, q, src, search]);
  const move = (id: string, dir: 1 | -1) => { const l = leads.find((x) => x.id === id); if (l) pipe.saveLead({ ...l, stage: dir === 1 ? nextStage(l.stage) : prevStage(l.stage) }); };
  const open = leads.find((l) => l.id === openId);
  const archived = leads.filter((l) => l.stage === "lost").length;

  return (
    <>
      {top}
      <SectionHead eyebrow="Sales" title="Leads" sub={`${leads.filter((l) => l.stage !== "lost" && l.stage !== "won").length} open · every enquiry, from first hello to won deal`} />

      <AnimatePresence>{tip && (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="capsule mb-5 flex items-center gap-3 rounded-full py-1.5 pl-1.5 pr-2">
          <span className="anim-nudge gloss-btn grid h-8 w-8 shrink-0 place-items-center rounded-full"><Hand className="h-4 w-4" /></span>
          <p className="min-w-0 flex-1 text-[12px] text-muted-foreground"><b className="text-foreground">Swipe a card right</b> to move it ahead, left to step back. Tap it for details.</p>
          <button onClick={() => setTip(false)} aria-label="Dismiss tip" className="grid h-7 w-7 shrink-0 place-items-center rounded-full hover:bg-muted"><X className="h-3.5 w-3.5" /></button>
        </motion.div>
      )}</AnimatePresence>

      <div data-tour="leads-summary" className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <PipelineCard leads={leads} />
        <SourcesCard leads={leads} active={src} onPick={setSrc} />
        <QualityStack leads={leads} active={q} onPick={setQ} />
      </div>

      <div data-tour="leads-tools" className="mt-8 flex flex-col gap-3 md:flex-row md:items-center">
        <Segmented id="q" value={q} onChange={setQ} fill className="w-full md:w-auto" items={[{ id: "all", label: `All · ${leads.length}` }, ...qualities.map((x) => { const I = qIcon[x.id]; return { id: x.id, label: <><I className="h-3.5 w-3.5" />{x.label}</> }; })]} />
        <SearchBox className="flex-1 md:max-w-xs" value={search} onChange={setSearch} placeholder="Search leads" suggestions={leads.flatMap((l) => [{ label: l.name, hint: l.company !== "—" ? l.company : l.need }, ...(l.company && l.company !== "—" ? [{ label: l.company, hint: l.need }] : [])])} />
        <motion.button whileTap={{ scale: 0.95 }} onClick={() => setAdding(true)} className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-ink px-5 text-[13px] font-medium text-ink-foreground md:ml-auto"><Plus className="h-4 w-4" /> Add lead</motion.button>
      </div>

      <div data-tour="leads-board" className="-mx-4 mt-5 snap-x snap-mandatory scroll-px-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:snap-none sm:px-0">
        <div className="grid grid-cols-[repeat(4,minmax(244px,1fr))] gap-3">
          {stages.map((s, i) => {
            const col = shown.filter((l) => l.stage === s.id);
            return (
              <section key={s.id} className="glass-thin pill-glass flex h-[min(520px,72dvh)] snap-start flex-col gap-2.5 rounded-[28px] p-2.5">
                <header className="flex shrink-0 items-center gap-2 px-2 pt-1">
                  <span className={`h-2 w-2 rounded-full ${i === 3 ? "bg-primary" : "bg-foreground/30"}`} />
                  <p className="text-[13px] font-semibold">{s.label}</p>
                  <span className="capsule rounded-full px-2 py-0.5 text-[10.5px]">{col.length}</span>
                  <span className="ml-auto text-[11.5px] text-muted-foreground">{short(col.reduce((a, l) => a + l.value, 0))}</span>
                </header>
                {/* Fixed-height column: cards scroll inside it so a long stage never stretches the page. */}
                <div className="lead-col -mx-2.5 -mb-2.5 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto overflow-x-hidden overscroll-contain px-2.5 pb-2.5">
                  <AnimatePresence mode="popLayout">
                    {col.map((l) => <LeadCard key={l.id} lead={l} onMove={move} onOpen={() => setOpenId(l.id)} />)}
                  </AnimatePresence>
                  {!col.length && <p className="rounded-[20px] border border-dashed border-foreground/10 px-3 py-6 text-center text-[11.5px] text-muted-foreground">Nothing here yet</p>}
                </div>
              </section>
            );
          })}
        </div>
      </div>
      {archived > 0 && <p className="mt-3 text-[11.5px] text-muted-foreground">{archived} archived lead{archived > 1 ? "s" : ""} hidden from the board.</p>}

      <AnimatePresence>
        {adding && <AddLead key="add" onClose={() => setAdding(false)} onAdd={(l) => { pipe.addLead(l); setAdding(false); setOpenId(l.id); }} />}
        {open && <LeadDetail key="detail" lead={open} onClose={() => setOpenId(null)} onChange={pipe.saveLead} />}
      </AnimatePresence>
    </>
  );
}
