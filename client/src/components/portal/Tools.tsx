import { GstField } from "./GstField";
import { intent } from "./formIntent";
import { useBusiness } from "@/lib/business";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft, ArrowDown, ArrowUp, BadgeCheck, Bell, Calculator, Check, ChevronRight, ClipboardList, Download, FileSignature, GitPullRequest,
  ListChecks, Lock, Package, Plus, Presentation, Receipt, Repeat, Wand2,
} from "lucide-react";
import { SectionHead, Segmented, Widget } from "./Widgets";
import { GhostBtn, InkBtn, Label, Chips, ToggleRow, areaCls, fieldCls } from "./Forms";
import { reveal, tabSwap } from "./reveal";
import { Paper, printDoc, stageLabel } from "./DocPaper";
import { AiWriter } from "./AiWriter";
import { RewindField } from "./RewindField";
import { docFacts, isWriterTool, type WriteRequest } from "@/data/doc-writer";
import { PayOptions, useInvoiceMethods } from "./PayOptions";
import { clientsStore, useSession } from "@/lib/session";
import { docOpener, pipe, pipelineStore, toast, useNow, usePipeline } from "@/lib/pipeline-store";
import { useSync } from "@/lib/records";
import {
  ago, cleanSections, docLabel, draftLines, isOverdue, kindPrefix, leeReminder, overdueDays, payVia, shortDate, signedKind, totals,
  type DocDraft, type PDoc, type PSection, type PTemplate, type PayVia,
} from "@/data/pipeline";
import {
  docTemplates, docTools, defaultRetainer, retainerParts, seedDraft, invoiceFor, openPayments, paymentDraft, suggestedPayment,
  type DocTool, type Party, type RetainerPlan, type ToolDraft, type ToolGroup,
} from "@/data/tools";
import type { ClientProfile } from "@/data/clients";
import { milestoneBill, type ProjectFull } from "@/data/projects";
import { inr } from "./useCountUp";
import { DeleteButton } from "./DeleteButton";
import { SearchBox } from "./SearchBox";
import { useAccess, useMyProjects } from "./Workspace";
import { TemplateGallery } from "./TemplateGallery";

/* ---------- Tools (DESIGN_SYSTEM.md §7c) ----------
 * A plain list of documents. Picking one opens its editor in place: the form on the left, the
 * real paper on the right, updating as you type. Saving writes a draft into Documents (same
 * paper trail as everything else), so sending, signing and paying work exactly as there.
 * Receipt and reminder act on documents already sent. */

const icons = { presentation: Presentation, signature: FileSignature, receipt: Receipt, calculator: Calculator, list: ListChecks, lock: Lock, git: GitPullRequest, badge: BadgeCheck, bell: Bell, clipboard: ClipboardList, package: Package, repeat: Repeat } as const;
const iconFor = (t?: DocTool) => icons[(t?.icon ?? "") as keyof typeof icons] ?? ListChecks;
const groups: ("All" | ToolGroup)[] = ["All", "Sales", "Legal", "Money", "Project"];
const openDoc = (d: PDoc) => d.stage === "sent" || d.stage === "viewed";

function ToolIcon({ t }: { t?: DocTool | undefined }) {
  const Icon = iconFor(t);
  return <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-muted text-foreground/75 [&_svg]:h-[18px] [&_svg]:w-[18px]"><Icon /></span>;
}

export function ToolsPage({ top }: { top: ReactNode }) {
  const { can } = useAccess();
  const [group, setGroup] = useState<(typeof groups)[number]>("All");
  const [q, setQ] = useState("");
  const [active, setActive] = useState<DocTool | null>(null);
  // A finished project opens its handover note here, already on that project.
  const [forProject, setForProject] = useState<string | null>(null);
  const want = intent.use();
  useEffect(() => {
    const id = intent.takeId("new-handover");
    if (id) { setForProject(id); setActive(docTools.find((t) => t.id === "handover") ?? null); }
  }, [want]);
  const p = usePipeline();
  const now = useNow();
  const anchor = useRef<HTMLDivElement>(null);
  const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const match = (t: DocTool) => words.every((w) => `${t.name} ${t.desc} ${t.keywords}`.toLowerCase().includes(w));
  const list = useMemo(() => docTools.filter((t) => (group === "All" || t.group === group) && match(t)), [group, q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { anchor.current?.scrollIntoView({ block: "start", behavior: "smooth" }); }, [active]);

  // What each tool can act on right now, from the paper trail.
  const openInvoices = p.docs.filter((d) => d.kind === "invoice" && openDoc(d));
  const late = openInvoices.filter((d) => !d.claim && isOverdue(d, now)).length;
  const waiting = p.docs.filter((d) => openDoc(d) && !d.claim && (d.kind === "invoice" || d.needsSignature)).length;
  const note = (t: DocTool) => t.id === "receipt" ? (openInvoices.length ? `${openInvoices.length} open` : "")
    : t.id === "reminder" ? (late ? `${late} overdue` : waiting ? `${waiting} waiting` : "") : "";
  const recent = useMemo(() => [...p.docs].filter((d) => d.stage !== "void").sort((a, b) => b.created.localeCompare(a.created)).slice(0, 5), [p.docs]);

  if (!can("documents")) return <>{top}<Empty>Ask the owner for Documents access to save and share work from Tools.</Empty></>;
  return (
    <>
      {top}
      <div ref={anchor} className="scroll-mt-6" />
      <AnimatePresence mode="wait" initial={false}>
        {active ? (
          <motion.div key={`${active.id}-${forProject ?? ""}`} {...tabSwap}>
            {!can("money") && (active.id === "receipt" || active.id === "invoice") ? (
              <><ToolHeader tool={active} onBack={() => setActive(null)} sub="Money access required" /><Empty>Ask the owner to enable Money to manage payments.</Empty></>
            ) : active.flow === "receipt" ? <ReceiptTool tool={active} onBack={() => setActive(null)} onMakeInvoice={() => setActive(docTools.find((t) => t.id === "invoice")!)} />
              : active.flow === "reminder" ? <ReminderTool tool={active} onBack={() => setActive(null)} />
              : <Generator tool={active} forProject={forProject} onBack={() => { setForProject(null); setActive(null); }} />}
          </motion.div>
        ) : (
          <motion.div key="list" {...tabSwap}>
            <SectionHead eyebrow="Document studio" title="Tools" sub="Pick a document. It fills in from your clients and projects; check it, then save or send." />

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <SearchBox className="flex-1 sm:max-w-[360px]" value={q} onChange={setQ} placeholder="Search documents" onEnter={() => { if (list[0]) setActive(list[0]); }} suggestions={docTools.map((t) => ({ label: t.name, hint: t.group }))} />
              <Segmented id="tools" value={group} onChange={setGroup} items={groups.map((g) => ({ id: g, label: g }))} />
            </div>

            <Widget className="mt-5" innerClassName="p-1.5">
              {list.length ? (
                <ul key={`${group}-${q}`}>
                  {list.map((t, i) => (
                    <motion.li key={t.id} {...reveal(i)} className="border-b border-[var(--hairline)] last:border-0">
                      <button type="button" onClick={() => setActive(t)} className="group flex w-full min-w-0 items-center gap-3 rounded-[16px] p-3 text-left transition-colors hover:bg-foreground/[0.035]">
                        <ToolIcon t={t} />
                        <span className="min-w-0 flex-1">
                          <span className="type-callout block truncate font-medium">{t.name}</span>
                          <span className="type-footnote block truncate text-muted-foreground">{t.desc}</span>
                        </span>
                        {note(t) ? <span className="type-footnote shrink-0 rounded-full bg-foreground/[0.06] px-2.5 py-0.5 font-medium">{note(t)}</span>
                          : <span className="type-footnote hidden shrink-0 text-muted-foreground sm:block">{t.group}</span>}
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                      </button>
                    </motion.li>
                  ))}
                </ul>
              ) : <p className="type-subhead px-4 py-10 text-center text-muted-foreground">No document matches “{q}”.</p>}
            </Widget>

            {recent.length > 0 && <section className="mt-10">
              <h2 className="type-headline px-1">Recent documents</h2>
              <Widget className="mt-3" innerClassName="p-1.5">
                <ul>
                  {recent.map((d, i) => (
                    <motion.li key={d.id} {...reveal(i)} className="border-b border-[var(--hairline)] last:border-0">
                      <button type="button" onClick={() => docOpener.open(d.id)} className="flex w-full min-w-0 items-center gap-3 rounded-[16px] p-3 text-left transition-colors hover:bg-foreground/[0.035]">
                        <ToolIcon t={docTools.find((x) => x.id === (d.tool ?? d.kind))} />
                        <span className="min-w-0 flex-1"><span className="type-callout block truncate font-medium">{d.title}</span><span className="type-footnote block truncate text-muted-foreground">{docLabel(d)} · {d.number} · {d.client} · {ago(d.created, now)}</span></span>
                        <span className={`type-footnote shrink-0 rounded-full px-2.5 py-1 font-medium ${d.stage === "signed" || d.stage === "paid" ? "capsule-done" : "capsule text-muted-foreground"}`}>{stageLabel(d, now)}</span>
                      </button>
                    </motion.li>
                  ))}
                </ul>
              </Widget>
            </section>}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/* ---------- shared bits ---------- */

function ToolHeader({ tool, sub, onBack }: { tool: DocTool; sub: string; onBack: () => void }) {
  return (
    <>
      <button type="button" onClick={onBack} className="type-callout -ml-1 mb-4 inline-flex h-9 items-center gap-1.5 rounded-full px-2 text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> All tools
      </button>
      <header className="mb-6 flex items-center gap-3.5">
        <ToolIcon t={tool} />
        <div className="min-w-0">
          <h1 className="type-title-2 truncate">{tool.name}</h1>
          <p className="type-subhead truncate text-muted-foreground">{sub}</p>
        </div>
      </header>
    </>
  );
}

/** A numbered block of the form. */
function Block({ n, title, hint, children }: { n: number; title: string; hint?: string | undefined; children: ReactNode }) {
  return (
    <section className="border-b border-[var(--hairline)] py-6 first:pt-1 last:border-0 last:pb-1">
      <header className="mb-4 flex items-baseline gap-2.5">
        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-foreground/[0.07] text-[11px] font-semibold">{n}</span>
        <h3 className="type-headline">{title}</h3>
        {hint && <span className="type-footnote ml-auto text-muted-foreground">{hint}</span>}
      </header>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="type-subhead rounded-[14px] border border-dashed border-foreground/15 px-4 py-6 text-center text-muted-foreground">{children}</p>;
const iconBtn = "grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground disabled:opacity-30";

/** Priced lines: label + amount, add, remove, and a helper that splits one total into phases. */
function LinesEditor({ lines, onChange, title }: { lines: { label: string; amount: number }[]; onChange: (l: { label: string; amount: number }[]) => void; title: string }) {
  const [total, setTotal] = useState("");
  const set = (i: number, patch: Partial<{ label: string; amount: number }>) => onChange(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  return (
    <div>
      <div className="space-y-2">
        {lines.map((l, i) => (
          <div key={i} className="flex items-center gap-2">
            <input aria-label={`Item ${i + 1}`} value={l.label} onChange={(e) => set(i, { label: e.target.value })} placeholder="What it's for" className={`${fieldCls} min-w-0 flex-1`} />
            <label className="form-field flex h-12 w-[132px] shrink-0 items-center gap-1 px-3"><span className="text-muted-foreground">₹</span>
              <input aria-label={`Amount ${i + 1}`} inputMode="numeric" value={l.amount || ""} placeholder="0" onChange={(e) => set(i, { amount: Number(e.target.value.replace(/\D/g, "")) || 0 })} className="type-body w-full min-w-0 bg-transparent text-right tabular-nums outline-none" /></label>
            <DeleteButton immediate iconOnly aria-label="Remove line" onClick={() => onChange(lines.filter((_, j) => j !== i))} />
          </div>
        ))}
        {!lines.length && <Empty>No lines yet. Add one, or split a total into phases.</Empty>}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <GhostBtn onClick={() => onChange([...lines, { label: "", amount: 0 }])}><Plus className="h-4 w-4" /> Add a line</GhostBtn>
        <span className="flex-1" />
        <div className="flex min-w-0 items-center gap-2">
          <label className="form-field flex h-11 w-[150px] shrink-0 items-center gap-1 px-3"><span className="type-footnote shrink-0 whitespace-nowrap text-muted-foreground">Total ₹</span>
            <input aria-label="Total to split" inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value.replace(/\D/g, ""))} className="type-subhead w-full min-w-0 bg-transparent text-right tabular-nums outline-none" /></label>
          <GhostBtn disabled={!Number(total)} onClick={() => { onChange(draftLines(title, Number(total)).map(({ label, amount }) => ({ label, amount }))); setTotal(""); }}><Wand2 className="h-4 w-4" /> Split<span className="hidden min-[400px]:inline"> into phases</span></GhostBtn>
        </div>
      </div>
    </div>
  );
}

/** Headed lists: a heading and one item per line; reorder, remove, add. */
function SectionsEditor({ value, onChange, tool }: { value: PSection[]; onChange: (s: PSection[]) => void; tool?: WriteRequest["tool"] | undefined }) {
  const set = (i: number, patch: Partial<PSection>) => onChange(value.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const move = (i: number, by: number) => { const next = [...value]; const [x] = next.splice(i, 1); next.splice(i + by, 0, x!); onChange(next); };
  return (
    <div className="space-y-3">
      {value.map((s, i) => (
        <div key={i} className="rounded-[22px] border border-foreground/10 p-3">
          <div className="flex items-center gap-1">
            <input aria-label="Section heading" maxLength={200} value={s.heading} onChange={(e) => set(i, { heading: e.target.value })} placeholder="Heading" className="type-callout min-w-0 flex-1 bg-transparent px-1 font-semibold outline-none" />
            <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className={iconBtn}><ArrowUp className="h-4 w-4" /></button>
            <button type="button" aria-label="Move down" disabled={i === value.length - 1} onClick={() => move(i, 1)} className={iconBtn}><ArrowDown className="h-4 w-4" /></button>
            <DeleteButton immediate iconOnly aria-label="Remove section" onClick={() => onChange(value.filter((_, j) => j !== i))} />
          </div>
          <div className="mt-2">
            <RewindField label={`${s.heading || "Section"} items`} tool={tool} rows={Math.min(8, Math.max(2, s.items.length + 1))} value={s.items.join("\n")} placeholder="One point per line"
              onChange={(v) => set(i, { items: v.split("\n") })} className={`${areaCls} resize-y`} />
          </div>
        </div>
      ))}
      <GhostBtn disabled={value.length >= 30} onClick={() => onChange([...value, { heading: "", items: [] }])}><Plus className="h-4 w-4" /> Add a section</GhostBtn>
    </div>
  );
}

/* ---------- who the document is for ---------- */

const clientParty = (c: ClientProfile): Party => {
  const a = c.details?.address;
  const address = a ? [a.line, [a.city, a.state].filter(Boolean).join(", "), a.pin].filter((x) => x?.trim()).join("\n") : "";
  return { company: c.company || c.name, contact: c.name, clientId: c.id, ...(c.email ? { email: c.email } : {}), ...(address ? { address } : {}), ...(c.details?.gstin ? { gstin: c.details.gstin } : {}) };
};
/** Which of the client's projects to start from: the one the document most likely belongs to. */
function pickProject(list: ProjectFull[], tool: DocTool): ProjectFull | undefined {
  const rank = (p: ProjectFull) => tool.id === "handover" ? ["completed", "review", "active", "planning", "on-hold"].indexOf(p.status)
    : tool.id === "brief" || tool.id === "proposal" || tool.id === "quote" ? ["planning", "active", "review", "on-hold", "completed"].indexOf(p.status)
    : ["active", "review", "planning", "on-hold", "completed"].indexOf(p.status);
  return [...list].sort((a, b) => rank(a) - rank(b))[0];
}

/* ---------- the generator ---------- */

function Generator({ tool, forProject, onBack }: { tool: DocTool; forProject: string | null; onBack: () => void }) {
  const session = useSession();
  const studio = session?.workspace ?? "";
  const charges = useBusiness().gst;
  const pipeline = usePipeline();
  const clients = clientsStore.use();
  const projects = useMyProjects();
  const methods = useInvoiceMethods();
  const leads = tool.fromLead ? pipeline.leads.filter((l) => l.stage !== "won" && l.stage !== "lost") : [];

  // Who: a client ("c:<id>"), an open lead ("l:<id>"), someone new ("new").
  const asked = forProject ? projects.find((x) => x.id === forProject) : undefined;
  const [who, setWho] = useState(() => (asked && clients.some((c) => c.id === asked.clientId) ? `c:${asked.clientId}` : clients[0] ? `c:${clients[0].id}` : leads[0] ? `l:${leads[0].id}` : "new"));
  const [fresh, setFresh] = useState({ company: "", contact: "", email: "" });
  const client = who.startsWith("c:") ? clients.find((c) => c.id === who.slice(2)) : undefined;
  const lead = who.startsWith("l:") ? leads.find((l) => l.id === who.slice(2)) : undefined;
  const party: Party | null = client ? clientParty(client)
    : lead ? { company: lead.company === "—" ? lead.name : lead.company, contact: lead.name, leadId: lead.id }
    : fresh.company.trim() ? { company: fresh.company.trim(), contact: fresh.contact.trim() || fresh.company.trim(), ...(fresh.email.trim() ? { email: fresh.email.trim() } : {}) } : null;
  const theirProjects = useMemo(() => (client ? projects.filter((x) => x.clientId === client.id && !x.archived) : []), [client, projects]);
  const [projectId, setProjectId] = useState(() => (theirProjects.find((x) => x.id === forProject) ?? pickProject(theirProjects, tool))?.id ?? "");
  const project = theirProjects.find((x) => x.id === projectId) ?? null;

  // Invoices: the project payment this one asks for, so paying it marks that payment paid.
  const firstPayment = (x: ProjectFull | null) => (tool.id === "invoice" && x?.milestones.length ? suggestedPayment(x, pipelineStore.get().docs) : undefined);
  const [paymentId, setPaymentId] = useState(() => firstPayment(project) ?? "");
  const seed = () => seedDraft(tool, { party, project, lead: lead ?? null, studio, gst: charges, paymentId: firstPayment(project) });
  const [draft, setDraft] = useState<ToolDraft>(seed);
  const [plan, setPlan] = useState<RetainerPlan>(() => defaultRetainer(project));
  const [template, setTemplate] = useState<PTemplate>(tool.id === "proposal" ? "aura" : "corporate");
  const [payTo, setPayTo] = useState<string[] | null>(null);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [tried, setTried] = useState(false);
  // The draft in Documents this editor writes to: made on the first edit, then kept in step (autosave).
  const [docId, setDocId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [savedSig, setSavedSig] = useState("");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  // The invoice that already covers the picked payment, or, for other work, the one that was sent.
  const taken = tool.id !== "invoice" || !project ? undefined : project.milestones.filter((m) => m.status !== "paid" && (!paymentId || m.id === paymentId))
    .flatMap((m) => { const doc = invoiceFor(pipeline.docs, project.id, m.id, docId); return doc && (paymentId || doc.stage !== "draft") ? [{ label: m.label, doc }] : []; })[0];
  const touch = () => setDirty(true);
  const patch = (x: Partial<ToolDraft>) => { touch(); setDraft((d) => ({ ...d, ...x })); };

  // Changing context starts a separate draft. Save the old one before replacing its content.
  const changeContext = (recipient: string, nextProject?: ProjectFull) => {
    flush.current();
    flush.current = () => {};
    const c = clients.find((x) => recipient === `c:${x.id}`);
    const l = leads.find((x) => recipient === `l:${x.id}`) ?? null;
    const nextParty = c ? clientParty(c) : l ? { company: l.company === "—" ? l.name : l.company, contact: l.name, leadId: l.id } : null;
    setWho(recipient);
    setProjectId(nextProject?.id ?? "");
    setPlan(defaultRetainer(nextProject ?? null));
    setDraft(seedDraft(tool, { party: nextParty, project: nextProject ?? null, lead: l, studio, gst: charges, paymentId: firstPayment(nextProject ?? null) }));
    setPaymentId(firstPayment(nextProject ?? null) ?? "");
    setDocId(null);
    setSavedSig("");
    setSavedAt(null);
    setDirty(false);
    setTried(false);
    setPayTo(null);
  };

  const setRetainer = (next: RetainerPlan) => {
    touch();
    setPlan(next);
    const parts = retainerParts(next, project?.deliverables ?? [], draft.gst);
    setDraft((d) => ({ ...d, lines: parts.lines, sections: [...parts.sections, ...d.sections.filter((s) => !parts.sections.some((x) => x.heading === s.heading))] }));
  };

  const pickedPay = payTo?.filter((id) => methods.some((m) => m.id === id)) ?? (methods.find((m) => m.isDefault) ? [methods.find((m) => m.isDefault)!.id] : methods.map((m) => m.id));
  const lines = draft.lines.filter((l) => l.label.trim() || l.amount > 0).map((l) => ({ label: l.label.trim() || "Item", amount: l.amount }));
  const gstRate = tool.money && draft.gst ? 0.18 : 0;
  const sum = totals({ lines: lines.map((l, i) => ({ id: String(i), ...l })), gstRate });
  // Dates count from the start of today, so the draft doesn't look changed on every render.
  const [today] = useState(() => new Date(new Date().setHours(0, 0, 0, 0)).getTime());
  const due = tool.due && draft.dueDays !== null ? new Date(today + draft.dueDays * 86_400_000).toISOString() : undefined;
  const needsSignature = tool.sign !== null && signedKind(tool.kind) && draft.sign;
  const terms = draft.terms.map((t) => t.trim()).filter(Boolean);

  const sectionError = draft.sections.some((s) => s.items.length > 100 || s.items.some((x) => x.length > 2000));
  const problems = [
    sectionError && "Use up to 100 items per section and 2,000 characters per item",
    draft.terms.length > 500 && "Use up to 500 terms",
    !party && "Choose who it's for",
    tool.money && sum.sub <= 0 && "Add at least one priced line",
    tool.kind === "invoice" && !pickedPay.length && "Pick how they can pay",
  ].filter((x): x is string => !!x);

  const toDraft = (): DocDraft => ({
    kind: tool.kind, tool: tool.id, title: draft.title.trim() || tool.name, client: party?.company ?? "", contact: party?.contact ?? "",
    lines: tool.money ? lines : [], gstRate, terms, needsSignature, intro: draft.intro, sections: draft.sections, template,
    ...(party?.clientId ? { clientId: party.clientId } : {}),
    ...(party?.leadId && tool.kind === "proposal" ? { leadId: party.leadId } : {}),
    ...((tool.id === "handover" || tool.id === "invoice") && project ? { projectId: project.id } : {}),
    ...(tool.id === "invoice" && project && paymentId ? { milestoneId: paymentId } : {}),
    ...(due ? { due } : {}),
    ...(tool.kind === "invoice" ? { payTo: pickedPay } : {}),
    ...(party && (party.email || party.address || party.gstin) ? { billTo: { ...(party.email ? { email: party.email } : {}), ...(party.address ? { address: party.address } : {}), ...(party.gstin ? { gstin: party.gstin } : {}) } } : {}),
  });

  const sync = useSync();
  const now = useNow();
  const saved = docId ? pipeline.docs.find((d) => d.id === docId) : undefined;
  const editable = !saved || saved.stage === "draft" || saved.stage === "changes";

  const preview: PDoc = {
    id: "preview", kind: tool.kind, tool: tool.id, number: saved?.number ?? `${kindPrefix[tool.kind]}-${String(pipeline.counters[tool.kind] + 1).padStart(3, "0")}`,
    title: draft.title.trim() || tool.name, client: party?.company || "Client company", contact: party?.contact || "Client contact",
    stage: "draft", needsSignature, lines: tool.money ? lines.map((l, i) => ({ id: `p${i}`, ...l })) : [], gstRate, terms,
    created: saved?.created ?? new Date().toISOString(), views: 0, history: [], template,
    ...(draft.intro.trim() ? { intro: draft.intro.trim() } : {}),
    ...(cleanSections(draft.sections).length ? { sections: cleanSections(draft.sections) } : {}),
    ...(due ? { due } : {}),
    ...(tool.kind === "invoice" ? { payTo: pickedPay } : {}),
    ...(toDraft().billTo ? { billTo: toDraft().billTo! } : {}),
  };

  /** Writes the form into its draft in Documents (creates it the first time). Synced to the database like every document. */
  const persist = (): PDoc | null => {
    if (!party) return null;
    const dd = toDraft();
    const sig = JSON.stringify(dd);
    let cur = docId ? pipelineStore.get().docs.find((d) => d.id === docId) : undefined;
    if (cur && cur.stage !== "draft" && cur.stage !== "changes") return cur; // already sent: leave it alone
    // A different portal recipient or lead can't be moved onto the same document: start a fresh draft.
    if (cur && (cur.clientId !== dd.clientId || cur.leadId !== dd.leadId)) cur = undefined;
    if (!cur) {
      const d = pipe.create(dd);
      setDocId(d.id); setSavedSig(sig); setSavedAt(new Date().toISOString());
      return d;
    }
    pipe.edit(cur.id, {
      title: dd.title, client: dd.client, contact: dd.contact || dd.client, gstRate: dd.gstRate ?? 0, terms: dd.terms ?? [], needsSignature: !!dd.needsSignature,
      lines: dd.lines.map((l, i) => ({ id: cur!.lines[i]?.id ?? `ln-${i}-${Date.now().toString(36)}`, label: l.label, amount: Math.max(0, Math.round(l.amount)) })),
      intro: dd.intro?.trim() ?? "", sections: cleanSections(dd.sections), template, billTo: dd.billTo ?? {},
      ...(dd.clientId ? { clientId: dd.clientId } : {}), ...(dd.due ? { due: dd.due } : {}), ...(dd.payTo ? { payTo: dd.payTo } : {}),
      ...(dd.projectId ? { projectId: dd.projectId, milestoneId: dd.milestoneId ?? "" } : {}),
    });
    setSavedSig(sig); setSavedAt(new Date().toISOString());
    return pipelineStore.get().docs.find((d) => d.id === cur!.id) ?? null;
  };
  const sig = JSON.stringify(toDraft());
  const pending = dirty && !!party && editable && !sectionError && draft.terms.length <= 500 && sig !== savedSig;
  // Autosave: a moment after you stop typing.
  useEffect(() => {
    if (!pending) return;
    const h = setTimeout(() => { persist(); }, docId ? 700 : 400);
    return () => clearTimeout(h);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  // Leaving mid-typing still saves the last change.
  const flush = useRef(() => {});
  flush.current = () => { if (pending) persist(); };
  useEffect(() => () => flush.current(), []);

  const review = () => {
    setTried(true);
    if (problems.length) return;
    const d = persist();
    if (!d) return;
    flush.current = () => {};
    docOpener.open(d.id);
    onBack();
  };
  const close = () => {
    flush.current();
    flush.current = () => {};
    const d = docId ? pipelineStore.get().docs.find((x) => x.id === docId) : undefined;
    if (d && d.stage !== "void") toast.show(`${d.number} is in Documents as a draft`);
    onBack();
  };
  const discard = () => {
    flush.current = () => {};
    if (docId) pipe.void(docId);
    setDocId(null); setDirty(false); setSavedSig(""); setSavedAt(null);
    toast.show("Draft discarded");
    onBack();
  };

  const status: { text: string; tone: "muted" | "ok" | "bad" | "busy" } =
    (tried || sectionError || draft.terms.length > 500) && problems.length ? { text: problems[0]!, tone: "bad" }
    : !party ? { text: "Choose who it's for and it saves as you go", tone: "muted" }
    : !editable && saved ? { text: `${saved.number} was sent, so edits here aren't saved`, tone: "bad" }
    : sync.failed ? { text: "Couldn't save to the server. Reload to see the latest", tone: "bad" }
    : pending || (sync.cloud && sync.saving && !!docId) ? { text: `Saving${saved ? ` ${saved.number}` : ""}…`, tone: "busy" }
    : saved && savedAt ? { text: `${saved.number} saved${sync.cloud ? "" : " in this browser"} · ${ago(savedAt, now)}`, tone: "ok" }
    : { text: "Edit anything and it saves as a draft", tone: "muted" };

  // One row when the bar has room (status left, actions right); in a narrow bar the status takes
  // its own line above, so it's never cut to "PRO-001 sav…". Discard stays apart from the two
  // document actions; all three share the same height and corners.
  const bar = (
    <div className="@container">
    <div className="flex flex-col gap-2 @md:flex-row @md:items-center">
      <p role="status" aria-live="polite" className={`type-footnote flex min-h-5 min-w-0 items-center gap-1.5 px-1.5 pt-1 @md:flex-1 @md:pt-0 ${status.tone === "bad" ? "text-destructive" : "text-muted-foreground"}`}>
        {status.tone === "ok" && <Check className="h-3.5 w-3.5 shrink-0 text-[oklch(0.6_0.15_150)]" strokeWidth={3} />}
        {status.tone === "busy" && <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[oklch(0.7_0.15_80)]" />}
        <span className="line-clamp-2 min-w-0">{status.text}</span>
      </p>
      <div className="flex shrink-0 items-center gap-2">
        {saved && editable && <DeleteButton immediate iconOnly size="md" aria-label="Discard draft" onClick={discard} />}
        <span className="min-w-0 flex-1 @md:hidden" />
        <GhostBtn onClick={printDoc}><Download className="h-4 w-4" /> <span className="hidden min-[400px]:inline">Export </span>PDF</GhostBtn>
        <InkBtn onClick={review}>Review & send <ChevronRight className="h-4 w-4" /></InkBtn>
      </div>
    </div>
    </div>
  );

  let n = 0;
  const form = (
    <>
      <Block n={++n} title="For" hint={client?.portal?.enabled ? `Goes to ${client.company}'s portal` : undefined}>
        {clients.length || leads.length ? (
          <Label label={tool.fromLead ? "Client or lead" : "Client"}>
            <select value={who} onChange={(e) => { const v = e.target.value; changeContext(v, pickProject(projects.filter((x) => !x.archived && v === `c:${x.clientId}`), tool)); }} className={fieldCls}>
              {clients.length > 0 && <optgroup label="Clients">{clients.map((c) => <option key={c.id} value={`c:${c.id}`}>{c.company || c.name} · {c.name}</option>)}</optgroup>}
              {leads.length > 0 && <optgroup label="Open leads">{leads.map((l) => <option key={l.id} value={`l:${l.id}`}>{l.company === "—" ? l.name : `${l.company} · ${l.name}`} · {l.need}</option>)}</optgroup>}
              <option value="new">Someone new…</option>
            </select>
          </Label>
        ) : <p className="type-subhead text-muted-foreground">No clients yet. Fill in who it's for; add them in Clients later to share it in their portal.</p>}
        {who === "new" && (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
            <Label label="Company"><input value={fresh.company} onChange={(e) => { touch(); setFresh({ ...fresh, company: e.target.value }); }} placeholder="Company or person" className={fieldCls} /></Label>
            <Label label="Contact" hint="Signs or pays"><input value={fresh.contact} onChange={(e) => { touch(); setFresh({ ...fresh, contact: e.target.value }); }} placeholder="Full name" className={fieldCls} /></Label>
            <Label label="Email" hint="Optional" className="sm:col-span-2"><input type="email" maxLength={320} value={fresh.email} onChange={(e) => { touch(); setFresh({ ...fresh, email: e.target.value }); }} placeholder="name@company.com" className={fieldCls} /></Label>
          </div>
        )}
        {client && (theirProjects.length ? (
          <Label label="Project" hint={project ? "Content filled from this project" : undefined}>
            <select value={projectId} onChange={(e) => { changeContext(who, theirProjects.find((x) => x.id === e.target.value)); }} className={fieldCls}>
              {theirProjects.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.stage || x.status}{x.due ? ` · due ${x.due}` : ""}</option>)}
              <option value="">No project</option>
            </select>
          </Label>
        ) : <p className="type-footnote text-muted-foreground">{client.company || client.name} has no projects yet, so you'll fill in the details yourself.</p>)}
        {lead && <p className="type-footnote text-muted-foreground">From the lead: “{lead.need}”{lead.value ? ` · about ₹${inr(lead.value)}` : ""}.</p>}
      </Block>

      <Block n={++n} title="Content">
        {isWriterTool(tool.id) && (
          <AiWriter key={`${who}|${projectId}`} tool={tool.id}
            current={{ title: draft.title, intro: draft.intro, sections: cleanSections(draft.sections), terms }}
            facts={() => docFacts({ studio, party, project, lead: lead ?? null, lines: tool.money ? lines : [], gst: draft.gst, due: due ? shortDate(due) : "", needsSignature })}
            onApply={patch} />
        )}
        <Label label="Title"><input value={draft.title} onChange={(e) => patch({ title: e.target.value })} placeholder={tool.name} className={fieldCls} /></Label>
        <Label label="Introduction" hint="Optional"><RewindField label="Introduction" tool={isWriterTool(tool.id) ? tool.id : undefined} maxLength={16000} rows={3} value={draft.intro} onChange={(intro) => patch({ intro })} placeholder="A line or two the client reads first" className={areaCls} /></Label>
        {tool.id === "retainer" && (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
            {([["hours", "Hours a month"], ["fee", "Monthly fee ₹"], ["rate", "Extra hour ₹"]] as const).map(([k, label]) => (
              <Label key={k} label={label}><input inputMode="numeric" value={plan[k] || ""} placeholder="0" onChange={(e) => setRetainer({ ...plan, [k]: Number(e.target.value.replace(/\D/g, "")) || 0 })} className={fieldCls} /></Label>
            ))}
            <div className="sm:col-span-3"><ToggleRow label="Unused hours roll over" hint="To the next month, once" on={plan.rollover} onChange={(v) => setRetainer({ ...plan, rollover: v })} /></div>
          </div>
        )}
        <Label group label="Sections" hint="Shown as headed lists"><SectionsEditor tool={isWriterTool(tool.id) ? tool.id : undefined} value={draft.sections} onChange={(sections) => patch({ sections })} /></Label>
      </Block>

      {tool.money && (
        <Block n={++n} title="Price" hint={sum.sub ? `Total ₹${inr(sum.total)}` : undefined}>
          {tool.id === "invoice" && project && !!project.milestones.length && (
            <Label label="Asks for" hint={paymentId ? "Paying it marks this payment paid" : undefined}>
              <select value={paymentId} onChange={(e) => {
                const id = e.target.value;
                setPaymentId(id);
                patch(paymentDraft(project, id) ?? { title: project.name, lines: [] });
              }} className={fieldCls}>
                {openPayments(project, pipeline.docs, docId).map((m) => <option key={m.id} value={m.id}>{m.label} · {m.share}% · ₹{inr(milestoneBill(project, m.id))}</option>)}
                <option value="">Extra work, not a project payment</option>
              </select>
            </Label>
          )}
          {taken && <p className="type-footnote text-muted-foreground">{taken.label} is already on {taken.doc.number}{taken.doc.stage === "draft" ? ", a draft" : ""}. <button type="button" onClick={() => docOpener.open(taken.doc.id)} className="font-medium text-foreground underline underline-offset-2">Open it</button></p>}
          <LinesEditor lines={draft.lines} onChange={(l) => patch({ lines: l })} title={draft.title || tool.name} />
          <GstField hint={draft.gst ? `₹${inr(sum.sub)} + ₹${inr(sum.gst)} GST` : "Amounts are final"} on={draft.gst} onChange={(gst) => patch({ gst })} />
          {tool.due && <Label group label={tool.due.label}><Chips items={tool.due.days.map((d) => ({ id: String(d), label: d === 0 ? "On receipt" : `${d} days` }))} value={String(draft.dueDays ?? tool.due.initial)} onChange={(v) => patch({ dueDays: Number(v) })} /></Label>}
          {tool.kind === "invoice" && <PayOptions methods={methods} value={pickedPay} onChange={(ids) => { touch(); setPayTo(ids); }} />}
        </Block>
      )}
      {!tool.money && tool.due && <Block n={++n} title="Dates"><Label group label={tool.due.label}><Chips items={tool.due.days.map((d) => ({ id: String(d), label: `${d} days` }))} value={String(draft.dueDays ?? tool.due.initial)} onChange={(v) => patch({ dueDays: Number(v) })} /></Label></Block>}

      <Block n={++n} title="Terms" hint="One per line">
        <RewindField label="Terms" tool={isWriterTool(tool.id) ? tool.id : undefined} maxLength={16000} rows={Math.min(8, Math.max(3, draft.terms.length + 1))} value={draft.terms.join("\n")} onChange={(v) => patch({ terms: v.split("\n") })} className={`${areaCls} resize-y`} />
        {tool.sign !== null && <ToggleRow label={`${party?.contact.split(" ")[0] || "The client"} signs it`} hint={draft.sign ? "Sign from an approved portal device" : "Read only, no signature"} on={draft.sign} onChange={(sign) => patch({ sign })} />}
      </Block>

    </>
  );

  return (
    <>
      <ToolHeader tool={tool} onBack={close} sub={party ? `${party.company}${project ? ` · ${project.name}` : ""}` : tool.desc} />
      {/* Two columns only when the editor itself has room for both (a container query, so an open
          sidebar or a narrow window gets one column with Details / Preview instead of two cramped ones). */}
      <div className="@container">
      <div className="mb-4 max-w-[760px] @5xl:hidden"><Segmented id="tool-view" fill value={view} onChange={setView} items={[{ id: "edit", label: "Details" }, { id: "preview", label: "Preview" }]} /></div>

      <div className="grid max-w-[760px] grid-cols-[minmax(0,1fr)] items-start gap-6 @5xl:max-w-none @5xl:grid-cols-[minmax(0,1fr)_min(620px,calc(50%-16px))] @5xl:gap-8">
        <div className={view === "preview" ? "hidden @5xl:block" : ""}>
          <Widget innerClassName="px-5 pb-5 pt-5 sm:px-6">{form}</Widget>
        </div>
        <div className={`@5xl:sticky @5xl:top-6 ${view === "edit" ? "hidden @5xl:block" : ""}`}>
          <div className="tool-bar edge-lit mb-4 hidden @5xl:block">{bar}</div>
          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <Segmented id="doc-style" value={template} onChange={(v) => { touch(); setTemplate(v); }} items={docTemplates.map((t) => ({ id: t.id, label: t.name }))} />
            <TemplateGallery draft={preview} studio={studio} onApply={(v) => { touch(); setTemplate(v); }} />
            <p className="type-footnote text-muted-foreground">{docTemplates.find((t) => t.id === template)?.note}</p>
          </div>
          <p className="type-footnote mb-2 px-1 text-muted-foreground">Preview · exactly what {party?.contact.split(" ")[0] || "the client"} sees</p>
          <div className="max-h-[calc(100dvh-240px)] overflow-y-auto rounded-[8px] pb-2 [scrollbar-width:thin]"><Paper d={preview} studio={studio} editing={false} /></div>
        </div>
      </div>

      <div className="tool-bar edge-lit sticky bottom-[calc(env(safe-area-inset-bottom)+96px)] z-10 mt-6 max-w-[760px] shadow-soft @5xl:hidden">{bar}</div>
      </div>
    </>
  );
}

/* ---------- payment receipt: record money received on an open invoice ---------- */

function ReceiptTool({ tool, onBack, onMakeInvoice }: { tool: DocTool; onBack: () => void; onMakeInvoice: () => void }) {
  const p = usePipeline();
  const now = useNow();
  const open = p.docs.filter((d) => d.kind === "invoice" && openDoc(d)).sort((a, b) => Number(!!b.claim) - Number(!!a.claim) || (a.due ?? "").localeCompare(b.due ?? ""));
  const issued = p.docs.filter((d) => d.kind === "receipt").slice(0, 5);
  const [id, setId] = useState(open[0]?.id ?? "");
  const inv = open.find((d) => d.id === id);
  const [via, setVia] = useState<PayVia>("upi");
  useEffect(() => { setVia(inv?.claim?.via ?? "upi"); }, [inv?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const record = () => {
    if (!inv) return;
    pipe.pay(inv.id, via, "you");
    const receipt = pipelineStore.get().docs.find((d) => d.kind === "receipt" && d.parentId === inv.id);
    toast.show(`Payment recorded · ${receipt?.number ?? "receipt"} issued`, undefined, totals(inv).total);
    if (receipt) docOpener.open(receipt.id);
    setId(open.find((x) => x.id !== inv.id)?.id ?? "");
  };

  return (
    <>
      <ToolHeader tool={tool} onBack={onBack} sub="Pick the invoice that was paid. The receipt is issued and shared with the client." />
      <div className="grid max-w-[760px] gap-6">
        <Widget innerClassName="p-5 sm:p-6">
          <Block n={1} title="Which invoice was paid?" hint={open.length ? `${open.length} open` : undefined}>
            {open.length ? (
              <ul className="space-y-2">
                {open.map((d) => {
                  const on = d.id === id;
                  return (
                    <li key={d.id}><button type="button" onClick={() => setId(d.id)} aria-pressed={on}
                      className={`flex w-full items-center gap-3 rounded-[12px] border p-3.5 text-left transition-[border-color,box-shadow] ${on ? "border-foreground shadow-[0_0_0_1px_var(--foreground)]" : "border-foreground/15 hover:border-foreground/35"}`}>
                      <span className="min-w-0 flex-1">
                        <span className="type-callout block truncate font-medium">{d.number} · {d.client}</span>
                        <span className="type-footnote block truncate text-muted-foreground">{d.title}{d.due ? ` · due ${shortDate(d.due)}` : ""}{d.claim ? " · client says it's paid" : isOverdue(d, now) ? ` · ${overdueDays(d, now)}d late` : ""}</span>
                      </span>
                      <span className="type-callout shrink-0 font-semibold tabular-nums">₹{inr(totals(d).total)}</span>
                    </button></li>
                  );
                })}
              </ul>
            ) : (
              <div className="space-y-3"><Empty>No open invoices. A receipt is issued when a sent invoice is paid.</Empty><GhostBtn onClick={onMakeInvoice}><Receipt className="h-4 w-4" /> Make an invoice</GhostBtn></div>
            )}
          </Block>
          {inv && (
            <Block n={2} title="How did they pay?">
              <Chips items={payVia} value={via} onChange={setVia} />
              {inv.claim && <p className="type-footnote text-muted-foreground">{inv.contact.split(" ")[0]} said they paid{inv.claim.ref ? ` (ref ${inv.claim.ref})` : ""}. Check your bank or UPI app first.</p>}
              <div className="flex justify-end"><InkBtn onClick={record}><Check className="h-4 w-4" /> Record ₹{inr(totals(inv).total)} & issue receipt</InkBtn></div>
            </Block>
          )}
        </Widget>
        {issued.length > 0 && (
          <section>
            <h2 className="type-headline px-1">Receipts issued</h2>
            <Widget className="mt-3" innerClassName="p-1.5"><ul>{issued.map((d) => (
              <li key={d.id} className="border-b border-[var(--hairline)] last:border-0"><button type="button" onClick={() => docOpener.open(d.id)} className="flex w-full items-center gap-3 rounded-[16px] p-3 text-left hover:bg-foreground/[0.035]">
                <span className="min-w-0 flex-1"><span className="type-callout block truncate font-medium">{d.number} · {d.client}</span><span className="type-footnote block truncate text-muted-foreground">{d.title} · {ago(d.created, now)}</span></span>
                <span className="type-callout shrink-0 tabular-nums">₹{inr(totals(d).total)}</span><ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </button></li>))}</ul></Widget>
          </section>
        )}
      </div>
    </>
  );
}

/* ---------- payment reminder: nudge an unpaid invoice or an unsigned document ---------- */

function ReminderTool({ tool, onBack }: { tool: DocTool; onBack: () => void }) {
  const p = usePipeline();
  const now = useNow();
  const studio = useSession()?.workspace ?? "";
  const list = p.docs.filter((d) => openDoc(d) && !d.claim && (d.kind === "invoice" || d.needsSignature))
    .sort((a, b) => overdueDays(b, now) - overdueDays(a, now) || (a.due ?? a.created).localeCompare(b.due ?? b.created));
  const [id, setId] = useState(list[0]?.id ?? "");
  const d = list.find((x) => x.id === id);
  const [msg, setMsg] = useState(() => (d ? leeReminder(d, studio, now) : ""));
  useEffect(() => { if (d) setMsg(leeReminder(d, studio, now)); }, [d?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const last = d ? [...d.history].reverse().find((h) => h.text.startsWith("Reminder sent")) : undefined;
  const send = () => { if (d) toast.show(pipe.remind([d.id], msg)); };

  return (
    <>
      <ToolHeader tool={tool} onBack={onBack} sub="Unpaid invoices and unsigned documents, most overdue first." />
      <div className="max-w-[760px]">
        <Widget innerClassName="p-5 sm:p-6">
          <Block n={1} title="Who to remind" hint={list.length ? `${list.length} waiting` : undefined}>
            {list.length ? (
              <ul className="space-y-2">{list.map((x) => {
                const on = x.id === id, late = overdueDays(x, now);
                return (
                  <li key={x.id}><button type="button" onClick={() => setId(x.id)} aria-pressed={on}
                    className={`flex w-full items-center gap-3 rounded-[12px] border p-3.5 text-left transition-[border-color,box-shadow] ${on ? "border-foreground shadow-[0_0_0_1px_var(--foreground)]" : "border-foreground/15 hover:border-foreground/35"}`}>
                    <span className="min-w-0 flex-1">
                      <span className="type-callout block truncate font-medium">{x.number} · {x.client}</span>
                      <span className="type-footnote block truncate text-muted-foreground">{docLabel(x)} · {x.kind === "invoice" ? (late ? `${late}d overdue` : x.due ? `due ${shortDate(x.due)}` : "unpaid") : x.views ? `opened ${x.views}×, not signed` : "not opened yet"}</span>
                    </span>
                    {x.kind === "invoice" && <span className={`type-callout shrink-0 font-semibold tabular-nums ${late ? "text-destructive" : ""}`}>₹{inr(totals(x).total)}</span>}
                  </button></li>
                );
              })}</ul>
            ) : <Empty>No reminders due. Check Payment receipt for payments awaiting confirmation.</Empty>}
          </Block>
          {d && (
            <Block n={2} title="Message" hint={last ? `Last reminder ${ago(last.at, now)}` : "Written from the document; edit freely"}>
              <RewindField key={d.id} label="Reminder message" tool="reminder" maxLength={1000} rows={5} value={msg} onChange={setMsg} className={`${areaCls} resize-y`} />
              <div className="flex flex-wrap gap-2">
                <InkBtn onClick={send} disabled={!msg.trim() || !!d.claim}><Bell className="h-4 w-4" /> Send to their portal</InkBtn>
                <span className="flex-1" />
                <GhostBtn onClick={() => docOpener.open(d.id)}>Open {d.number}</GhostBtn>
              </div>
              <p className="type-footnote text-muted-foreground">{d.claim ? `${d.client} says this is paid. Confirm it instead of reminding.` : `${d.client} sees this on their portal overview until they act.`}</p>
            </Block>
          )}
        </Widget>
      </div>
    </>
  );
}
