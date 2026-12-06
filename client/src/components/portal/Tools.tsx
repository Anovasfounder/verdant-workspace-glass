import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, BadgeCheck, Bell, Calculator, Check, ClipboardList, Download, FileSignature, GitPullRequest,
  ListChecks, Lock, Package, Presentation, Receipt, RefreshCw, Repeat, Search, Send, Sparkles, Wand2,
} from "lucide-react";
import { SectionHead, Segmented } from "./Widgets";
import { GhostBtn, InkBtn, Label, Modal, Options, Question, StepBody, StepRail, ToggleRow, areaCls, fieldCls } from "./Forms";
import { useWorkspaceData } from "@/data/workspace";
import { useSession } from "@/lib/session";
import { designOptions, docTools, type DesignOption, type DocTool, type ToolGroup } from "@/data/tools";
import { inr } from "./useCountUp";

const icons = { presentation: Presentation, signature: FileSignature, receipt: Receipt, calculator: Calculator, list: ListChecks, lock: Lock, git: GitPullRequest, badge: BadgeCheck, bell: Bell, clipboard: ClipboardList, package: Package, repeat: Repeat } as const;
const ease = [0.22, 1, 0.36, 1] as const;
const groups: ("All" | ToolGroup)[] = ["All", "Sales", "Legal", "Money", "Project"];

function Stars() {
  return (
    <div aria-hidden className="pointer-events-none absolute right-16 top-4 text-background">
      <Sparkles className="twinkle absolute h-4 w-4" />
      <Sparkles className="twinkle absolute left-8 top-6 h-2.5 w-2.5 [animation-delay:0.8s]" />
      <span className="twinkle absolute -left-6 top-3 h-1 w-1 rounded-full bg-background [animation-delay:1.4s]" />
      <span className="twinkle absolute left-3 top-10 h-1 w-1 rounded-full bg-background [animation-delay:0.4s]" />
    </div>
  );
}

function ToolCard({ t, i, onGenerate }: { t: DocTool; i: number; onGenerate: () => void }) {
  const Icon = icons[t.icon as keyof typeof icons] ?? Sparkles;
  return (
    <motion.article layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ delay: Math.min(i, 8) * 0.025, duration: 0.25 }}
      whileHover={{ y: -3 }} className={`tool-card tc-${t.tint} group flex min-h-[176px] flex-col overflow-hidden rounded-[26px] p-5`}>
      <Stars />
      <div className="flex items-start justify-between">
        <Icon className="text-ti h-6 w-6" strokeWidth={1.8} />
        <button onClick={onGenerate} className="tool-shine capsule text-ti relative overflow-hidden rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-transform hover:scale-[1.04] active:scale-95">Generate</button>
      </div>
      <h3 className="text-ti mt-4 text-[16px] font-semibold tracking-[-0.015em]">{t.name}{t.popular && <span className="ml-2 align-middle text-[10.5px] font-medium text-muted-foreground">· Popular</span>}</h3>
      <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">{t.desc}</p>
    </motion.article>
  );
}

export function ToolsPage({ top }: { top: React.ReactNode }) {
  const [group, setGroup] = useState<(typeof groups)[number]>("All");
  const [q, setQ] = useState("");
  const [active, setActive] = useState<DocTool | null>(null);
  const recentDocs = useWorkspaceData().tools.recent;
  const list = useMemo(() => docTools.filter((t) => (group === "All" || t.group === group) && (t.name + t.desc).toLowerCase().includes(q.toLowerCase())), [group, q]);
  return (
    <>
      {top}
      <SectionHead eyebrow="Document studio" title="Tools" sub="Proposals, contracts, invoices and more. Fill five short steps, then send it in one go." />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:flex sm:items-center sm:justify-between">
        <Segmented id="tools" value={group} onChange={setGroup} items={groups.map((g) => ({ id: g, label: g }))} />
        <label className="capsule flex h-10 items-center gap-2 rounded-full px-3.5 text-muted-foreground sm:w-64">
          <Search className="h-4 w-4 shrink-0" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tools" className="w-full min-w-0 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground" />
        </label>
      </div>

      <motion.div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <AnimatePresence initial={false}>
          {list.map((t, i) => <ToolCard key={t.id} t={t} i={i} onGenerate={() => setActive(t)} />)}
        </AnimatePresence>
      </motion.div>
      {list.length === 0 && <p className="mt-10 text-center text-[13px] text-muted-foreground">No tool matches "{q}".</p>}

      {recentDocs.length > 0 && <section className="mt-10">
        <h2 className="px-1 text-[15px]">Recently generated</h2>
        <ul className="mt-3 flex flex-col gap-2">
          {recentDocs.map((d) => (
            <li key={d.id} className="glass glass-thin flex min-w-0 items-center gap-3 rounded-full p-2 pr-4">
              <span className="metal grid h-9 w-9 shrink-0 place-items-center rounded-full"><Wand2 className="h-4 w-4 text-primary" /></span>
              <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-medium">{d.title}</p><p className="truncate text-[12px] text-muted-foreground">{d.tool} · {d.client} · {d.when}</p></div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${d.status === "Accepted" ? "capsule-done" : "capsule text-muted-foreground"}`}>{d.status}</span>
            </li>
          ))}
        </ul>
      </section>}

      <AnimatePresence>{active && <Wizard key={active.id} tool={active} onClose={() => setActive(null)} />}</AnimatePresence>
    </>
  );
}

const steps = ["Design", "Overview", "Client", "Project", "Details"] as const;

function Wizard({ tool, onClose }: { tool: DocTool; onClose: () => void }) {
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
  const client = toolClients.find((c) => c.id === clientId) ?? { id: "", name: "", company: "", email: "" };
  const projects = toolProjects.filter((p) => p.clientId === clientId);
  const project = toolProjects.find((p) => p.id === projectId) ?? projects[0];

  useEffect(() => { if (!projects.some((p) => p.id === projectId) && projects[0]) { setProjectId(projects[0].id); setAmount(String(projects[0].budget)); } }, [clientId]); // eslint-disable-line react-hooks/exhaustive-deps

  const generate = () => { setPhase("gen"); setSent(false); setTimeout(() => setPhase("done"), 2600); };
  const aiWrite = () => { setWriting(true); setTimeout(() => { setOverview(`We will ${tool.id === "invoice" ? "bill" : "deliver"} the ${project?.name.toLowerCase() ?? "project"} for ${client.company} in clear milestones, with two rounds of revisions included and weekly updates in the client portal.`); setWriting(false); }, 1100); };
  const total = Number(amount || 0) * (gst ? 1.18 : 1);

  const download = () => {
    const html = `<!doctype html><meta charset="utf-8"><title>${title}</title><body style="font-family:-apple-system,Helvetica,sans-serif;max-width:640px;margin:48px auto;color:#222"><p style="color:#888;font-size:12px">${tool.name.toUpperCase()} · v${version}</p><h1>${title}</h1><p>For <b>${client.name}</b>, ${client.company}<br>Project: ${project?.name}</p><p>${overview || "Overview to be added."}</p><p>Amount: ₹${inr(Number(amount || 0))}${gst ? ` + 18% GST = <b>₹${inr(Math.round(total))}</b>` : ""}<br>Due: ${due}</p><p>${notes}</p>${studio ? `<p style="color:#888;font-size:12px">From ${studio}</p>` : ""}</body>`;
    const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `${tool.name} - ${client.company}.html`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  const Icon = icons[tool.icon as keyof typeof icons] ?? Sparkles;
  const question = [
    { title: "Pick a look", sub: "You can switch it after the first draft." },
    { title: `What is this ${tool.name.toLowerCase()} about?`, sub: "A title and a line or two. Lee can write it for you." },
    { title: "Who is it for?", sub: "We fill in their name, company and email." },
    { title: "Which project?", sub: `Showing projects for ${client.company}.` },
    { title: "Amount and due date", sub: "Add GST and any notes for the client." },
  ][step]!;
  const heading = phase === "done" ? (sent ? "Sent" : "Ready to send") : phase === "gen" ? "Writing your document" : `${tool.name} generator`;

  return (
    <Modal label={`${tool.name} generator`} title={heading} sub={phase === "form" ? tool.name : `${client.company} · ${project?.name ?? ""}`} icon={<Icon />} onClose={onClose} size="md"
      footer={
        phase === "form" ? (
          <>
            <GhostBtn onClick={() => (step ? setStep(step - 1) : onClose())}>{step ? <><ArrowLeft className="h-4 w-4" /> Back</> : "Cancel"}</GhostBtn>
            <span className="flex-1" />
            {step < steps.length - 1
              ? <InkBtn onClick={() => setStep(step + 1)}>Next <ArrowRight className="h-4 w-4" /></InkBtn>
              : <InkBtn onClick={generate}><Sparkles className="h-4 w-4" /> Generate</InkBtn>}
          </>
        ) : phase === "gen" ? (
          <p className="type-footnote w-full text-center text-muted-foreground">This takes a few seconds</p>
        ) : (
          <>
            <GhostBtn label="Regenerate" onClick={() => { setVersion((v) => v + 1); generate(); }}><RefreshCw className="h-4 w-4" /> <span className="hidden min-[400px]:inline">Regenerate</span></GhostBtn>
            <GhostBtn label="Download" onClick={download}><Download className="h-4 w-4" /> <span className="hidden min-[400px]:inline">Download</span></GhostBtn>
            <span className="flex-1" />
            <InkBtn onClick={() => setSent(true)} disabled={sent}>{sent ? <><Check className="h-4 w-4" strokeWidth={3} /> Sent to {client.name.split(" ")[0]}</> : <><Send className="h-4 w-4" /> Send to client</>}</InkBtn>
          </>
        )
      }>
      {phase === "form" && <StepRail steps={[...steps]} at={step} onPick={setStep} />}
      {phase === "form" && (
        <StepBody k={step}>
          <Question title={question.title} sub={question.sub} />
          {step === 0 && (
            <div role="group" aria-label="Design" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {designOptions.map((d) => {
                const on = design === d.id;
                return (
                  <button key={d.id} type="button" onClick={() => setDesign(d.id)} aria-pressed={on}
                    className={`rounded-[12px] border p-2 text-left transition-[border-color,box-shadow] duration-150 ${on ? "border-foreground shadow-[0_0_0_1px_var(--foreground)]" : "border-foreground/15 bg-surface shadow-[0_1px_2px_oklch(0.2_0_0/0.04)] hover:border-foreground/35 dark:bg-foreground/[0.04]"}`}>
                    <DesignThumb id={d.id} />
                    <span className="type-callout mt-2 block px-1 font-semibold">{d.name}</span>
                    <span className="type-footnote block px-1 pb-1 text-muted-foreground">{d.note}</span>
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
          {step === 2 && (
            <Options cols={2} value={clientId} onChange={setClientId}
              items={toolClients.map((c) => ({ id: c.id, label: c.name, hint: `${c.company} · ${c.email}`, icon: <span className="type-callout font-semibold">{c.name[0]}</span> }))} />
          )}
          {step === 3 && (
            <Options cols={2} value={projectId} onChange={(id) => { setProjectId(id); const p = projects.find((x) => x.id === id); if (p) setAmount(String(p.budget)); }}
              items={projects.map((p) => ({ id: p.id, label: p.name, hint: `₹${inr(p.budget)} · due ${p.due}`, icon: <Package /> }))} />
          )}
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
        </StepBody>
      )}
      {phase === "gen" && (
        <motion.div key="gen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center py-8 text-center">
          <div className="gen-dots">{Array.from({ length: 60 }).map((_, i) => <span key={i} style={{ animationDelay: `${((i % 12) + Math.floor(i / 12)) * 0.07}s` }} />)}</div>
          <GenSteps />
        </motion.div>
      )}
      {phase === "done" && (
        <motion.div key={`done-${version}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease }}>
          <Preview design={design} studio={studio} tool={tool} title={title} client={client.name} company={client.company} project={project?.name ?? ""} overview={overview} amount={Number(amount || 0)} total={total} gst={gst} due={due} version={version} />
        </motion.div>
      )}
    </Modal>
  );
}

function GenSteps() {
  const lines = ["Reading the project", "Drafting the content", "Checking amounts and dates", "Applying your design"];
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((v) => Math.min(v + 1, lines.length - 1)), 620); return () => clearInterval(t); }, [lines.length]);
  return (
    <ul className="mt-7 flex flex-col gap-1.5 text-[13px]">
      {lines.map((l, k) => (
        <li key={l} className={`flex items-center justify-center gap-2 transition-colors ${k < i ? "text-foreground" : k === i ? "text-foreground" : "text-muted-foreground/50"}`}>
          {k < i ? <Check className="h-3.5 w-3.5 text-primary" strokeWidth={3} /> : k === i ? <span className="dot-typing text-primary"><span /><span /><span /></span> : <span className="h-1 w-1 rounded-full bg-current" />} {l}
        </li>
      ))}
    </ul>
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
