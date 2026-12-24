"use client";

// A project's own page, laid out like the client page (ClientPage): a menu on the left, the
// section in the middle and, on the right, the deadline, money and people at a glance. Overview
// opens with "what's next", built only from what the project's record actually says.
import { typeChoices } from "@/data/business";
import { useServices } from "@/lib/business";
import { SideBrand, SideCard, SideNav } from "./SideNav";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AlertCircle, Archive, ArchiveRestore, ArrowLeft, ArrowRight, Check, CheckCircle2, Crown, FileText, IndianRupee, LayoutGrid, Link2, ListChecks, Lock, Minus, Paperclip, PencilLine, Plus, Users, Workflow, X } from "lucide-react";
import { GlossIcon, type GlossName } from "@/components/brand/GlossIcon";
import { milestoneAmounts, milestoneBill, paymentReady, quoteTotals, settleMilestone, statusLabel, type PayMilestone, type ProjectFull, type ProjectPatch, type ProjectStatus } from "@/data/projects";
import { draftProblems, draftToStages, projectProgress, savedStageDetails, stageDetailsFor, stageDraft, stagePlace, withStatus, type StageDraft } from "@/data/project-stages";
import { roles } from "@/data/team";
import { canAssignProjectTeam, canDeleteProject, canEditProject, canSee } from "@/lib/access";
import { projectRemoval, setProjectTeam, toggleRequirement, updateProject } from "@/lib/data-actions";
import { removeWithUndo } from "./UndoToast";
import { todayIso } from "@/lib/dates";
import { membersStore, useClientsWithProjects } from "@/lib/session";
import { isDemo, usesServerData } from "@/lib/store";
import { docOpener, usePipeline } from "@/lib/pipeline-store";
import { countRound } from "@/lib/studio-chat";
import { docLabel, handoverFor, totalOf, type PDoc } from "@/data/pipeline";
import { projectDocs } from "@/data/project-docs";
import { intent } from "./formIntent";
import { navigateSheet } from "@/lib/navigate-sheet";
import { ProjectLinks } from "./ProjectLinks";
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

type DTab = "overview" | "scope" | "docs" | "money" | "files" | "team";
type EditorTab = "details" | "stages";

const menu: { id: DTab; label: string; gloss: GlossName }[] = [
  { id: "overview", label: "Overview", gloss: "home" },
  { id: "scope", label: "Scope", gloss: "todo" },
  { id: "docs", label: "Documents", gloss: "documents" },
  { id: "money", label: "Money", gloss: "wallet" },
  { id: "files", label: "Files", gloss: "folder" },
  { id: "team", label: "Team", gloss: "users" },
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
interface Step { id: string; icon: GlossName; title: string; sub: string; cta: string; run: () => void }

function NextSteps({ p, steps }: { p: ProjectFull; steps: Step[] }) {
  return (
    <section className="rounded-[24px] border border-border p-4 sm:p-5">
      <h3 className="type-headline">{steps.length ? `What ${p.name} needs next` : `${p.name} is up to date`}</h3>
      <p className="type-subhead mt-1 text-muted-foreground">{steps.length ? "Start at the top. Each one takes a minute or two." : "Nothing is waiting on you here."}</p>
      {steps.length > 0 && (
        <ul className="mt-4 flex flex-col gap-2.5">
          {steps.map(({ id, icon, title, sub, cta, run }, i) => (
            <motion.li key={id} layout="position" {...reveal(i)}
              className={`group flex flex-wrap items-center gap-3 rounded-[18px] border px-3.5 py-3 sm:flex-nowrap sm:gap-4 sm:px-4 ${i ? "border-border" : "border-transparent bg-foreground/[0.055]"}`}>
              <GlossIcon name={icon} className="!h-10 !w-10" />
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
  const tabs = menu.filter((m) => (agency || m.id !== "team") && (m.id !== "docs" || can("documents")));
  const main = useRef<HTMLDivElement>(null);
  useEffect(() => { main.current?.scrollTo({ top: 0 }); }, [tab]);

  const archive = async () => { haptic(); if (await updateProject(p.id, { archived: !p.archived })) onToast(p.archived ? `${p.name} restored` : `${p.name} archived`); };
  const remove = async () => {
    const r = projectRemoval(p.id);
    await removeWithUndo({ title: `Delete ${p.name}?`, body: "Its requirements, files and team assignments go too.", confirm: "Delete project",
      done: `${p.name} deleted`, remove: () => { onClose(); r.remove(); }, undo: r.undo, commit: r.commit });
  };

  // Real files (storage, or this browser on /demo); a browser-only record keeps just their names.
  const stored = isDemo() || (usesServerData() && p.version !== undefined);
  const docs = usePipeline().docs;
  const billed = (id: string) => docs.find((d) => d.projectId === p.id && d.milestoneId === id && d.stage !== "void" && d.stage !== "paid");
  const requestFor = (id: string) => quickPay.open(p.clientId, { what: `${p.milestones.find((m) => m.id === id)?.label ?? "Payment"} · ${p.name}`, amount: milestoneBill(p, id), gst: p.quote.gst, projectId: p.id, milestoneId: id });
  const open = p.requirements.filter((r) => !r.done).length;
  const amounts = milestoneAmounts(quoteTotals(p.quote).total, p.milestones.map((m) => m.share));
  const dueAt = paymentReady(p, projectProgress(p));
  const late = deadline(p).late;
  const moved = withStatus(stageDraft(p), p.stage, "completed");
  const nextStage = moved.current === p.stage ? null : moved.rows.find((r) => r.key === moved.current)?.name;
  const handover = handoverFor(docs, p);
  const steps: Step[] = [];
  if (!p.archived) {
    if (late && canEdit) steps.push({ id: "late", icon: "calendar", title: `The due date, ${p.due}, has passed`, sub: "Move it, or mark the project completed.", cta: "Update", run: () => setEditing("details") });
    if (bill && dueAt >= 0 && (amounts[dueAt] ?? 0) > 0 && !billed(p.milestones[dueAt]!.id)) steps.push({ id: "pay", icon: "wallet", title: `${p.milestones[dueAt]!.label}: ${inr(amounts[dueAt]!)} to ask for`, sub: `Send ${p.client} a payment request.`, cta: "Request", run: () => requestFor(p.milestones[dueAt]!.id) });
    if (canEdit && can("documents") && p.status !== "completed" && projectProgress(p) >= 100 && (!handover || handover.stage === "draft")) steps.push(handover
      ? { id: "handover", icon: "documents", title: `${handover.number}, the handover note, is still a draft`, sub: `Check it and send it to ${p.client}.`, cta: "Open", run: () => docOpener.open(handover.id) }
      : { id: "handover", icon: "documents", title: "Write the handover note", sub: `What was delivered, the links and how support works, for ${p.client} to sign off.`, cta: "Write", run: () => { intent.set(`new-handover:${p.id}`); navigateSheet("tools", { replace: false }); } });
    if (canEdit && p.status !== "completed" && projectProgress(p) >= 100) steps.push({ id: "done", icon: "home", title: "Every stage is done", sub: `Mark it completed so ${p.client} sees it as delivered.`, cta: "Complete", run: () => { void updateProject(p.id, { status: "completed", ...(Object.keys(p.stageDetails ?? {}).length ? {} : { stageDetails: savedStageDetails(p) }) }).then((ok) => { if (ok) onToast(`${p.name} completed`); }); } });
    if (canEdit && p.status !== "completed" && projectProgress(p) < 100) steps.push({ id: "stage", icon: "analytics", title: `${p.stage} is the current stage`, sub: nextStage ? `When it's finished, ${p.client} sees ${nextStage} start.` : `When it's finished, ${p.client} sees every stage done.`, cta: "Mark done", run: () => {
      void updateProject(p.id, draftToStages(withStatus(stageDraft(p), p.stage, "completed")), true).then((ok) => { if (ok) onToast(nextStage ? `${p.stage} done. ${nextStage} started` : `${p.stage} done`); });
    } });
    if (open && canEdit) steps.push({ id: "reqs", icon: "todo", title: `${plural(open, "requirement")} still open`, sub: "Tick them off as you finish.", cta: "Review", run: () => setTab("scope") });
    if (canEdit && !p.brief) steps.push({ id: "brief", icon: "documents", title: "Add a short brief", sub: "A few lines on what this project is for.", cta: "Write", run: () => setEditing("details") });
    // Live uploads are listed separately from the record, so "no files" is only known without them.
    if (canEdit && !p.files.length && !(stored)) steps.push({ id: "files", icon: "folder", title: "No files yet", sub: "Keep the proposal, contract and designs together.", cta: "Add", run: () => setTab("files") });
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
        {/* Menu (tablet and up): the app's side menu, showing this project */}
        <SideNav page active={tab} onOpen={(id) => setTab(id as DTab)} back={{ label: "All projects", onClick: onClose }} items={tabs}
          brand={<SideBrand mark={<GlossIcon name="folder" className="!h-8 !w-8" />} title={<p className="type-headline truncate">{p.name}</p>} sub={`${p.client} · ${p.type}`} />}
          mark={<GlossIcon name="folder" className="!h-10 !w-10" />}
          card={bill ? <SideCard title="Extra work?" sub={`Bill ${p.client} in one step. They pay from their portal.`} Icon={IndianRupee} cta="Request a payment" onClick={() => quickPay.open(p.clientId)} /> : undefined}
          foot={canDelete ? <div className="flex justify-center pb-3"><DeleteButton size="sm" onClick={remove}>Delete project</DeleteButton></div> : undefined} />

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
                        <Panel title="Commitments" right={canEdit ? <span className="flex items-center gap-1"><span className="type-footnote mr-1 text-muted-foreground">Rounds used</span><button type="button" aria-label="One round less" disabled={!p.commitments.revisionsUsed} onClick={() => countRound(p.id, -1)} className="gloss-btn grid h-8 w-8 place-items-center rounded-full disabled:opacity-40"><Minus className="h-3.5 w-3.5" /></button><span className="type-subhead w-6 text-center font-medium tabular-nums">{p.commitments.revisionsUsed}</span><button type="button" aria-label="One round more" onClick={() => countRound(p.id, 1)} className="gloss-btn grid h-8 w-8 place-items-center rounded-full"><Plus className="h-3.5 w-3.5" /></button></span> : undefined}>
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                            {[["Revisions", roundsText(p)], ["Extra revision", money ? inr(p.commitments.extraRevisionRate) : "—"], ["Reply within", `${p.commitments.responseHours} h`], ["Free support", `${p.commitments.supportDays} days`], ["Channel", p.commitments.channel], ["Meetings", p.commitments.meetings]].map(([k, v]) => (
                              <div key={k} className="capsule rounded-[16px] px-3 py-2"><p className="type-caption text-muted-foreground">{k}</p><p className="type-subhead truncate font-medium">{v}</p></div>
                            ))}
                          </div>
                        </Panel>
                      </>
                    )}
                    {tab === "scope" && (
                      <>
                        {requirements}
                        <Panel title="Deliverables">{p.deliverables.length ? <ul className="space-y-1.5">{p.deliverables.map((d) => <li key={d} className="type-subhead flex items-center gap-2.5"><CheckCircle2 className={`h-4 w-4 ${p.status === "completed" ? "text-primary" : "text-muted-foreground/60"}`} />{d}</li>)}</ul> : <p className="type-footnote text-muted-foreground">No deliverables added.</p>}</Panel>
                        <ProjectLinks p={p} canEdit={canEdit} canSend={can("chats")} />
                        <Panel title="Tags">{p.tags.length ? <div className="flex flex-wrap gap-1.5">{p.tags.map((t) => <span key={t} className="capsule type-footnote rounded-full px-2.5 py-1">{t}</span>)}</div> : <p className="type-footnote text-muted-foreground">No tags.</p>}</Panel>
                      </>
                    )}
                    {tab === "docs" && <ProjectDocs p={p} />}
                    {tab === "money" && (money ? <QuoteSummary p={p} canEdit={canEdit} billed={billed} onRequest={bill ? requestFor : undefined} /> : <Locked what="Quote and payments" />)}
                    {tab === "files" && stored && <ProjectFilesLive projectId={p.id} listed={p.files} />}
                    {tab === "files" && !(stored) && (
                      <div className="space-y-2">
                        {p.files.map((f, i) => (
                          <motion.div key={f.id} {...reveal(i)} className="capsule flex items-center gap-3 rounded-[20px] px-3 py-2.5"><GlossIcon name="documents" className="!h-10 !w-10" />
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
  const services = useServices();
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
        <Label group label="Type"><Chips items={typeChoices(services, f.type)} value={f.type} onChange={(v) => set("type", v)} /></Label>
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

function roundsText(p: ProjectFull) {
  const { revisions, revisionsUsed } = p.commitments;
  return revisionsUsed > revisions ? `${revisions} of ${revisions} used, ${revisionsUsed - revisions} extra` : `${revisionsUsed} of ${revisions} used`;
}

const docStage: Record<PDoc["stage"], string> = { draft: "Draft · check and send", sent: "Sent", viewed: "Opened", signed: "Signed", paid: "Paid", changes: "Changes asked", declined: "Declined", void: "Cancelled" };

/** The project's paperwork. New projects start with a proposal, contract and an invoice per payment drafted. */
function ProjectDocs({ p }: { p: ProjectFull }) {
  const docs = projectDocs(usePipeline().docs, p);
  const drafts = docs.filter((d) => d.stage === "draft").length;
  return (
    <div className="space-y-3">
      {drafts > 0 && <p className="type-footnote rounded-[14px] bg-foreground/[0.04] px-4 py-3 text-muted-foreground">{drafts === 1 ? "1 draft is" : `${drafts} drafts are`} ready from what you filled in. Open each to check the words and prices, edit if needed, then send it to {p.client}.</p>}
      {docs.map((d, i) => (
        <motion.button key={d.id} type="button" {...reveal(i)} onClick={() => docOpener.open(d.id)} className="capsule flex w-full items-center gap-3 rounded-[20px] px-3 py-2.5 text-left transition-colors hover:bg-foreground/[0.04]">
          <GlossIcon name="documents" className="!h-10 !w-10" />
          <div className="min-w-0 flex-1"><p className="type-subhead truncate font-medium">{docLabel(d)} · {d.number}</p><p className="type-footnote truncate text-muted-foreground">{docStage[d.stage]} · {inr(totalOf(d))}</p></div>
          <span className={`type-footnote shrink-0 rounded-full px-3 py-1 font-medium ${d.stage === "draft" ? "bg-ink text-ink-foreground" : "capsule"}`}>{d.stage === "draft" ? "Review" : "Open"}</span>
        </motion.button>
      ))}
      {!docs.length && <p className="type-footnote text-muted-foreground">No documents for this project yet.</p>}
    </div>
  );
}

function Locked({ what }: { what: string }) {
  return <div className="grid place-items-center rounded-[24px] bg-foreground/[0.035] py-12 text-center"><Lock className="h-6 w-6 text-muted-foreground" /><p className="type-subhead mt-3 font-medium">{what} are hidden for your role</p><p className="type-footnote mt-1 text-muted-foreground">The workspace owner controls who sees money.</p></div>;
}

function QuoteSummary({ p, canEdit, billed, onRequest }: { p: ProjectFull; canEdit: boolean; billed: (id: string) => PDoc | undefined; onRequest: ((id: string) => void) | undefined }) {
  const setStatus = (id: string, status: PayMilestone["status"]) => void updateProject(p.id, { milestones: status === "paid" ? settleMilestone(p.milestones, id) : p.milestones.map((m) => (m.id === id ? { ...m, status } : m)) });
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
            <li key={m.id} className="capsule flex flex-wrap items-center gap-3 rounded-[18px] px-3 py-2.5">
              <span className={`grid h-7 w-7 place-items-center rounded-full text-[11px] font-semibold ${m.status === "paid" ? "bg-success text-primary-foreground" : "bg-foreground/[0.06]"}`}>{m.status === "paid" ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : `${m.share}%`}</span>
              <div className="min-w-0 flex-1"><p className="type-subhead truncate font-medium">{m.label}</p><p className="type-footnote text-muted-foreground">{m.due ? `Due ${m.due}` : "No date"} · {m.status === "paid" ? "Paid" : m.status === "due" ? "Due now" : "Upcoming"}</p></div>
              <span className="type-subhead font-semibold tabular-nums">{inr(amounts[k] ?? 0)}</span>
              {canEdit && (
                <select value={m.status} onChange={(e) => setStatus(m.id, e.target.value as PayMilestone["status"])} aria-label={`Status of ${m.label}`} className="type-footnote h-8 rounded-full bg-transparent px-2 font-medium text-muted-foreground outline-none shadow-[inset_0_0_0_1px_var(--hairline)] hover:text-foreground">
                  <option value="upcoming">Upcoming</option><option value="due">Due</option><option value="paid">Paid</option>
                </select>
              )}
              {m.status !== "paid" && (billed(m.id)
                ? <button type="button" onClick={() => docOpener.open(billed(m.id)!.id)} className="type-footnote h-8 rounded-full px-2 font-medium underline-offset-4 hover:underline">{billed(m.id)!.number}{billed(m.id)!.stage === "draft" ? " draft" : billed(m.id)!.claim ? " to confirm" : " sent"}</button>
                : onRequest && (amounts[k] ?? 0) > 0 && <button type="button" onClick={() => onRequest(m.id)} className="type-footnote gloss-btn h-8 rounded-full px-3 font-medium">Request</button>)}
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
