"use client";

// A project's own page, laid out like the client page (ClientPage): a menu on the left, the
// section in the middle and, on the right, the deadline, money and people at a glance. Overview
// opens with "what's next", built only from what the project's record actually says.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AlertCircle, Archive, ArchiveRestore, ArrowLeft, ArrowRight, Check, CheckCircle2, Crown, FileText, IndianRupee, LayoutGrid, Link2, ListChecks, Lock, Paperclip, PencilLine, Users, Workflow, X,
} from "lucide-react";
import { GlossIcon } from "@/components/brand/GlossIcon";
import { milestoneAmounts, projectTypes, quoteTotals, statusLabel, type ProjectFull, type ProjectPatch, type ProjectStatus } from "@/data/projects";
import { draftProblems, draftToStages, projectProgress, savedStageDetails, stageDetailsFor, stageDraft, stagePlace, type StageDraft } from "@/data/project-stages";
import { roles } from "@/data/team";
import { canAssignProjectTeam, canDeleteProject, canEditProject, canSee } from "@/lib/access";
import { deleteProject, setProjectTeam, toggleRequirement, updateProject } from "@/lib/data-actions";
import { todayIso } from "@/lib/dates";
import { membersStore, useClientsWithProjects } from "@/lib/session";
import { usesServerData } from "@/lib/store";
import { DeleteButton } from "./DeleteButton";
import { Chips, GhostBtn, InkBtn, Label, Modal, Panel, areaCls, fieldCls, inr } from "./Forms";
import { ProjectFilesLive } from "./ProjectFiles";
import { ProjectStageFields, StageTrack } from "./ProjectStageFields";
import { quickPay } from "./QuickPayRequest";
import { reveal, tabSwap } from "./reveal";
import { haptic } from "./Sheet";
import { Layer, Segmented, Switch } from "./Widgets";
import { AvatarStack, MemberAvatar, useAccess } from "./Workspace";

const ease = [0.22, 1, 0.36, 1] as const;

type DTab = "overview" | "scope" | "money" | "files" | "team";
type EditorTab = "details" | "stages";

const menu: { id: DTab; label: string; Icon: typeof LayoutGrid }[] = [
  { id: "overview", label: "Overview", Icon: LayoutGrid },
  { id: "scope", label: "Scope", Icon: ListChecks },
  { id: "money", label: "Money", Icon: IndianRupee },
  { id: "files", label: "Files", Icon: Paperclip },
  { id: "team", label: "Team", Icon: Users },
];

/** Whole days from today to an ISO date; negative once it has passed. */
const daysTo = (iso: string) => Math.round((Date.parse(iso) - Date.parse(todayIso())) / 86_400_000);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function deadline(p: ProjectFull) {
  if (p.status === "completed") return { text: "Delivered", late: false };
  if (!p.dueDate) return { text: "", late: false };
  const d = daysTo(p.dueDate);
  return { text: d < 0 ? `${plural(-d, "day")} overdue` : d === 0 ? "Due today" : `${plural(d, "day")} left`, late: d < 0 };
}

/* ---------- what's next: one row per thing the record says is waiting ---------- */
interface Step { id: string; Icon: typeof LayoutGrid; title: string; sub: string; cta: string; run: () => void }

function NextSteps({ p, steps }: { p: ProjectFull; steps: Step[] }) {
  return (
    <section className="rounded-[24px] border border-border p-4 sm:p-5">
      <h3 className="type-headline">{steps.length ? `What ${p.name} needs next` : `${p.name} is up to date`}</h3>
      <p className="type-subhead mt-1 text-muted-foreground">{steps.length ? "Start at the top. Each one takes a minute or two." : "Nothing is waiting on you here."}</p>
      {steps.length > 0 && (
        <ul className="mt-4 flex flex-col gap-2.5">
          {steps.map(({ id, Icon, title, sub, cta, run }, i) => (
            <motion.li key={id} layout="position" {...reveal(i)}
              className={`group flex flex-wrap items-center gap-3 rounded-[18px] border px-3.5 py-3 sm:flex-nowrap sm:gap-4 sm:px-4 ${i ? "border-border" : "border-transparent bg-foreground/[0.055]"}`}>
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-[12px] ${i ? "bg-foreground/[0.05]" : "bg-surface"}`}><Icon className="h-[18px] w-[18px]" /></span>
              <span className="min-w-0 flex-1">
                <span className="type-callout block font-medium">{title}</span>
                <span className="type-footnote block text-muted-foreground">{sub}</span>
              </span>
              <button type="button" onClick={() => { haptic(); run(); }}
                className={`type-subhead ml-auto flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 font-medium transition-transform active:scale-95 ${i ? "gloss-btn" : "bg-ink text-ink-foreground"}`}>
                {cta}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </button>
            </motion.li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---------- right column ---------- */
function Ring({ value, late }: { value: number; late: boolean }) {
  return (
    <span className="relative grid h-[92px] w-[92px] shrink-0 place-items-center">
      <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="18" cy="18" r="16" fill="none" strokeWidth="2.6" className="stroke-muted" />
        {value > 0 && <motion.circle cx="18" cy="18" r="16" fill="none" strokeWidth="2.6" strokeLinecap="round" className={late ? "stroke-destructive" : "stroke-success"}
          initial={{ pathLength: 0 }} animate={{ pathLength: value / 100 }} transition={{ duration: 0.9, ease, delay: 0.15 }} />}
      </svg>
      <span className="display-num text-[22px] leading-none">{value}%</span>
    </span>
  );
}

function Card({ i, title, action, children }: { i: number; title: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <motion.section {...reveal(i)} className="rounded-[24px] border border-border p-5">
      <div className="mb-3 flex items-center justify-between gap-3"><p className="type-headline min-w-0 truncate">{title}</p>{action}</div>
      {children}
    </motion.section>
  );
}

const linkCls = "type-subhead shrink-0 font-medium underline-offset-4 hover:underline";

function Rail({ p, money, agency, go }: { p: ProjectFull; money: boolean; agency: boolean; go: (t: DTab) => void }) {
  const due = deadline(p);
  const place = stagePlace(p);
  const { total } = quoteTotals(p.quote);
  const amounts = milestoneAmounts(total, p.milestones.map((m) => m.share));
  const paid = p.milestones.reduce((s, m, k) => s + (m.status === "paid" ? (amounts[k] ?? 0) : 0), 0);
  return (
    <div className="flex flex-col gap-4">
      <Card i={0} title={statusLabel[p.status]} action={<span className="type-footnote capsule shrink-0 rounded-full px-2.5 py-1 font-medium">Stage {place.index + 1} of {place.count}</span>}>
        <div className="flex items-center gap-4">
          <Ring value={projectProgress(p)} late={due.late} />
          <div className="min-w-0">
            <p className="type-footnote text-muted-foreground">Due date</p>
            <p className="display-num mt-0.5 text-[24px] leading-none">{p.due || "Not set"}</p>
            {due.text && <p className={`type-footnote mt-1.5 font-medium ${due.late ? "text-destructive" : "text-muted-foreground"}`}>{due.text}</p>}
          </div>
        </div>
      </Card>
      {money && total > 0 && (
        <Card i={1} title="Money" action={<button type="button" onClick={() => go("money")} className={linkCls}>View</button>}>
          <p className="flex items-baseline gap-2"><span className="display-num text-[30px] leading-none">{inr(total)}</span><span className="type-subhead text-muted-foreground">quoted</span></p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><motion.div className="bg-progress h-full rounded-full" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} style={{ width: `${Math.round((paid / total) * 100)}%`, originX: 0 }} transition={{ duration: 0.8, ease, delay: 0.2 }} /></div>
          <p className="type-footnote mt-2 flex justify-between gap-3 text-muted-foreground"><span>{inr(paid)} paid</span><span>{inr(total - paid)} to come</span></p>
        </Card>
      )}
      {agency && (
        <Card i={2} title="Team" action={<button type="button" onClick={() => go("team")} className={linkCls}>View</button>}>
          {p.team.length ? <AvatarStack ids={p.team} size={34} max={6} /> : <p className="type-footnote text-muted-foreground">No one is on this project yet.</p>}
        </Card>
      )}
    </div>
  );
}

/* ---------- the page ---------- */
export function ProjectPage({ p, onClose, onToast }: { p: ProjectFull; onClose: () => void; onToast: (msg: string) => void }) {
  const { actor, agency, can } = useAccess();
  const [tab, setTab] = useState<DTab>("overview");
  const [editing, setEditing] = useState<EditorTab | null>(null);
  const money = canSee(actor, "money", agency);
  const canEdit = canEditProject(actor, p);
  const canDelete = canDeleteProject(actor);
  const bill = money && (can("documents") || can("money"));
  const tabs = menu.filter((m) => agency || m.id !== "team");
  const main = useRef<HTMLDivElement>(null);
  useEffect(() => { main.current?.scrollTo({ top: 0 }); }, [tab]);

  const archive = async () => { haptic(); if (await updateProject(p.id, { archived: !p.archived })) onToast(p.archived ? `${p.name} restored` : `${p.name} archived`); };
  const remove = async () => {
    if (!confirm(`Delete ${p.name}? Its requirements and team assignments go too. This can't be undone.`)) return;
    haptic(14); onClose(); if (await deleteProject(p.id)) onToast(`${p.name} deleted`);
  };

  const open = p.requirements.filter((r) => !r.done).length;
  const amounts = milestoneAmounts(quoteTotals(p.quote).total, p.milestones.map((m) => m.share));
  const dueAt = p.milestones.findIndex((m) => m.status === "due");
  const late = deadline(p).late;
  const steps: Step[] = [];
  if (!p.archived) {
    if (late && canEdit) steps.push({ id: "late", Icon: AlertCircle, title: `The due date, ${p.due}, has passed`, sub: "Move it, or mark the project completed.", cta: "Update", run: () => setEditing("details") });
    if (bill && dueAt >= 0 && (amounts[dueAt] ?? 0) > 0) steps.push({ id: "pay", Icon: IndianRupee, title: `${p.milestones[dueAt]!.label}: ${inr(amounts[dueAt]!)} is due`, sub: `Send ${p.client} a payment request.`, cta: "Request", run: () => quickPay.open(p.clientId) });
    if (canEdit && p.status !== "completed") steps.push({ id: "stage", Icon: Workflow, title: `${p.stage} is the current stage`, sub: `Update it so ${p.client} sees where things stand.`, cta: "Update", run: () => setEditing("stages") });
    if (open && canEdit) steps.push({ id: "reqs", Icon: ListChecks, title: `${plural(open, "requirement")} still open`, sub: "Tick them off as you finish.", cta: "Review", run: () => setTab("scope") });
    if (canEdit && !p.brief) steps.push({ id: "brief", Icon: PencilLine, title: "Add a short brief", sub: "A few lines on what this project is for.", cta: "Write", run: () => setEditing("details") });
    // Live uploads are listed separately from the record, so "no files" is only known without them.
    if (canEdit && !p.files.length && !(usesServerData() && p.version !== undefined)) steps.push({ id: "files", Icon: Paperclip, title: "No files yet", sub: "Keep the proposal, contract and designs together.", cta: "Add", run: () => setTab("files") });
  }

  const requirements = (
    <Panel title="Requirements" right={<span className="type-footnote text-muted-foreground">{p.requirements.length - open}/{p.requirements.length} done</span>}>
      <ul className="space-y-1.5">
        {p.requirements.map((r) => (
          <li key={r.id}><button type="button" disabled={!canEdit} onClick={() => void toggleRequirement(p.id, r.id)}
            className="flex w-full items-center gap-3 rounded-[14px] px-2 py-2 text-left transition-colors hover:bg-foreground/[0.04]">
            <motion.span initial={false} animate={{ scale: r.done ? [1, 1.25, 1] : 1 }} transition={{ duration: 0.3, ease }} className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${r.done ? "bg-success text-primary-foreground" : "shadow-[inset_0_0_0_1.5px_var(--hairline)]"}`}>{r.done && <Check className="h-3 w-3" strokeWidth={3} />}</motion.span>
            <span className={`type-subhead ${r.done ? "text-muted-foreground line-through" : ""}`}>{r.text}</span></button></li>
        ))}
        {!p.requirements.length && <li className="type-footnote text-muted-foreground">No requirements added.</li>}
      </ul>
    </Panel>
  );

  const actions = (
    <>
      {canEdit && <InkBtn onClick={() => setEditing("details")}><PencilLine className="h-4 w-4" />Edit project</InkBtn>}
      {canEdit && <GhostBtn onClick={archive}>{p.archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}{p.archived ? "Restore" : "Archive"}</GhostBtn>}
    </>
  );

  return (
    <>
    {/* Escape closes the editor first: this layer's key listener is registered before the popup's. */}
    <Layer onClose={() => (editing ? setEditing(null) : onClose())}>
      <motion.div role="dialog" aria-modal="true" aria-label={p.name} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.28, ease }}
        className="fixed inset-0 z-[85] flex bg-background">
        {/* Menu (tablet and up) */}
        <aside className="hidden w-[260px] shrink-0 flex-col gap-6 overflow-y-auto px-4 py-5 [scrollbar-width:none] md:flex">
          <button type="button" onClick={onClose} className="type-subhead -ml-1 flex w-fit items-center gap-1.5 rounded-full px-2 py-1.5 text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft className="h-4 w-4" />All projects</button>
          <div className="flex items-center gap-3 px-1">
            <GlossIcon name="folder" className="h-11 w-11 shrink-0" />
            <div className="min-w-0"><p className="type-headline truncate">{p.name}</p><p className="type-footnote truncate text-muted-foreground">{p.client} · {p.type}</p></div>
          </div>
          <nav aria-label={`${p.name} sections`}>
            <ul className="flex flex-col gap-1">
              {tabs.map(({ id, label, Icon }) => (
                <li key={id}>
                  <button type="button" onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined}
                    className={`type-callout relative flex h-11 w-full items-center gap-3 rounded-[12px] px-3 text-left transition-colors ${tab === id ? "font-medium text-foreground" : "text-foreground/75 hover:bg-foreground/[0.04] hover:text-foreground"}`}>
                    {tab === id && <motion.span layoutId="project-menu" className="absolute inset-0 rounded-[12px] bg-foreground/[0.07]" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
                    <Icon className="relative h-[18px] w-[18px] shrink-0" />
                    <span className="relative flex-1">{label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex-1" />
          {bill && (
            <section className="rounded-[20px] border border-border bg-surface p-4">
              <p className="type-callout font-medium">Extra work?</p>
              <p className="type-footnote mt-1 text-muted-foreground">Bill {p.client} in one step. They pay from their portal.</p>
              <button type="button" onClick={() => quickPay.open(p.clientId)} className="type-callout mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-ink font-medium text-ink-foreground"><IndianRupee className="h-4 w-4" />Request a payment</button>
            </section>
          )}
          {canDelete && <DeleteButton size="sm" onClick={remove}>Delete project</DeleteButton>}
        </aside>

        {/* Section */}
        <div className="flex min-w-0 flex-1 flex-col md:py-3 md:pr-3">
          <div ref={main} className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-surface [scrollbar-width:none] md:rounded-[28px] md:border md:border-border">
            {/* Phones: back, name, and the sections as a strip */}
            <div className="sticky top-0 z-[1] border-b border-border bg-surface/95 px-3 pb-3 pt-3 backdrop-blur md:hidden">
              <div className="flex items-center gap-2">
                <button type="button" onClick={onClose} aria-label="All projects" className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-muted"><ArrowLeft className="h-5 w-5" /></button>
                <p className="type-headline min-w-0 flex-1 truncate">{p.name}</p>
                {bill && <button type="button" onClick={() => quickPay.open(p.clientId)} aria-label="Request a payment" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink text-ink-foreground"><IndianRupee className="h-4 w-4" /></button>}
              </div>
              <Segmented id="project-page" size="sm" className="mt-3" value={tab} onChange={setTab} items={tabs.map((x) => ({ id: x.id, label: x.label }))} />
            </div>
            <div className="flex min-h-0 flex-1 flex-col px-4 py-5 sm:px-8 sm:py-7">
              <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="type-title-2 truncate">{tab === "overview" ? p.name : tabs.find((x) => x.id === tab)!.label}</h2>
                  {tab === "overview" && <p className="type-subhead mt-1 text-muted-foreground">{p.client} · {p.type} · {p.start} → {p.due}{p.archived ? " · Archived" : ""}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {actions}
                  <button type="button" onClick={onClose} aria-label="Close" className="gloss-btn hidden h-10 w-10 shrink-0 place-items-center rounded-full md:grid"><X className="h-4 w-4" /></button>
                </div>
              </header>
              <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={tab} {...tabSwap} className="min-w-0 space-y-4">
                    {tab === "overview" && (
                      <>
                        <NextSteps p={p} steps={steps} />
                        <StageTrack project={p} onManage={canEdit ? () => setEditing("stages") : undefined} />
                        <Panel title="Brief"><p className="type-callout text-foreground/80">{p.brief || "No brief yet."}</p></Panel>
                        <Panel title="Commitments">
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {[["Revisions", `${p.commitments.revisionsUsed} of ${p.commitments.revisions} used`], ["Extra revision", money ? inr(p.commitments.extraRevisionRate) : "—"], ["Reply within", `${p.commitments.responseHours} h`], ["Free support", `${p.commitments.supportDays} days`], ["Channel", p.commitments.channel], ["Meetings", p.commitments.meetings]].map(([k, v]) => (
                              <div key={k} className="capsule rounded-[16px] px-3 py-2"><p className="type-caption text-muted-foreground">{k}</p><p className="type-subhead truncate font-medium">{v}</p></div>
                            ))}
                          </div>
                        </Panel>
                      </>
                    )}
                    {tab === "scope" && (
                      <>
                        {requirements}
                        <Panel title="Deliverables">{p.deliverables.length ? <ul className="space-y-1.5">{p.deliverables.map((d) => <li key={d} className="type-subhead flex items-center gap-2.5"><CheckCircle2 className="h-4 w-4 text-primary" />{d}</li>)}</ul> : <p className="type-footnote text-muted-foreground">No deliverables added.</p>}</Panel>
                        <Panel title="Links">{p.links.length ? <div className="flex flex-wrap gap-2">{p.links.map((l) => <span key={l.url} className="capsule type-footnote flex items-center gap-1.5 rounded-full px-3 py-1.5"><Link2 className="h-3.5 w-3.5" /><b className="font-medium">{l.label}</b><span className="text-muted-foreground">{l.url}</span></span>)}</div> : <p className="type-footnote text-muted-foreground">No links.</p>}</Panel>
                        <Panel title="Tags">{p.tags.length ? <div className="flex flex-wrap gap-1.5">{p.tags.map((t) => <span key={t} className="capsule type-footnote rounded-full px-2.5 py-1">{t}</span>)}</div> : <p className="type-footnote text-muted-foreground">No tags.</p>}</Panel>
                      </>
                    )}
                    {tab === "money" && (money ? <QuoteSummary p={p} /> : <Locked what="Quote and payments" />)}
                    {tab === "files" && usesServerData() && p.version !== undefined && <ProjectFilesLive projectId={p.id} listed={p.files} />}
                    {tab === "files" && !(usesServerData() && p.version !== undefined) && (
                      <div className="space-y-2">
                        {p.files.map((f, i) => (
                          <motion.div key={f.id} {...reveal(i)} className="capsule flex items-center gap-3 rounded-[20px] px-3 py-2.5"><span className="metal grid h-9 w-9 place-items-center rounded-[12px]"><FileText className="h-4 w-4" /></span>
                            <div className="min-w-0 flex-1"><p className="type-subhead truncate font-medium">{f.name}</p><p className="type-footnote text-muted-foreground capitalize">{f.kind} · {f.size}</p></div></motion.div>
                        ))}
                        {!p.files.length && <p className="type-footnote text-muted-foreground">No files attached.</p>}
                      </div>
                    )}
                    {tab === "team" && <TeamTab p={p} canEdit={canAssignProjectTeam(actor)} />}
                  </motion.div>
                </AnimatePresence>
                <aside className="min-w-0"><Rail p={p} money={money} agency={agency} go={setTab} /></aside>
              </div>
              {canDelete && <div className="mt-8 flex justify-center md:hidden"><DeleteButton size="sm" onClick={remove}>Delete project</DeleteButton></div>}
            </div>
          </div>
        </div>
      </motion.div>
    </Layer>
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
