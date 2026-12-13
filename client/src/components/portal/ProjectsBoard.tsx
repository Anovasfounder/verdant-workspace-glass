import { AnimatePresence, motion } from "framer-motion";
import { Archive, ArchiveRestore, ArrowLeft, ArrowRight, Briefcase, CalendarDays, Check, CheckCircle2, ChevronRight, Crown, FileText, FolderKanban, Link2, Lock, Paperclip, PencilLine, Plus, Search, Sparkles, Trash2, UploadCloud, UserPlus, Users, X } from "lucide-react";
import { GlossIcon } from "@/components/brand/GlossIcon";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { milestoneAmounts, projectTypes, quoteTotals, statusLabel, type LineItem, type PayMilestone, type Priority, type ProjectFile, type ProjectFull, type ProjectPatch, type ProjectStatus } from "@/data/projects";
import { draftProblems, draftToStages, newProjectStages, savedStageDetails, stageDetailsFor, stageDraft, stageListOk, stagePlace, stageProgress, stagesForType, type StageDraft } from "@/data/project-stages";
import type { ClientProfile } from "@/data/clients";
import { roles } from "@/data/team";
import { canAssignProjectTeam, canCreateProject, canDeleteProject, canEditProject, canSee } from "@/lib/access";
import { createProject, deleteProject, newId, setProjectTeam, toggleRequirement, updateProject } from "@/lib/data-actions";
import { dayMonth, todayIso } from "@/lib/dates";
import { membersStore, useClientsWithProjects } from "@/lib/session";
import { uid, usesServerData } from "@/lib/store";
import { uploadProjectFile } from "@/lib/project-uploads";
import { fileKinds, guessKind, MAX_FILE_BYTES } from "@/lib/project-files";
import { toast } from "sonner";
import { projectFilesAction } from "@/app/actions/project-files";
import { ProjectFilesLive } from "./ProjectFiles";
import { takeProjectPrefill } from "./projectPrefill";
import { Chips, GhostBtn, InkBtn, Label, Modal, Panel, Slider, StepBody, StepRail, TermsSlider, areaCls, fieldCls, inr, intent } from "./Forms";
import { haptic } from "./Sheet";
import { NestSlot, Pager, SectionHead, Segmented, Switch, Toast } from "./Widgets";
import { paginate } from "@/data/pipeline";
import { ProjectStageFields, StageTrack } from "./ProjectStageFields";
import { StageListInput } from "./StageListInput";
import { AvatarStack, MemberAvatar, useAccess, useMyProjects } from "./Workspace";
import { reveal } from "./reveal";

const ease = [0.22, 1, 0.36, 1] as const;
const statusTone: Record<ProjectStatus, string> = { planning: "capsule", active: "capsule-done", review: "capsule", completed: "capsule-done", "on-hold": "capsule" };

/** Who may start a project: freelancers, owners, admins and managers. */
function useCanCreate() {
  const { actor } = useAccess();
  return canCreateProject(actor);
}

/** <input type=date> value → "12 Dec". */
const fmtDate = dayMonth;

/* ======================================================================= */
/*                                  Page                                   */
/* ======================================================================= */

export function ProjectsPage() {
  let list = useMyProjects();
  const { actor, agency } = useAccess();
  const canCreate = useCanCreate();
  const [filter, setFilter] = useState<"all" | "archived" | ProjectStatus>("all");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [wizard, setWizard] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const want = intent.use();
  useEffect(() => { if (want === "new-project" && intent.take("new-project") && canCreate) setWizard(true); }, [want, canCreate]);

  const all = list;
  const archivedCount = all.filter((p) => p.archived).length;
  const shown = useMemo(() => all.filter((p) => (filter === "archived" ? !!p.archived : !p.archived && (filter === "all" || p.status === filter)) && `${p.name} ${p.client} ${p.type}`.toLowerCase().includes(q.toLowerCase())), [all, filter, q]);
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [filter, q]);
  const { items: pageItems, page: at, pages } = paginate(shown, page, 12);
  const current = all.find((p) => p.id === openId) ?? null;
  const money = canSee(actor, "money", agency);
  list = all.filter((p) => !p.archived);
  const value = list.reduce((s, p) => s + quoteTotals(p.quote).total, 0);
  const live = list.filter((p) => p.status === "active" || p.status === "review").length;
  const dueSoon = list.filter((p) => p.status !== "completed").length;

  return (
    <>
      <SectionHead eyebrow={actor && !roles[actor.role].allProjects ? "Assigned to you" : "Work"} title="Projects"
        sub={`${list.length} project${list.length === 1 ? "" : "s"} · ${live} in progress`}
        right={canCreate ? <button data-tour="projects-new" onClick={() => { haptic(); setWizard(true); }} className="type-subhead flex h-11 items-center gap-1.5 rounded-full bg-ink px-5 font-medium text-ink-foreground transition-transform hover:scale-[1.03] active:scale-95"><Plus className="h-4 w-4" /> New project</button> : undefined} />

      {/* summary strip */}
      <div data-tour="projects-summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["In progress", String(live), "Active or in review"],
          ["Open", String(dueSoon), "Not completed yet"],
          ["Revisions left", String(list.reduce((s, p) => s + Math.max(0, p.commitments.revisions - p.commitments.revisionsUsed), 0)), "Across all projects"],
          money ? ["Contract value", inr(value), "Incl. GST"] : ["Team", String(new Set(list.flatMap((p) => p.team)).size || 1), "People on these projects"],
        ].map(([k, v, n], i) => (
          <motion.div key={k} {...reveal(i)} className="widget">
            <div className="widget-inner @container p-4"><p className="type-footnote text-muted-foreground">{k}</p><p className="display-num mt-1 text-[26px] leading-none"><span className="block whitespace-nowrap text-[length:min(1em,20cqi)]">{v}</span></p><p className="type-footnote mt-1.5 text-muted-foreground">{n}</p></div>
          </motion.div>
        ))}
      </div>

      <div data-tour="projects-filter" className="mt-6 flex flex-wrap items-center gap-2">
        <Segmented id="projects" value={filter} onChange={setFilter} items={[
          ...(["all", "active", "review", "planning", "completed"] as const).map((x) => ({ id: x, label: x === "all" ? "All" : statusLabel[x] })),
          ...(archivedCount || filter === "archived" ? [{ id: "archived" as const, label: `Archived · ${archivedCount}` }] : []),
        ]} />
        <label className="capsule flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full px-4 sm:max-w-xs"><Search className="h-4 w-4 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search projects" className="type-subhead min-w-0 flex-1 bg-transparent outline-none" /></label>
      </div>

      <div key={filter} data-tour="projects-grid" className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <AnimatePresence>{pageItems.map((p, i) => <ProjectCard key={p.id} p={p} i={i} onOpen={() => setOpenId(p.id)} />)}</AnimatePresence>
        {canCreate && filter !== "archived" && (
          <motion.button layout="position" {...reveal(shown.length)} onClick={() => setWizard(true)} className="glass flex min-h-64 flex-col items-center justify-center gap-3 rounded-[32px] text-muted-foreground transition-colors hover:text-foreground">
            <span className="ink-ball grid h-12 w-12 place-items-center rounded-full"><Plus className="h-5 w-5" /></span><span className="type-subhead font-medium">Start a new project</span>
            <span className="type-footnote max-w-[24ch] text-center">Client, scope, commitments, quote and team in one flow</span>
          </motion.button>
        )}
      </div>
      <Pager page={at} pages={pages} onChange={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="mt-6" />
      {!shown.length && <p className="type-footnote mt-6 text-center text-muted-foreground">{filter === "archived" ? "No archived projects." : list.length ? "No projects match. Try another filter." : canCreate ? "No projects yet. Start one above." : "No projects assigned to you yet."}</p>}

      <AnimatePresence>
        {current && <ProjectDetail key="d" p={current} onClose={() => setOpenId(null)} onToast={setToast} />}
        {wizard && <ProjectWizard key="w" onClose={() => setWizard(false)} onCreated={(p) => { setWizard(false); setToast(`${p.name} created`); setOpenId(p.id); }} />}
      </AnimatePresence>
      <Toast msg={toast} onDone={() => setToast(null)} />
    </>
  );
}

function ProjectCard({ p, i, onOpen }: { p: ProjectFull; i: number; onOpen: () => void }) {
  const left = p.commitments.revisions - p.commitments.revisionsUsed;
  const stage = stageDetailsFor(p, p.stage);
  const progress = stageProgress(stage);
  const place = stagePlace(p);
  return (
    <motion.article layout="position" {...reveal(i)}
      whileHover={{ y: -4 }} className="cursor-pointer nest-card flex flex-col">
      <button onClick={onOpen} className="flex flex-1 flex-col text-left">
        <div className="flex items-start gap-3 px-2 pt-1">
          <GlossIcon name="folder" className="h-11 w-11" />
          <div className="min-w-0 flex-1"><p className="type-headline truncate">{p.name}</p><p className="type-footnote truncate text-muted-foreground">{p.client} · {p.type}</p></div>
          <span className={`type-caption shrink-0 rounded-full px-2.5 py-1 font-medium ${statusTone[stage.status]}`}>{statusLabel[stage.status]}</span>
        </div>
        <NestSlot className="mt-3">
          <div className="flex items-baseline justify-between"><span className="type-footnote min-w-0 truncate text-muted-foreground"><span className="font-medium text-foreground">{p.stage}</span> · Stage {place.index + 1} of {place.count}</span><span className="display-num text-[22px] leading-none">{progress}%</span></div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><motion.div className="bg-progress h-full rounded-full" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} style={{ width: `${progress}%`, originX: 0 }} transition={{ delay: 0.2, duration: 0.8, ease }} /></div>
          <div className="type-footnote mt-3 flex items-center justify-between text-muted-foreground"><span className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />Due {p.due}</span><span>{left} revision{left === 1 ? "" : "s"} left</span></div>
        </NestSlot>
      </button>
      <div className="flex items-center gap-2 px-2 pb-1 pt-3">
        <AvatarStack ids={p.team} size={28} />
        <span className="type-footnote ml-auto flex items-center gap-1 text-muted-foreground">{p.files.length} file{p.files.length === 1 ? "" : "s"} · {p.deliverables.length} deliverable{p.deliverables.length === 1 ? "" : "s"}</span>
        <button onClick={onOpen} aria-label={`Open ${p.name}`} className="gloss-btn grid h-9 w-9 place-items-center rounded-full"><ChevronRight className="h-4 w-4" /></button>
      </div>
    </motion.article>
  );
}

/* ======================================================================= */
/*                                 Detail                                  */
/* ======================================================================= */

type DTab = "overview" | "scope" | "money" | "files" | "team";
type EditorTab = "details" | "stages";

function ProjectDetail({ p, onClose, onToast }: { p: ProjectFull; onClose: () => void; onToast: (msg: string) => void }) {
  const { actor, agency } = useAccess();
  const [tab, setTab] = useState<DTab>("overview");
  const [editing, setEditing] = useState<EditorTab | null>(null);
  const [confirm, setConfirm] = useState(false);
  const money = canSee(actor, "money", agency);
  const canEdit = canEditProject(actor, p);
  const canDelete = canDeleteProject(actor);
  const tabs: DTab[] = agency ? ["overview", "scope", "money", "files", "team"] : ["overview", "scope", "money", "files"];
  const archive = async () => { haptic(); if (await updateProject(p.id, { archived: !p.archived })) onToast(p.archived ? `${p.name} restored` : `${p.name} archived`); };
  const remove = async () => { haptic(14); onClose(); if (await deleteProject(p.id)) onToast(`${p.name} deleted`); };
  const footer = (canEdit || canDelete) ? (confirm
    ? <><span className="type-footnote mr-auto text-destructive">Delete {p.name}? Its requirements and team assignments go too. This can't be undone.</span><GhostBtn onClick={() => setConfirm(false)}>Keep</GhostBtn><button type="button" onClick={remove} className="type-callout h-11 rounded-[10px] bg-destructive px-5 font-semibold text-white">Delete</button></>
    : <>{canDelete && <button type="button" onClick={() => setConfirm(true)} className="type-footnote mr-auto flex items-center gap-1.5 font-medium text-destructive"><Trash2 className="h-4 w-4" />Delete</button>}
        {canEdit && <GhostBtn onClick={archive}>{p.archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}{p.archived ? "Restore" : "Archive"}</GhostBtn>}
        {canEdit && <InkBtn onClick={() => setEditing("details")}><PencilLine className="h-4 w-4" />Edit project</InkBtn>}</>) : undefined;
  return (
    <>
    <Modal wide label={p.name} onClose={onClose} footer={footer} icon={<FolderKanban className="h-5 w-5" />} title={p.name} sub={`${p.client} · ${p.type} · ${p.start} → ${p.due}${p.archived ? " · Archived" : ""}`}>
      <Segmented id="project-tab" fill value={tab} onChange={setTab} className="mb-5" items={tabs.map((t) => ({ id: t, label: t[0]!.toUpperCase() + t.slice(1) }))} />
      <StepBody k={tab}>
        {tab === "overview" && (
          <div className="space-y-4">
            <StageTrack project={p} onManage={canEdit ? () => setEditing("stages") : undefined} />
            <Panel title="Brief"><p className="type-callout text-foreground/80">{p.brief || "No brief yet."}</p></Panel>
            <Panel title="Requirements" right={<span className="type-footnote text-muted-foreground">{p.requirements.filter((r) => r.done).length}/{p.requirements.length} done</span>}>
              <ul className="space-y-1.5">
                {p.requirements.map((r) => (
                  <li key={r.id}><button type="button" disabled={!canEdit} onClick={() => void toggleRequirement(p.id, r.id)}
                    className="flex w-full items-center gap-3 rounded-[14px] px-2 py-2 text-left transition-colors hover:bg-foreground/[0.04]">
                    <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${r.done ? "bg-success text-primary-foreground" : "shadow-[inset_0_0_0_1.5px_var(--hairline)]"}`}>{r.done && <Check className="h-3 w-3" strokeWidth={3} />}</span>
                    <span className={`type-subhead ${r.done ? "text-muted-foreground line-through" : ""}`}>{r.text}</span></button></li>
                ))}
                {!p.requirements.length && <li className="type-footnote text-muted-foreground">No requirements added.</li>}
              </ul>
            </Panel>
            <Panel title="Commitments">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[["Revisions", `${p.commitments.revisionsUsed} of ${p.commitments.revisions} used`], ["Extra revision", money ? inr(p.commitments.extraRevisionRate) : "—"], ["Reply within", `${p.commitments.responseHours} h`], ["Free support", `${p.commitments.supportDays} days`], ["Channel", p.commitments.channel], ["Meetings", p.commitments.meetings]].map(([k, v]) => (
                  <div key={k} className="capsule rounded-[16px] px-3 py-2"><p className="type-caption text-muted-foreground">{k}</p><p className="type-subhead truncate font-medium">{v}</p></div>
                ))}
              </div>
            </Panel>
          </div>
        )}
        {tab === "scope" && (
          <div className="space-y-4">
            <Panel title="Deliverables"><ul className="space-y-1.5">{p.deliverables.map((d) => <li key={d} className="type-subhead flex items-center gap-2.5"><CheckCircle2 className="h-4 w-4 text-primary" />{d}</li>)}</ul></Panel>
            <Panel title="Links">{p.links.length ? <div className="flex flex-wrap gap-2">{p.links.map((l) => <span key={l.url} className="capsule type-footnote flex items-center gap-1.5 rounded-full px-3 py-1.5"><Link2 className="h-3.5 w-3.5" /><b className="font-medium">{l.label}</b><span className="text-muted-foreground">{l.url}</span></span>)}</div> : <p className="type-footnote text-muted-foreground">No links.</p>}</Panel>
            <Panel title="Tags"><div className="flex flex-wrap gap-1.5">{p.tags.map((t) => <span key={t} className="capsule type-footnote rounded-full px-2.5 py-1">{t}</span>)}</div></Panel>
          </div>
        )}
        {tab === "money" && (money ? <QuoteSummary p={p} /> : <Locked what="Quote and payments" />)}
        {tab === "files" && usesServerData() && p.version !== undefined && <ProjectFilesLive projectId={p.id} listed={p.files} />}
        {tab === "files" && !(usesServerData() && p.version !== undefined) && (
          <div className="space-y-2">
            {p.files.map((f) => (
              <div key={f.id} className="capsule flex items-center gap-3 rounded-[20px] px-3 py-2.5"><span className="metal grid h-9 w-9 place-items-center rounded-[12px]"><FileText className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1"><p className="type-subhead truncate font-medium">{f.name}</p><p className="type-footnote text-muted-foreground capitalize">{f.kind} · {f.size}</p></div></div>
            ))}
            {!p.files.length && <p className="type-footnote text-muted-foreground">No files attached.</p>}
          </div>
        )}
        {tab === "team" && <TeamTab p={p} canEdit={canAssignProjectTeam(actor)} />}
      </StepBody>
    </Modal>
    <AnimatePresence>{editing && <ProjectEditor key={`e-${p.id}`} p={p} initialTab={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); onToast("Project saved"); }} />}</AnimatePresence>
    </>
  );
}

const projectFields = (p: ProjectFull) => ({ name: p.name, clientId: p.clientId, type: p.type, priority: p.priority, status: p.status, startDate: p.startDate ?? "", dueDate: p.dueDate ?? "", brief: p.brief });

function ProjectEditor({ p, initialTab, onClose, onSaved }: { p: ProjectFull; initialTab: EditorTab; onClose: () => void; onSaved: () => void }) {
  const clients = useClientsWithProjects();
  const [f, setF] = useState(() => projectFields(p));
  const [version, setVersion] = useState(p.version);
  const [tab, setTab] = useState(initialTab);
  const [stages, setStages] = useState<StageDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const stale = version !== p.version;
  const problems = stages ? draftProblems(stages) : [];
  const ok = !!f.name.trim() && !!f.clientId && (!p.dueDate || !!f.dueDate) && (!f.startDate || !f.dueDate || f.startDate <= f.dueDate) && !problems.length;
  const save = async () => {
    if (!ok || busy || stale) return;
    const patch: ProjectPatch = {};
    if (f.name.trim() !== p.name) patch.name = f.name.trim();
    if (f.clientId !== p.clientId) patch.clientId = f.clientId;
    if (f.type !== p.type) patch.type = f.type;
    if (f.priority !== p.priority) patch.priority = f.priority;
    if (f.status !== p.status) {
      patch.status = f.status;
      if (!Object.keys(p.stageDetails ?? {}).length) patch.stageDetails = savedStageDetails(p);
    }
    if (f.brief.trim() !== p.brief) patch.brief = f.brief.trim();
    if (f.startDate !== (p.startDate ?? "")) patch.startDate = f.startDate || null;
    if (f.dueDate && f.dueDate !== p.dueDate) patch.dueDate = f.dueDate;
    if (stages) Object.assign(patch, draftToStages(stages));
    if (!Object.keys(patch).length) return onClose();
    setBusy(true);
    const saved = await updateProject(p.id, patch, version ?? true);
    setBusy(false);
    if (saved) onSaved();
  };
  return (
    <Modal label={`Edit ${p.name}`} onClose={onClose} icon={<PencilLine className="h-5 w-5" />} title="Edit project" sub={p.name}
      footer={<><GhostBtn onClick={onClose}><X className="h-4 w-4" />Cancel</GhostBtn><span className="type-footnote mr-auto ml-2 truncate text-destructive" role="status">{problems[0] ?? ""}</span><InkBtn disabled={!ok || busy || stale} onClick={save}><Check className="h-4 w-4" />{busy ? "Saving…" : "Save"}</InkBtn></>}>
      <Segmented id="edit-project" fill value={tab} onChange={setTab} className="mb-5" items={[{ id: "details", label: "Details" }, { id: "stages", label: "Stages" }]} />
      {stale && <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="type-footnote text-muted-foreground">This project changed while you were editing.</p>
        <GhostBtn onClick={() => { setF(projectFields(p)); setStages(null); setVersion(p.version); }}>Load latest and discard edits</GhostBtn>
      </div>}
      {tab === "stages" ? <ProjectStageFields draft={stages ?? stageDraft(p)} onChange={setStages} disabled={busy || stale} /> : <div className="space-y-6">
        <Label label="Project name"><input autoFocus value={f.name} onChange={(e) => set("name", e.target.value)} className={fieldCls} /></Label>
        <Label label="Client"><select value={f.clientId} onChange={(e) => set("clientId", e.target.value)} className={fieldCls}>{clients.map((c) => <option key={c.id} value={c.id}>{c.company} · {c.name}</option>)}</select></Label>
        <Label group label="Type"><Chips items={projectTypes} value={f.type} onChange={(v) => set("type", v)} /></Label>
        <Label label="Project status" hint="The whole project. Each stage has its own status under Stages.">
          <select value={f.status} onChange={(e) => set("status", e.target.value as ProjectStatus)} className={fieldCls}>
            {(Object.keys(statusLabel) as ProjectStatus[]).map((s) => <option key={s} value={s}>{statusLabel[s]}</option>)}
          </select>
        </Label>
        <Label label="Priority"><Segmented id="e-priority" fill size="sm" value={f.priority} onChange={(v) => set("priority", v)} items={(["low", "medium", "high"] as const).map((x) => ({ id: x, label: x[0]!.toUpperCase() + x.slice(1) }))} /></Label>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-6 sm:grid-cols-2">
          <Label label="Start date"><input type="date" value={f.startDate} max={f.dueDate || undefined} onChange={(e) => set("startDate", e.target.value)} className={fieldCls} /></Label>
          <Label label="Due date"><input type="date" value={f.dueDate} min={f.startDate || undefined} onChange={(e) => set("dueDate", e.target.value)} className={fieldCls} /></Label>
        </div>
        <Label label="Brief"><textarea rows={4} value={f.brief} onChange={(e) => set("brief", e.target.value)} className={areaCls} /></Label>
      </div>}
    </Modal>
  );
}

function Locked({ what }: { what: string }) {
  return <div className="grid place-items-center rounded-[24px] bg-foreground/[0.035] py-12 text-center"><Lock className="h-6 w-6 text-muted-foreground" /><p className="type-subhead mt-3 font-medium">{what} are hidden for your role</p><p className="type-footnote mt-1 text-muted-foreground">The workspace owner controls who sees money.</p></div>;
}

function QuoteSummary({ p }: { p: ProjectFull }) {
  const t = quoteTotals(p.quote);
  const amounts = milestoneAmounts(t.total, p.milestones.map((m) => m.share));
  return (
    <div className="space-y-4">
      <Panel title="Quotation" right={<span className="display-num text-[20px]">{inr(t.total)}</span>}>
        <ul className="space-y-1.5">{p.quote.items.map((i) => <li key={i.id} className="type-subhead flex justify-between gap-3"><span>{i.label} <span className="text-muted-foreground">× {i.qty}</span></span><span>{inr(i.qty * i.rate)}</span></li>)}</ul>
        <div className="type-footnote mt-3 space-y-1 border-t border-[var(--hairline)] pt-3 text-muted-foreground">
          <p className="flex justify-between"><span>Subtotal</span><span>{inr(t.subtotal)}</span></p>
          {t.discount > 0 && <p className="flex justify-between"><span>Discount</span><span>− {inr(t.discount)}</span></p>}
          {p.quote.gst && <p className="flex justify-between"><span>GST 18%</span><span>{inr(t.gst)}</span></p>}
        </div>
      </Panel>
      <Panel title="Payment milestones" right={<span className="type-footnote text-muted-foreground">{p.paymentTerms}</span>}>
        <ol className="space-y-2">
          {p.milestones.map((m, k) => (
            <li key={m.id} className="capsule flex items-center gap-3 rounded-[18px] px-3 py-2.5">
              <span className={`grid h-7 w-7 place-items-center rounded-full text-[11px] font-semibold ${m.status === "paid" ? "bg-success text-primary-foreground" : "bg-foreground/[0.06]"}`}>{m.status === "paid" ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : `${m.share}%`}</span>
              <div className="min-w-0 flex-1"><p className="type-subhead truncate font-medium">{m.label}</p><p className="type-footnote text-muted-foreground">{m.due ? `Due ${m.due}` : "No date"} · {m.status === "paid" ? "Paid" : m.status === "due" ? "Due now" : "Upcoming"}</p></div>
              <span className="type-subhead font-semibold">{inr(amounts[k] ?? 0)}</span>
            </li>
          ))}
        </ol>
      </Panel>
    </div>
  );
}

function TeamTab({ p, canEdit }: { p: ProjectFull; canEdit: boolean }) {
  const members = membersStore.use().filter((m) => m.role !== "owner");
  const toggle = (id: string) => {
    const team = p.team.includes(id) ? p.team.filter((t) => t !== id) : [...p.team, id];
    void setProjectTeam(p.id, team, p.lead === id && !team.includes(id) ? null : p.lead);
  };
  return (
    <ul className="space-y-2">
      {members.map((m) => {
        const on = p.team.includes(m.id);
        return (
          <li key={m.id} className="capsule flex items-center gap-3 rounded-[20px] px-3 py-2.5">
            <MemberAvatar m={m} size={36} />
            <div className="min-w-0 flex-1"><p className="type-subhead truncate font-medium">{m.name} {p.lead === m.id && <span className="type-caption ml-1 inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-accent-foreground"><Crown className="h-3 w-3" />Lead</span>}</p><p className="type-footnote text-muted-foreground">{roles[m.role].label}{m.status === "invited" ? " · invited" : ""}</p></div>
            {canEdit && on && p.lead !== m.id && <button type="button" onClick={() => void setProjectTeam(p.id, p.team, m.id)} className="type-footnote gloss-btn h-8 rounded-full px-3 font-medium">Make lead</button>}
            {canEdit ? <Switch on={on} onChange={() => toggle(m.id)} label={`${m.name} on ${p.name}`} /> : on && <span className="type-footnote text-muted-foreground">On project</span>}
          </li>
        );
      })}
    </ul>
  );
}

/* ======================================================================= */
/*                                 Wizard                                  */
/* ======================================================================= */

interface Draft {
  clientId: string; newClient: { name: string; company: string; email: string; phone: string } | null;
  name: string; type: string; brief: string; start: string; due: string; priority: Priority; status: ProjectStatus;
  deliverables: string[]; requirements: string[]; links: { label: string; url: string }[]; tags: string[];
  revisions: number; extraRevisionRate: number; responseHours: number; supportDays: number; channel: string; meetings: string;
  items: LineItem[]; gst: boolean; discount: number; milestones: PayMilestone[]; paymentTerms: string;
  files: ProjectFile[]; team: string[]; lead: string | null; sendToClient: boolean;
  /** The picked files themselves, by their entry in `files`; uploaded once the project exists. */
  blobs: Record<string, File>;
  /** The project's stages in order; `stagesEdited` stops a type change from replacing them. */
  stages: string[]; stagesEdited: boolean;
}

const presets: { id: string; label: string; rows: [string, number][] }[] = [
  { id: "5050", label: "50 / 50", rows: [["Advance", 50], ["On delivery", 50]] },
  { id: "403030", label: "40 / 30 / 30", rows: [["Advance", 40], ["Design sign-off", 30], ["Launch", 30]] },
  { id: "303040", label: "30 / 30 / 40", rows: [["Advance", 30], ["Midway", 30], ["Final delivery", 40]] },
  { id: "100", label: "100% upfront", rows: [["Full payment", 100]] },
];
const toMilestones = (rows: [string, number][]): PayMilestone[] => rows.map(([label, share], k) => ({ id: uid("ms"), label, share, due: "", status: k === 0 ? "due" : "upcoming" }));
const steps = ["Client", "Basics", "Scope", "Commitments", "Quote", "Files & team", "Review"];

function blank(): Draft {
  return {
    clientId: "", newClient: null, name: "", type: "Website", brief: "", start: "", due: "", priority: "medium", status: "planning",
    deliverables: [], requirements: [], links: [], tags: [],
    revisions: 3, extraRevisionRate: 2500, responseHours: 24, supportDays: 14, channel: "WhatsApp + email", meetings: "Weekly call",
    items: [{ id: uid("q"), label: "Design", qty: 1, rate: 25000 }, { id: uid("q"), label: "Development", qty: 1, rate: 40000 }], gst: true, discount: 0,
    milestones: toMilestones(presets[1]!.rows), paymentTerms: "Net 7", files: [], blobs: {}, team: [], lead: null, sendToClient: true,
    stages: stagesForType("Website"), stagesEdited: false,
  };
}

function ProjectWizard({ onClose, onCreated }: { onClose: () => void; onCreated: (p: ProjectFull) => void }) {
  const { agency, actor } = useAccess();
  const clients = useClientsWithProjects();
  const [d, setD] = useState<Draft>(() => {
    // Started from a won lead: client, name, brief and the proposal's prices are filled in.
    const pre = takeProjectPrefill();
    const base = blank();
    if (!pre) return base;
    const known = clients.find((c) => c.company.toLowerCase() === pre.client.company.toLowerCase());
    return {
      ...base, name: pre.name, brief: pre.brief,
      ...(known ? { clientId: known.id } : { newClient: { name: pre.client.name, company: pre.client.company, email: "", phone: "" } }),
      ...(pre.items.length ? { items: pre.items.map((x) => ({ id: uid("q"), label: x.label, qty: 1, rate: x.amount })) } : {}),
    };
  });
  const [busy, setBusy] = useState<string | false>(false);
  const [at, setAt] = useState(0);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const stepList = agency ? steps : steps.map((s) => (s === "Files & team" ? "Files" : s));
  const client = clients.find((c) => c.id === d.clientId);
  const clientOk = !!client || (!!d.newClient && !!d.newClient.name.trim() && !!d.newClient.company.trim());
  const shareSum = d.milestones.reduce((s, m) => s + m.share, 0);
  const valid = [clientOk, !!d.name.trim() && !!d.due, stageListOk(d.stages) && d.deliverables.length > 0, d.revisions >= 0, d.items.length > 0 && shareSum === 100, true, true];
  const hint = ["Pick a client or add a new one", "Add a project name and due date", !stageListOk(d.stages) ? "Check the stage names: each needs a name of its own" : "Add at least one deliverable", "", shareSum !== 100 ? `Milestones add up to ${shareSum}%, they need 100%` : "Add at least one line", "", ""][at];

  const create = async () => {
    let clientId = d.clientId, clientName = client?.company ?? "";
    let newClient: ClientProfile | null = null;
    if (!client && d.newClient) {
      const nc = d.newClient;
      newClient = { id: newId("c"), name: nc.name.trim(), company: nc.company.trim(), email: nc.email.trim(), phone: nc.phone.trim(), city: "", status: "active", tint: "mint", since: new Date().toLocaleString("en-IN", { month: "short", year: "numeric" }), billed: 0, outstanding: 0, contacts: [{ name: nc.name.trim(), role: "Primary contact" }], tags: [d.type], notes: "Added while creating a project.", chat: [], updates: [{ id: "n", text: "Client profile created", time: "Just now", kind: "project", at: new Date().toISOString() }] };
      clientId = newClient.id; clientName = newClient.company;
    }
    const team = agency ? [...new Set([...d.team, ...(actor && actor.role !== "owner" && actor.role !== "admin" ? [actor.id] : [])])] : [];
    const p: ProjectFull = {
      id: newId("p"), name: d.name.trim(), clientId, client: clientName, type: d.type, status: d.status, stage: d.stages[0]!, progress: 0, priority: d.priority,
      stageDetails: newProjectStages(d.stages, d.status),
      start: fmtDate(d.start) || fmtDate(todayIso()), due: fmtDate(d.due), startDate: d.start || undefined, dueDate: d.due, brief: d.brief.trim(), deliverables: d.deliverables,
      requirements: d.requirements.map((text) => ({ id: uid("r"), text, done: false })), links: d.links, tags: d.tags,
      commitments: { revisions: d.revisions, revisionsUsed: 0, extraRevisionRate: d.extraRevisionRate, responseHours: d.responseHours, supportDays: d.supportDays, channel: d.channel, meetings: d.meetings },
      quote: { items: d.items, gst: d.gst, discount: d.discount }, milestones: d.milestones.map((m) => ({ ...m, due: fmtDate(m.due) })), paymentTerms: d.paymentTerms,
      // On a real workspace the files go to storage after the project is saved; only names stay here otherwise.
      files: usesServerData() ? [] : d.files, team, lead: d.lead && team.includes(d.lead) ? d.lead : team[0] ?? null, createdAt: fmtDate(todayIso()),
    };
    setBusy("Creating…");
    const saved = await createProject(p, newClient);
    if (!saved) return setBusy(false);
    if (usesServerData()) {
      if (!d.sendToClient) {
        const r = await projectFilesAction(p.id, { op: "portal", shared: false });
        if (!r.ok) toast.error(`${p.name} was created, but it couldn't be hidden from the client portal: ${r.message}`);
      }
      const picked = d.files.filter((f) => d.blobs[f.id]);
      for (const [i, f] of picked.entries()) {
        setBusy(`Uploading ${i + 1} of ${picked.length}…`);
        const r = await uploadProjectFile(p.id, d.blobs[f.id]!, { kind: f.kind });
        if (!r.ok) toast.error(r.message);
      }
    }
    setBusy(false);
    haptic(14);
    onCreated(p);
  };

  const last = at === stepList.length - 1;
  return (
    <Modal wide label="New project" onClose={onClose} icon={<Sparkles className="h-5 w-5" />} title="New project" sub={d.name || "Set it up once: client, scope, commitments, quote and team"}
      footer={<>
        <GhostBtn onClick={() => (at ? setAt(at - 1) : onClose())}><ArrowLeft className="h-4 w-4" />{at ? "Back" : "Cancel"}</GhostBtn>
        <span className="type-footnote mr-auto ml-2 hidden truncate text-muted-foreground sm:block">{!valid[at] && hint}</span>
        {last ? <InkBtn disabled={!!busy} onClick={create}><Check className="h-4 w-4" />{busy || "Create project"}</InkBtn> : <InkBtn disabled={!valid[at]} onClick={() => setAt(at + 1)}>Next<ArrowRight className="h-4 w-4" /></InkBtn>}
      </>}>
      <StepRail steps={stepList} at={at} onPick={setAt} />
      <StepBody k={at}>
        {at === 0 && <StepClient d={d} set={set} clients={clients} />}
        {at === 1 && <StepBasics d={d} set={set} />}
        {at === 2 && <StepScope d={d} set={set} />}
        {at === 3 && <StepCommit d={d} set={set} />}
        {at === 4 && <StepQuote d={d} set={set} />}
        {at === 5 && <StepFiles d={d} set={set} agency={agency} />}
        {at === 6 && <StepReview d={d} client={client?.company ?? d.newClient?.company ?? ""} agency={agency} goTo={setAt} set={set} />}
      </StepBody>
    </Modal>
  );
}

type StepProps = { d: Draft; set: <K extends keyof Draft>(k: K, v: Draft[K]) => void };

function StepClient({ d, set, clients }: StepProps & { clients: ClientProfile[] }) {
  const [q, setQ] = useState("");
  const shown = clients.filter((c) => `${c.company} ${c.name}`.toLowerCase().includes(q.toLowerCase()));
  if (d.newClient) {
    const nc = d.newClient;
    const f = (k: keyof typeof nc, label: string, type = "text", ph = "") => <Label label={label}><input type={type} value={nc[k]} placeholder={ph} onChange={(e) => set("newClient", { ...nc, [k]: e.target.value })} className={fieldCls} /></Label>;
    return (
      <div className="space-y-6">
        <button type="button" onClick={() => set("newClient", null)} className="type-footnote flex items-center gap-1 font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="h-3.5 w-3.5" />Pick an existing client</button>
        <Panel title="New client">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-6 sm:grid-cols-2">{f("name", "Contact name", "text", "Asha Rao")}{f("company", "Company", "text", "Asha Foods")}{f("email", "Email", "email", "asha@company.in")}{f("phone", "Phone", "tel", "+91 98200 11223")}</div>
          <p className="type-footnote mt-3 text-muted-foreground">Billing details and portal login can be added later in Clients.</p>
        </Panel>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <label className="form-field flex h-12 min-w-0 flex-1 items-center gap-2 px-3.5"><Search className="h-4 w-4 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clients" className="type-body min-w-0 flex-1 bg-transparent outline-none" /></label>
        <GhostBtn onClick={() => { set("clientId", ""); set("newClient", { name: "", company: "", email: "", phone: "" }); }}><UserPlus className="h-4 w-4" />New client</GhostBtn>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
        {shown.map((c) => {
          const on = d.clientId === c.id;
          return (
            <button key={c.id} type="button" onClick={() => set("clientId", c.id)} aria-pressed={on}
              className={`flex items-center gap-3 rounded-[12px] border px-3 py-3 text-left transition-[border-color,box-shadow] ${on ? "border-foreground shadow-[0_0_0_1px_var(--foreground)]" : "border-foreground/15 bg-surface hover:border-foreground/35 dark:bg-foreground/[0.04]"}`}>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[8px] bg-foreground/[0.06]"><Briefcase className="h-4 w-4" /></span>
              <span className="min-w-0 flex-1"><span className="type-subhead block truncate font-semibold">{c.company}</span><span className="type-footnote block truncate text-muted-foreground">{c.name} · {c.status === "lead" ? "Lead" : c.project ? `Working on ${c.project.name}` : "No project"}</span></span>
              {on && <span className="bg-success grid h-6 w-6 place-items-center rounded-full text-primary-foreground"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StepBasics({ d, set }: StepProps) {
  return (
    <div className="space-y-6">
      <Label label="Project name"><input autoFocus value={d.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Online store" className={fieldCls} /></Label>
      <Label group label="Type"><Chips items={projectTypes} value={d.type} onChange={(v) => { set("type", v); if (!d.stagesEdited) set("stages", stagesForType(v)); }} /></Label>
      <Label label="Brief" hint="What are we making, and why?"><textarea rows={3} value={d.brief} onChange={(e) => set("brief", e.target.value)} placeholder="A fast online store with UPI checkout and order tracking…" className={areaCls} /></Label>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-6 sm:grid-cols-2">
        <Label label="Start date"><input type="date" value={d.start} onChange={(e) => set("start", e.target.value)} className={fieldCls} /></Label>
        <Label label="Due date"><input type="date" value={d.due} min={d.start || undefined} onChange={(e) => set("due", e.target.value)} className={fieldCls} /></Label>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
        <Label label="Priority"><Segmented id="w-priority" fill size="sm" value={d.priority} onChange={(v) => set("priority", v)} items={(["low", "medium", "high"] as const).map((x) => ({ id: x, label: x[0]!.toUpperCase() + x.slice(1) }))} /></Label>
        <Label label="Starts as"><Segmented id="w-status" fill size="sm" value={d.status} onChange={(v) => set("status", v)} items={[{ id: "planning" as const, label: "Planning" }, { id: "active" as const, label: "In progress" }]} /></Label>
      </div>
    </div>
  );
}

/** Type + Enter to add; chips with an ✕ to remove. */
function ListInput({ value, onChange, placeholder, suggestions = [] }: { value: string[]; onChange: (v: string[]) => void; placeholder: string; suggestions?: string[] }) {
  const [v, setV] = useState("");
  const add = (t: string) => { const s = t.trim(); if (s && !value.includes(s)) onChange([...value, s]); setV(""); };
  const left = suggestions.filter((s) => !value.includes(s));
  return (
    <div>
      <div className="flex gap-2">
        <input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(v); } }} placeholder={placeholder} className={fieldCls} />
        <button type="button" onClick={() => add(v)} disabled={!v.trim()} aria-label="Add" className="grid h-12 w-12 shrink-0 place-items-center rounded-[10px] bg-ink text-ink-foreground disabled:opacity-30"><Plus className="h-4 w-4" /></button>
      </div>
      {value.length > 0 && (
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          <AnimatePresence initial={false}>{value.map((x) => (
            <motion.li key={x} layout="position" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="capsule type-footnote flex items-center gap-1 rounded-full py-1 pl-3 pr-1">
              {x}<button type="button" onClick={() => onChange(value.filter((y) => y !== x))} aria-label={`Remove ${x}`} className="grid h-6 w-6 place-items-center rounded-full hover:bg-foreground/10"><X className="h-3 w-3" /></button>
            </motion.li>))}</AnimatePresence>
        </ul>
      )}
      {left.length > 0 && <div className="mt-2.5 flex flex-wrap gap-1.5">{left.map((s) => <button key={s} type="button" onClick={() => add(s)} className="type-footnote flex h-8 items-center gap-1 rounded-full px-3 text-muted-foreground shadow-[inset_0_0_0_1px_var(--hairline)] hover:text-foreground"><Plus className="h-3 w-3" />{s}</button>)}</div>}
    </div>
  );
}

const deliverableIdeas: Record<string, string[]> = {
  Website: ["Sitemap & wireframes", "UI design", "Responsive build", "CMS setup", "SEO basics", "Launch"],
  "Web app": ["User flows", "UI design", "Frontend", "Backend & API", "Admin dashboard", "Testing", "Deployment"],
  "Mobile app": ["UX flows", "UI design", "iOS & Android build", "Store listing", "Launch"],
  "E-commerce": ["Store design", "Product pages", "Cart & checkout", "Payment gateway", "Order admin", "Launch"],
  Branding: ["Logo", "Colour & type", "Brand guidelines", "Social kit"],
  "UI/UX design": ["Research", "Wireframes", "UI design", "Clickable prototype", "Design handoff"],
  Marketing: ["Strategy", "Content calendar", "Ad creatives", "Monthly report"],
  Other: [],
};

function StepScope({ d, set }: StepProps) {
  const [ll, setLl] = useState({ label: "", url: "" });
  return (
    <div className="space-y-6">
      <Label group label="Stages" hint="The steps your client follows, in order">
        <StageListInput value={d.stages} onChange={(v) => { set("stages", v); set("stagesEdited", true); }} />
      </Label>
      <Label label="Deliverables" hint="What the client gets"><ListInput value={d.deliverables} onChange={(v) => set("deliverables", v)} placeholder="Add a deliverable" suggestions={deliverableIdeas[d.type] ?? []} /></Label>
      <Label label="Requirements" hint="Must-haves to tick off"><ListInput value={d.requirements} onChange={(v) => set("requirements", v)} placeholder="e.g. Razorpay checkout with UPI" /></Label>
      <Label label="Links" hint="Figma, references, drive">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input value={ll.label} onChange={(e) => setLl({ ...ll, label: e.target.value })} placeholder="Label" className={`${fieldCls} sm:max-w-[160px]`} />
          <input value={ll.url} onChange={(e) => setLl({ ...ll, url: e.target.value })} placeholder="figma.com/file/…" className={fieldCls} />
          <GhostBtn disabled={!ll.url.trim()} onClick={() => { set("links", [...d.links, { label: ll.label.trim() || "Link", url: ll.url.trim() }]); setLl({ label: "", url: "" }); }}><Plus className="h-4 w-4" />Add</GhostBtn>
        </div>
        {d.links.length > 0 && <div className="mt-2.5 flex flex-wrap gap-1.5">{d.links.map((l, k) => <span key={k} className="capsule type-footnote flex items-center gap-1.5 rounded-full py-1 pl-3 pr-1"><Link2 className="h-3 w-3" />{l.label}<button type="button" aria-label="Remove link" onClick={() => set("links", d.links.filter((_, j) => j !== k))} className="grid h-6 w-6 place-items-center rounded-full hover:bg-foreground/10"><X className="h-3 w-3" /></button></span>)}</div>}
      </Label>
      <Label label="Tags"><ListInput value={d.tags} onChange={(v) => set("tags", v)} placeholder="e.g. Retainer" suggestions={["Retainer", "Fixed price", "Urgent", "Referral"]} /></Label>
    </div>
  );
}

function Stepper({ value, onChange, min = 0, max = 999, step = 1, suffix = "" }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; suffix?: string }) {
  return (
    <div className="form-field flex h-12 items-center justify-between p-[5px]">
      <button type="button" aria-label="Less" onClick={() => onChange(Math.max(min, value - step))} className="grid h-9 w-9 place-items-center rounded-[5px] bg-foreground/[0.06] text-lg leading-none hover:bg-foreground/[0.1]">−</button>
      <span className="type-callout font-semibold tabular-nums">{value}{suffix}</span>
      <button type="button" aria-label="More" onClick={() => onChange(Math.min(max, value + step))} className="grid h-9 w-9 place-items-center rounded-[5px] bg-foreground/[0.06] text-lg leading-none hover:bg-foreground/[0.1]">+</button>
    </div>
  );
}

function StepCommit({ d, set }: StepProps) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-6 sm:grid-cols-2">
        <Label label="Revisions included"><Stepper value={d.revisions} onChange={(v) => set("revisions", v)} max={20} /></Label>
        <Label label="Each extra revision" hint="₹"><input type="number" min={0} step={500} value={d.extraRevisionRate} onChange={(e) => set("extraRevisionRate", Math.max(0, +e.target.value))} className={fieldCls} /></Label>
      </div>
      <Label label="Reply within" hint="How fast you answer messages"><Slider label="Reply within" value={d.responseHours} onChange={(v) => set("responseHours", v)} min={1} max={96} marks={[4, 12, 24, 48]} format={(h) => `${h} hours`} /></Label>
      <Label label="Free support after launch"><Slider label="Free support after launch" value={d.supportDays} onChange={(v) => set("supportDays", v)} min={0} max={180} marks={[0, 15, 30, 60, 90]} format={(n) => (n ? `${n} days` : "None")} /></Label>
      <Label group label="Main channel"><Chips items={["WhatsApp + email", "Email only", "Slack", "Client portal"]} value={d.channel} onChange={(v) => set("channel", v)} /></Label>
      <Label group label="Check-ins"><Chips items={["Weekly call", "Every 2 weeks", "At each milestone", "On request"]} value={d.meetings} onChange={(v) => set("meetings", v)} /></Label>
      <p className="type-footnote rounded-[10px] bg-foreground/[0.035] px-4 py-3 text-muted-foreground">These go into the proposal and the client portal, so everyone agrees on revisions and response times up front.</p>
    </div>
  );
}

function StepQuote({ d, set }: StepProps) {
  const t = quoteTotals({ items: d.items, gst: d.gst, discount: d.discount });
  const amounts = milestoneAmounts(t.total, d.milestones.map((m) => m.share));
  const sum = d.milestones.reduce((s, m) => s + m.share, 0);
  const item = (id: string, patch: Partial<LineItem>) => set("items", d.items.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  const ms = (id: string, patch: Partial<PayMilestone>) => set("milestones", d.milestones.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  return (
    <div className="space-y-6">
      <Panel title="Quotation" right={<button type="button" onClick={() => set("items", [...d.items, { id: uid("q"), label: "", qty: 1, rate: 0 }])} className="type-footnote flex items-center gap-1 font-medium"><Plus className="h-3.5 w-3.5" />Add line</button>}>
        <div className="space-y-2">
          <div className="type-caption hidden grid-cols-[1fr_64px_120px_100px_36px] gap-2 px-1 text-muted-foreground sm:grid"><span>Item</span><span>Qty</span><span>Rate ₹</span><span className="text-right">Amount</span><span /></div>
          {d.items.map((i) => (
            <div key={i.id} className="grid grid-cols-[1fr_64px_36px] items-center gap-2 sm:grid-cols-[1fr_64px_120px_100px_36px]">
              <input value={i.label} onChange={(e) => item(i.id, { label: e.target.value })} placeholder="Item" aria-label="Item" className={fieldCls} />
              <input type="number" min={1} value={i.qty} onChange={(e) => item(i.id, { qty: Math.max(0, +e.target.value) })} aria-label="Quantity" className={`${fieldCls} !px-3 text-center`} />
              <input type="number" min={0} step={500} value={i.rate} onChange={(e) => item(i.id, { rate: Math.max(0, +e.target.value) })} aria-label="Rate" className={`${fieldCls} col-span-2 sm:col-span-1`} />
              <span className="type-subhead hidden text-right font-medium sm:block">{inr(i.qty * i.rate)}</span>
              <button type="button" aria-label="Remove line" disabled={d.items.length < 2} onClick={() => set("items", d.items.filter((x) => x.id !== i.id))} className="row-start-1 col-start-3 grid h-9 w-9 place-items-center rounded-full text-muted-foreground hover:bg-foreground/[0.06] disabled:opacity-30 sm:col-start-auto sm:row-start-auto"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-3 border-t border-[var(--hairline)] pt-4 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-3"><span className="type-subhead">Add GST (18%)</span><Switch on={d.gst} onChange={(v) => set("gst", v)} label="GST" /></div>
          <label className="flex items-center justify-between gap-3"><span className="type-subhead">Discount ₹</span><input type="number" min={0} step={500} value={d.discount} onChange={(e) => set("discount", Math.max(0, +e.target.value))} className={`${fieldCls} max-w-[140px]`} /></label>
        </div>
        <div className="type-footnote mt-4 space-y-1 text-muted-foreground">
          <p className="flex justify-between"><span>Subtotal</span><span>{inr(t.subtotal)}</span></p>
          {t.discount > 0 && <p className="flex justify-between"><span>Discount</span><span>− {inr(t.discount)}</span></p>}
          {d.gst && <p className="flex justify-between"><span>GST</span><span>{inr(t.gst)}</span></p>}
          <p className="type-headline flex justify-between pt-1 text-foreground"><span>Total</span><span>{inr(t.total)}</span></p>
        </div>
      </Panel>
      <Panel title="Payment milestones" right={<span className={`type-footnote font-medium ${sum === 100 ? "text-primary" : "text-destructive"}`}>{sum}% of 100%</span>}>
        <div className="mb-3 flex flex-wrap gap-1.5">{presets.map((p) => <button key={p.id} type="button" onClick={() => set("milestones", toMilestones(p.rows))} className="gloss-btn type-footnote h-8 rounded-full px-3 font-medium">{p.label}</button>)}</div>
        <div className="space-y-2">
          {d.milestones.map((m, k) => (
            <div key={m.id} className="grid grid-cols-[1fr_76px_36px] items-center gap-2 sm:grid-cols-[1fr_76px_150px_96px_36px]">
              <input value={m.label} onChange={(e) => ms(m.id, { label: e.target.value })} aria-label="Milestone" className={fieldCls} />
              <span className="relative"><input type="number" min={0} max={100} value={m.share} onChange={(e) => ms(m.id, { share: Math.min(100, Math.max(0, +e.target.value)) })} aria-label="Share %" className={`${fieldCls} !pl-3 !pr-6 text-center`} /><span className="type-footnote pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">%</span></span>
              <input type="date" value={m.due} onChange={(e) => ms(m.id, { due: e.target.value })} aria-label="Due" className={`${fieldCls} col-span-2 sm:col-span-1`} />
              <span className="type-subhead hidden text-right font-medium sm:block">{inr(amounts[k] ?? 0)}</span>
              <button type="button" aria-label="Remove milestone" disabled={d.milestones.length < 2} onClick={() => set("milestones", d.milestones.filter((x) => x.id !== m.id))} className="row-start-1 col-start-3 grid h-9 w-9 place-items-center rounded-full text-muted-foreground hover:bg-foreground/[0.06] disabled:opacity-30 sm:col-start-auto sm:row-start-auto"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          <button type="button" onClick={() => set("milestones", [...d.milestones, { id: uid("ms"), label: "Milestone", share: Math.max(0, 100 - sum), due: "", status: "upcoming" }])} className="type-footnote flex items-center gap-1 px-1 pt-1 font-medium"><Plus className="h-3.5 w-3.5" />Add milestone</button>
        </div>
      </Panel>
      <Label label="Payment terms" hint="Days the client gets to pay an invoice"><TermsSlider value={d.paymentTerms} onChange={(v) => set("paymentTerms", v)} /></Label>
    </div>
  );
}

const size = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

function StepFiles({ d, set, agency }: StepProps & { agency: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const members = membersStore.use().filter((m) => m.role !== "owner");
  const live = usesServerData();
  const add = (files: FileList | null) => {
    if (!files) return;
    const picked = [...files].filter((f) => !live || (f.size > 0 && f.size <= MAX_FILE_BYTES)).map((file) => ({ file, entry: { id: uid("f"), name: file.name, kind: guessKind(file.name), size: size(file.size) } }));
    if (picked.length < files.length) toast.error("Files have to be under 500 MB.");
    set("files", [...d.files, ...picked.map((x) => x.entry)]);
    if (live) set("blobs", { ...d.blobs, ...Object.fromEntries(picked.map((x) => [x.entry.id, x.file])) });
  };
  const toggle = (id: string) => set("team", d.team.includes(id) ? d.team.filter((x) => x !== id) : [...d.team, id]);
  return (
    <div className="space-y-6">
      <Panel title="Attach documents" right={<span className="type-footnote text-muted-foreground">Proposal, contract, NDA, brief…</span>}>
        <button type="button" onClick={() => input.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}
          className="flex w-full flex-col items-center gap-2 rounded-[10px] border-2 border-dashed border-foreground/15 py-7 text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground">
          <UploadCloud className="h-6 w-6" /><span className="type-subhead font-medium">Drop files or browse</span><span className="type-footnote">{live ? "Uploaded when you create the project, private to your team. Up to 500 MB each." : "Saves the file name and type"}</span>
        </button>
        <input ref={input} type="file" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
        <div className="mt-3 flex flex-wrap gap-1.5">
          {!live && [["Proposal.pdf", "proposal"], ["Contract.pdf", "contract"], ["NDA.pdf", "nda"]].filter(([n]) => !d.files.some((f) => f.name === n)).map(([n, k]) => (
            <button key={n} type="button" onClick={() => set("files", [...d.files, { id: uid("f"), name: n!, kind: k as ProjectFile["kind"], size: "From Documents" }])} className="type-footnote flex h-8 items-center gap-1 rounded-full px-3 text-muted-foreground shadow-[inset_0_0_0_1px_var(--hairline)] hover:text-foreground"><Paperclip className="h-3 w-3" />Attach {n!.replace(".pdf", "").toLowerCase()} from Documents</button>
          ))}
        </div>
        {d.files.length > 0 && (
          <ul className="mt-3 space-y-2">
            {d.files.map((f) => (
              <li key={f.id} className="capsule flex items-center gap-3 rounded-[18px] px-3 py-2">
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="type-subhead min-w-0 flex-1 truncate">{f.name}</span>
                <select value={f.kind} onChange={(e) => set("files", d.files.map((x) => (x.id === f.id ? { ...x, kind: e.target.value as ProjectFile["kind"] } : x)))} aria-label="File type" className="type-footnote rounded-full bg-transparent capitalize outline-none">{fileKinds.map((k) => <option key={k} value={k}>{k}</option>)}</select>
                <button type="button" aria-label={`Remove ${f.name}`} onClick={() => set("files", d.files.filter((x) => x.id !== f.id))} className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:bg-foreground/[0.06]"><X className="h-3.5 w-3.5" /></button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {agency && (
        <Panel title="Team" right={<span className="type-footnote text-muted-foreground">{d.team.length} assigned</span>}>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
            {members.map((m) => {
              const on = d.team.includes(m.id);
              return (
                <div key={m.id} className={`flex items-center gap-3 rounded-[20px] px-3 py-2.5 ${on ? "bg-foreground/[0.06] shadow-[inset_0_0_0_2px_var(--foreground)]" : "capsule"}`}>
                  <button type="button" onClick={() => toggle(m.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-pressed={on}>
                    <MemberAvatar m={m} size={34} />
                    <span className="min-w-0"><span className="type-subhead block truncate font-medium">{m.name}</span><span className="type-footnote block text-muted-foreground">{roles[m.role].label}{m.status === "invited" ? " · invited" : ""}</span></span>
                  </button>
                  {on && <button type="button" onClick={() => set("lead", m.id)} aria-pressed={d.lead === m.id} className={`type-caption flex h-7 items-center gap-1 rounded-full px-2.5 font-medium ${d.lead === m.id ? "bg-ink text-ink-foreground" : "gloss-btn"}`}><Crown className="h-3 w-3" />Lead</button>}
                </div>
              );
            })}
          </div>
          <p className="type-footnote mt-3 text-muted-foreground">Designers and developers only see projects they're assigned to.</p>
        </Panel>
      )}
    </div>
  );
}

function StepReview({ d, client, agency, goTo, set }: { d: Draft; client: string; agency: boolean; goTo: (i: number) => void; set: StepProps["set"] }) {
  const t = quoteTotals({ items: d.items, gst: d.gst, discount: d.discount });
  const members = membersStore.use();
  const Row = ({ k, v, step }: { k: string; v: ReactNode; step: number }) => (
    <button type="button" onClick={() => goTo(step)} className="flex w-full items-start justify-between gap-4 rounded-[14px] px-2 py-2 text-left hover:bg-foreground/[0.04]">
      <span className="type-footnote shrink-0 text-muted-foreground">{k}</span><span className="type-subhead min-w-0 text-right font-medium">{v}</span>
    </button>
  );
  return (
    <div className="space-y-6">
      <Panel>
        <div className="divide-y divide-[var(--hairline)]">
          <Row step={0} k="Client" v={client} />
          <Row step={1} k="Project" v={`${d.name} · ${d.type}`} />
          <Row step={1} k="Dates" v={`${fmtDate(d.start) || "Today"} → ${fmtDate(d.due)}`} />
          <Row step={2} k="Stages" v={d.stages.join(" → ")} />
          <Row step={2} k="Deliverables" v={d.deliverables.join(", ")} />
          <Row step={2} k="Requirements" v={d.requirements.length ? `${d.requirements.length} must-haves` : "None"} />
          <Row step={3} k="Commitments" v={`${d.revisions} revisions · reply in ${d.responseHours} h · ${d.supportDays} days support`} />
          <Row step={4} k="Quote" v={`${inr(t.total)}${d.gst ? " incl. GST" : ""} · ${d.milestones.map((m) => `${m.share}%`).join(" / ")}`} />
          <Row step={5} k="Files" v={d.files.length ? `${d.files.length} attached` : "None"} />
          {agency && <Row step={5} k="Team" v={d.team.length ? <span className="flex items-center justify-end gap-2"><AvatarStack ids={d.team} size={24} />{d.lead ? `${members.find((m) => m.id === d.lead)?.name.split(" ")[0]} leads` : ""}</span> : "Just you"} />}
        </div>
      </Panel>
      <div className="flex items-center justify-between gap-3 rounded-[20px] bg-foreground/[0.035] px-4 py-3">
        <span><span className="type-subhead block font-medium">Share in the client portal</span><span className="type-footnote block text-muted-foreground">{d.sendToClient ? "The client sees scope, milestones and revisions left" : "Hidden from the client until you share it from the project's Files tab"}</span></span>
        <Switch on={d.sendToClient} onChange={(v) => set("sendToClient", v)} label="Share in client portal" />
      </div>
      {agency && <p className="type-footnote flex items-center gap-2 text-muted-foreground"><Users className="h-4 w-4" />Assigned members get it in their Projects right away.</p>}
    </div>
  );
}
