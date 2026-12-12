import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, BadgeCheck, Bell, Calculator, Check, ChevronRight, ClipboardList, Download, FileSignature, GitPullRequest,
  ListChecks, Lock, Package, Presentation, Receipt, RefreshCw, Repeat, Search, Send, Sparkles,
} from "lucide-react";
import { SectionHead, Segmented, Widget } from "./Widgets";
import { GhostBtn, InkBtn, Label, Options, Question, StepRail, ToggleRow, areaCls, fieldCls } from "./Forms";
import { reveal, tabSwap } from "./reveal";
import { useWorkspaceData } from "@/data/workspace";
import { useSession } from "@/lib/session";
import { designOptions, docTools, type DesignOption, type DocTool, type ToolGroup } from "@/data/tools";
import { inr } from "./useCountUp";

/* ---------- Tools (DESIGN_SYSTEM.md §7c) ----------
 * Deliberately quiet: one list of documents (a small line icon, name, one line), and the
 * generator opens in place on the page, never in a popup. No drawings, sparkles or accent fills. */

const icons = { presentation: Presentation, signature: FileSignature, receipt: Receipt, calculator: Calculator, list: ListChecks, lock: Lock, git: GitPullRequest, badge: BadgeCheck, bell: Bell, clipboard: ClipboardList, package: Package, repeat: Repeat } as const;
const iconFor = (t?: DocTool) => icons[(t?.icon ?? "") as keyof typeof icons] ?? Sparkles;
const groups: ("All" | ToolGroup)[] = ["All", "Sales", "Legal", "Money", "Project"];

function ToolIcon({ t }: { t?: DocTool | undefined }) {
  const Icon = iconFor(t);
  return <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-muted text-foreground/75 [&_svg]:h-[18px] [&_svg]:w-[18px]"><Icon /></span>;
}

export function ToolsPage({ top }: { top: React.ReactNode }) {
  const [group, setGroup] = useState<(typeof groups)[number]>("All");
  const [q, setQ] = useState("");
  const [active, setActive] = useState<DocTool | null>(null);
  const recentDocs = useWorkspaceData().tools.recent;
  const anchor = useRef<HTMLDivElement>(null);
  const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const match = (t: DocTool) => words.every((w) => `${t.name} ${t.desc} ${t.keywords ?? ""}`.toLowerCase().includes(w));
  const list = useMemo(() => docTools.filter((t) => (group === "All" || t.group === group) && match(t)), [group, q]); // eslint-disable-line react-hooks/exhaustive-deps
  // Opening or leaving a tool swaps the page body; bring its top into view.
  useEffect(() => { anchor.current?.scrollIntoView({ block: "start", behavior: "smooth" }); }, [active]);

  return (
    <>
      {top}
      <div ref={anchor} className="scroll-mt-6" />
      <AnimatePresence mode="wait" initial={false}>
        {active ? (
          <motion.div key={active.id} {...tabSwap}>
            <Generator tool={active} onBack={() => setActive(null)} />
          </motion.div>
        ) : (
          <motion.div key="list" {...tabSwap}>
            <SectionHead eyebrow="Document studio" title="Tools" sub="Pick a document, fill in five short steps, then send it." />

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <label className="form-field flex h-11 min-w-0 flex-1 items-center gap-2.5 px-3.5 sm:max-w-[360px]">
                <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search documents" aria-label="Search documents"
                  onKeyDown={(e) => { if (e.key === "Enter" && list[0]) setActive(list[0]); }}
                  className="type-subhead w-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground" />
              </label>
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
                        <span className="type-footnote hidden shrink-0 text-muted-foreground sm:block">{t.group}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                      </button>
                    </motion.li>
                  ))}
                </ul>
              ) : <p className="type-subhead px-4 py-10 text-center text-muted-foreground">No document matches “{q}”.</p>}
            </Widget>

            {recentDocs.length > 0 && <section className="mt-10">
              <h2 className="type-headline px-1">Recently generated</h2>
              <Widget className="mt-3" innerClassName="p-1.5">
                <ul>
                  {recentDocs.map((d, i) => (
                    <motion.li key={d.id} {...reveal(i)} className="flex min-w-0 items-center gap-3 border-b border-[var(--hairline)] p-3 last:border-0">
                      <ToolIcon t={docTools.find((x) => x.name === d.tool)} />
                      <div className="min-w-0 flex-1"><p className="type-callout truncate font-medium">{d.title}</p><p className="type-footnote truncate text-muted-foreground">{d.tool} · {d.client} · {d.when}</p></div>
                      <span className={`type-footnote shrink-0 rounded-full px-2.5 py-1 font-medium ${d.status === "Accepted" ? "capsule-done" : "capsule text-muted-foreground"}`}>{d.status}</span>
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

const steps = ["Design", "Overview", "Client", "Project", "Details"] as const;

/** Vertical list of steps beside the form (desktop). Done steps can be revisited. */
function StepList({ at, onPick }: { at: number; onPick: (i: number) => void }) {
  return (
    <ol className="hidden flex-col gap-1 lg:flex">
      {steps.map((s, i) => {
        const done = i < at, now = i === at;
        return (
          <li key={s}>
            <button type="button" disabled={i > at} onClick={() => onPick(i)} aria-current={now ? "step" : undefined}
              className={`flex h-10 w-full items-center gap-3 rounded-[10px] px-2.5 text-left transition-colors disabled:cursor-default ${now ? "bg-foreground/[0.05]" : done ? "hover:bg-foreground/[0.035]" : ""}`}>
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold ${now ? "bg-ink text-ink-foreground" : done ? "bg-foreground/10 text-foreground" : "border border-foreground/15 text-muted-foreground"}`}>
                {done ? <Check className="h-3 w-3" strokeWidth={3} /> : i + 1}
              </span>
              <span className={`type-callout ${now ? "font-semibold" : done ? "" : "text-muted-foreground"}`}>{s}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function Generator({ tool, onBack }: { tool: DocTool; onBack: () => void }) {
  const [step, setStep] = useState(0);
  const [design, setDesign] = useState<DesignOption["id"]>("studio");
  const { clients: toolClients, projects: toolProjects } = useWorkspaceData().tools;
  const studio = useSession()?.workspace ?? "";
  const firstProject = toolProjects.find((p) => p.clientId === toolClients[0]?.id);
  const [title, setTitle] = useState(firstProject ? `${tool.name} for ${firstProject.name.toLowerCase()}` : tool.name);
  const [overview, setOverview] = useState("");
  const [clientId, setClientId] = useState(toolClients[0]?.id ?? "");
  const [projectId, setProjectId] = useState(firstProject?.id ?? "");
  const [amount, setAmount] = useState(firstProject ? String(firstProject.budget) : "");
  const [due, setDue] = useState("");
  const [notes, setNotes] = useState("");
  const [gst, setGst] = useState(true);
  const [phase, setPhase] = useState<"form" | "gen" | "done">("form");
  const [version, setVersion] = useState(1);
  const [sent, setSent] = useState(false);
  const [writing, setWriting] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (f: () => void, ms: number) => { timers.current.push(setTimeout(f, ms)); };
  const client = toolClients.find((c) => c.id === clientId) ?? { id: "", name: "", company: "", email: "" };
  const projects = toolProjects.filter((p) => p.clientId === clientId);
  const project = toolProjects.find((p) => p.id === projectId) ?? projects[0];

  useEffect(() => { if (!projects.some((p) => p.id === projectId) && projects[0]) { setProjectId(projects[0].id); setAmount(String(projects[0].budget)); } }, [clientId]); // eslint-disable-line react-hooks/exhaustive-deps

  const generate = () => { setPhase("gen"); setSent(false); later(() => setPhase("done"), 1800); };
  const aiWrite = () => { setWriting(true); later(() => { setOverview(`We will ${tool.id === "invoice" ? "bill" : "deliver"} the ${project?.name.toLowerCase() ?? "project"} for ${client.company} in clear milestones, with two rounds of revisions included and weekly updates in the client portal.`); setWriting(false); }, 1100); };
  const total = Number(amount || 0) * (gst ? 1.18 : 1);

  const download = () => {
    const html = `<!doctype html><meta charset="utf-8"><title>${title}</title><body style="font-family:-apple-system,Helvetica,sans-serif;max-width:640px;margin:48px auto;color:#222"><p style="color:#888;font-size:12px">${tool.name.toUpperCase()} · v${version}</p><h1>${title}</h1><p>For <b>${client.name}</b>, ${client.company}<br>Project: ${project?.name}</p><p>${overview || "Overview to be added."}</p><p>Amount: ₹${inr(Number(amount || 0))}${gst ? ` + 18% GST = <b>₹${inr(Math.round(total))}</b>` : ""}<br>Due: ${due}</p><p>${notes}</p>${studio ? `<p style="color:#888;font-size:12px">From ${studio}</p>` : ""}</body>`;
    const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `${tool.name} - ${client.company}.html`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  const question = [
    { title: "Pick a look", sub: "You can switch it after the first draft." },
    { title: `What is this ${tool.name.toLowerCase()} about?`, sub: "A title and a line or two. Lee can write it for you." },
    { title: "Who is it for?", sub: "We fill in their name, company and email." },
    { title: "Which project?", sub: client.company ? `Showing projects for ${client.company}.` : "Pick a client first." },
    { title: "Amount and due date", sub: "Add GST and any notes for the client." },
  ][step]!;
  const empty = (text: string) => <p className="type-subhead rounded-[14px] border border-dashed border-foreground/15 px-4 py-6 text-center text-muted-foreground">{text}</p>;

  return (
    <>
      <button type="button" onClick={onBack} className="type-callout -ml-1 mb-4 inline-flex h-9 items-center gap-1.5 rounded-full px-2 text-muted-foreground transition-colors hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> All tools
      </button>
      <header className="mb-6 flex items-center gap-3.5">
        <ToolIcon t={tool} />
        <div className="min-w-0">
          <h1 className="type-title-2 truncate">{tool.name}</h1>
          <p className="type-subhead truncate text-muted-foreground">{phase === "form" ? tool.desc : `${client.company} · ${project?.name ?? ""}`}</p>
        </div>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-10">
        {phase === "form" ? <StepList at={step} onPick={setStep} /> : <div className="hidden lg:block" />}

        <Widget innerClassName="p-5 sm:p-7" className="max-w-[760px]">
          {phase === "form" && <>
            <div className="lg:hidden"><StepRail steps={[...steps]} at={step} onPick={setStep} /></div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={step} {...tabSwap}>
                <Question title={question.title} sub={question.sub} />
                {step === 0 && (
                  <div role="group" aria-label="Design" className="grid grid-cols-3 gap-2.5">
                    {designOptions.map((d) => {
                      const on = design === d.id;
                      return (
                        <button key={d.id} type="button" onClick={() => setDesign(d.id)} aria-pressed={on}
                          className={`tc-${tool.tint} rounded-[12px] border p-2 text-left transition-[border-color,box-shadow] duration-150 ${on ? "border-foreground shadow-[0_0_0_1px_var(--foreground)]" : "border-foreground/15 hover:border-foreground/35"}`}>
                          <DesignThumb id={d.id} />
                          <span className="type-callout mt-2 block px-1 font-semibold">{d.name}</span>
                          <span className="type-footnote hidden px-1 pb-1 text-muted-foreground sm:block">{d.note}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {step === 1 && (
                  <div className="space-y-6">
                    <Label label="Title"><input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && setStep(2)} className={fieldCls} /></Label>
                    <div>
                      <Label label="Overview" hint="Optional"><textarea value={overview} onChange={(e) => setOverview(e.target.value)} rows={4} placeholder="What is this document about? A line or two is enough." className={areaCls} /></Label>
                      <div className="mt-2.5"><GhostBtn onClick={aiWrite}><Sparkles className="h-4 w-4" /> {writing ? <span className="dot-typing"><span /><span /><span /></span> : "Write it for me"}</GhostBtn></div>
                    </div>
                  </div>
                )}
                {step === 2 && (toolClients.length
                  ? <Options cols={2} value={clientId} onChange={setClientId}
                      items={toolClients.map((c) => ({ id: c.id, label: c.name, hint: `${c.company} · ${c.email}`, icon: <span className="type-callout font-semibold">{c.name[0]}</span> }))} />
                  : empty("No clients yet. Add one in Clients and it shows up here."))}
                {step === 3 && (projects.length
                  ? <Options cols={2} value={projectId} onChange={(id) => { setProjectId(id); const p = projects.find((x) => x.id === id); if (p) setAmount(String(p.budget)); }}
                      items={projects.map((p) => ({ id: p.id, label: p.name, hint: `₹${inr(p.budget)} · due ${p.due}`, icon: <Package /> }))} />
                  : empty(client.company ? `No projects for ${client.company} yet.` : "No projects yet."))}
                {step === 4 && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
                      <Label label="Amount" hint="₹"><input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} className={fieldCls} /></Label>
                      <Label label="Due date"><input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={fieldCls} /></Label>
                    </div>
                    <ToggleRow label="Add 18% GST" hint={gst ? `Total ₹${inr(Math.round(total))}` : "Amount is final"} on={gst} onChange={setGst} />
                    <Label label="Anything else?" hint="Optional"><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Payment terms, revisions, special notes…" className={areaCls} /></Label>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
            <div className="mt-8 flex items-center gap-2 border-t border-[var(--hairline)] pt-5">
              <GhostBtn onClick={() => (step ? setStep(step - 1) : onBack())}>{step ? <><ArrowLeft className="h-4 w-4" /> Back</> : "Cancel"}</GhostBtn>
              <span className="flex-1" />
              {step < steps.length - 1
                ? <InkBtn onClick={() => setStep(step + 1)}>Next <ArrowRight className="h-4 w-4" /></InkBtn>
                : <InkBtn onClick={generate}>Generate</InkBtn>}
            </div>
          </>}

          {phase === "gen" && (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <span className="dot-typing text-foreground/60"><span /><span /><span /></span>
              <p className="type-callout font-medium">Writing your {tool.name.toLowerCase()}</p>
              <p className="type-footnote text-muted-foreground">This takes a few seconds</p>
            </div>
          )}

          {phase === "done" && <>
            <div className={`tc-${tool.tint}`}>
              <Preview design={design} studio={studio} tool={tool} title={title} client={client.name} company={client.company} project={project?.name ?? ""} overview={overview} amount={Number(amount || 0)} total={total} gst={gst} due={due} version={version} />
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[var(--hairline)] pt-5">
              <GhostBtn label="Edit details" onClick={() => { setPhase("form"); setStep(1); }}><ArrowLeft className="h-4 w-4" /> <span className="hidden min-[400px]:inline">Edit</span></GhostBtn>
              <GhostBtn label="Regenerate" onClick={() => { setVersion((v) => v + 1); generate(); }}><RefreshCw className="h-4 w-4" /> <span className="hidden min-[400px]:inline">Regenerate</span></GhostBtn>
              <GhostBtn label="Download" onClick={download}><Download className="h-4 w-4" /> <span className="hidden min-[400px]:inline">Download</span></GhostBtn>
              <span className="flex-1" />
              <InkBtn onClick={() => setSent(true)} disabled={sent}>{sent ? <><Check className="h-4 w-4" strokeWidth={3} /> Sent to {client.name.split(" ")[0]}</> : <><Send className="h-4 w-4" /> Send to client</>}</InkBtn>
            </div>
          </>}
        </Widget>
      </div>
    </>
  );
}

function DesignThumb({ id }: { id: DesignOption["id"] }) {
  return (
    <div className="relative aspect-[3/4] overflow-hidden rounded-[14px] bg-background shadow-soft">
      {id === "bold" && <div className="h-[34%] bg-ink" />}
      {id === "studio" && <div className="h-[18%] bg-[var(--tc)]" />}
      <div className="space-y-1.5 p-2.5">
        <div className={`h-2 rounded-full ${id === "bold" ? "-mt-6 w-3/4 bg-background" : "w-2/3 bg-foreground/70"}`} />
        <div className="h-1 w-full rounded-full bg-muted" /><div className="h-1 w-5/6 rounded-full bg-muted" /><div className="h-1 w-4/6 rounded-full bg-muted" />
        <div className="pt-1" /><div className="h-1 w-full rounded-full bg-muted" /><div className="h-1 w-3/6 rounded-full bg-muted" />
        <div className={`ml-auto mt-2 h-2 w-1/3 rounded-full ${id === "minimal" ? "bg-foreground/40" : "bg-primary"}`} />
      </div>
    </div>
  );
}

function Preview(p: { design: DesignOption["id"]; tool: DocTool; title: string; client: string; company: string; project: string; studio: string; overview: string; amount: number; total: number; gst: boolean; due: string; version: number }) {
  const dueTxt = new Date(p.due).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  return (
    <div className="overflow-hidden rounded-[22px] bg-background shadow-soft select-text">
      {p.design === "bold" && <div className="bg-ink px-5 py-5 text-ink-foreground"><p className="text-[11px] uppercase tracking-[0.08em] opacity-70">{p.tool.name} · v{p.version}</p><h3 className="mt-1 text-[20px]">{p.title}</h3></div>}
      {p.design === "studio" && <div className="h-3 bg-[var(--tc)]" />}
      <div className="p-5">
        {p.design !== "bold" && <><p className="text-ti text-[11px] font-medium uppercase tracking-[0.08em]">{p.tool.name} · v{p.version}</p><h3 className="mt-1 text-[18px]">{p.title}</h3></>}
        <div className="mt-4 grid grid-cols-2 gap-3 text-[12.5px]">
          <div><p className="text-muted-foreground">Prepared for</p><p className="font-medium">{p.client}</p><p className="text-muted-foreground">{p.company}</p></div>
          <div className="text-right"><p className="text-muted-foreground">From</p><p className="font-medium">{p.studio || "Your studio"}</p><p className="text-muted-foreground">Due {dueTxt}</p></div>
        </div>
        <p className="mt-4 text-[13px] leading-relaxed text-foreground/80">{p.overview || `This ${p.tool.name.toLowerCase()} covers the ${p.project.toLowerCase()} for ${p.company}, with milestones, two revision rounds and weekly updates in your client portal.`}</p>
        <div className="mt-4 rounded-[16px] bg-muted/60 p-3 text-[12.5px]">
          <div className="flex justify-between"><span>{p.project}</span><span>₹{inr(p.amount)}</span></div>
          {p.gst && <div className="mt-1 flex justify-between text-muted-foreground"><span>GST 18%</span><span>₹{inr(Math.round(p.amount * 0.18))}</span></div>}
          <div className="mt-2 flex justify-between border-t border-background pt-2 text-[14px] font-semibold"><span>Total</span><span className="display-num">₹{inr(Math.round(p.total))}</span></div>
        </div>
      </div>
    </div>
  );
}
