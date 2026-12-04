import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, BadgeCheck, Bell, Calculator, Check, ClipboardList, Download, FileSignature, GitPullRequest,
  ListChecks, Lock, Package, Presentation, Receipt, RefreshCw, Repeat, Search, Send, Sparkles, Wand2, X,
} from "lucide-react";
import { Layer } from "./Widgets";
import { designOptions, docTools, recentDocs, toolClients, toolProjects, type DesignOption, type DocTool, type ToolGroup } from "@/data/tools";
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
    <motion.article layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ delay: Math.min(i, 8) * 0.025, duration: 0.25 }}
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
  const list = useMemo(() => docTools.filter((t) => (group === "All" || t.group === group) && (t.name + t.desc).toLowerCase().includes(q.toLowerCase())), [group, q]);
  return (
    <>
      <div className="sticky-top">{top}</div>
      <header className="mt-4 flex flex-col gap-1">
        <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Document studio</p>
        <h1 className="text-[24px] font-semibold tracking-[-0.02em] sm:text-[28px]">Tools</h1>
        <p className="text-[13px] text-muted-foreground">Create any document you need with a client — proposals, contracts, invoices and more — then send it in one go.</p>
      </header>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-3 sm:flex sm:items-center sm:justify-between">
        <div className="capsule flex w-full gap-1 overflow-x-auto rounded-full p-1 [scrollbar-width:none] sm:w-auto">
          {groups.map((g) => (
            <button key={g} onClick={() => setGroup(g)} className={`relative shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-colors ${group === g ? "text-ink-foreground" : "text-muted-foreground hover:text-foreground"}`}>
              {group === g && <motion.span layoutId="tool-tab" className="ink-ball absolute inset-0 rounded-full" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span className="relative">{g}</span>
            </button>
          ))}
        </div>
        <label className="capsule flex h-10 items-center gap-2 rounded-full px-3.5 text-muted-foreground sm:w-64">
          <Search className="h-4 w-4 shrink-0" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tools" className="w-full min-w-0 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground" />
        </label>
      </div>

      <motion.div layout className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <AnimatePresence initial={false}>
          {list.map((t, i) => <ToolCard key={t.id} t={t} i={i} onGenerate={() => setActive(t)} />)}
        </AnimatePresence>
      </motion.div>
      {list.length === 0 && <p className="mt-10 text-center text-[13px] text-muted-foreground">No tool matches "{q}".</p>}

      <section className="mt-10">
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
      </section>

      <AnimatePresence>{active && <Wizard key={active.id} tool={active} onClose={() => setActive(null)} />}</AnimatePresence>
    </>
  );
}

const steps = ["Design", "Overview", "Client", "Project", "Details"] as const;

function Wizard({ tool, onClose }: { tool: DocTool; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [design, setDesign] = useState<DesignOption["id"]>("studio");
  const [title, setTitle] = useState(`${tool.name} for website redesign`);
  const [overview, setOverview] = useState("");
  const [clientId, setClientId] = useState("c1");
  const [projectId, setProjectId] = useState("p1");
  const [amount, setAmount] = useState("60000");
  const [due, setDue] = useState("2026-12-20");
  const [notes, setNotes] = useState("");
  const [gst, setGst] = useState(true);
  const [phase, setPhase] = useState<"form" | "gen" | "done">("form");
  const [version, setVersion] = useState(1);
  const [sent, setSent] = useState(false);
  const [writing, setWriting] = useState(false);
  const client = toolClients.find((c) => c.id === clientId)!;
  const projects = toolProjects.filter((p) => p.clientId === clientId);
  const project = toolProjects.find((p) => p.id === projectId) ?? projects[0];

  useEffect(() => { if (!projects.some((p) => p.id === projectId) && projects[0]) { setProjectId(projects[0].id); setAmount(String(projects[0].budget)); } }, [clientId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [onClose]);

  const generate = () => { setPhase("gen"); setSent(false); setTimeout(() => setPhase("done"), 2600); };
  const aiWrite = () => { setWriting(true); setTimeout(() => { setOverview(`We will ${tool.id === "invoice" ? "bill" : "deliver"} the ${project?.name.toLowerCase() ?? "project"} for ${client.company} in clear milestones, with two rounds of revisions included and weekly updates in the client portal.`); setWriting(false); }, 1100); };
  const total = Number(amount || 0) * (gst ? 1.18 : 1);

  const download = () => {
    const html = `<!doctype html><meta charset="utf-8"><title>${title}</title><body style="font-family:-apple-system,Helvetica,sans-serif;max-width:640px;margin:48px auto;color:#222"><p style="color:#888;font-size:12px">${tool.name.toUpperCase()} · v${version}</p><h1>${title}</h1><p>For <b>${client.name}</b>, ${client.company}<br>Project: ${project?.name}</p><p>${overview || "Overview to be added."}</p><p>Amount: ₹${inr(Number(amount || 0))}${gst ? ` + 18% GST = <b>₹${inr(Math.round(total))}</b>` : ""}<br>Due: ${due}</p><p>${notes}</p><p style="color:#888;font-size:12px">From Arjun Studio</p></body>`;
    const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `${tool.name} - ${client.company}.html`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  return (
    <Layer onClose={onClose}>
    <motion.div className="modal-scrim fixed inset-0 z-[85] flex items-end justify-center p-0 sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div role="dialog" aria-modal="true" aria-label={`${tool.name} generator`} onClick={(e) => e.stopPropagation()} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={{ duration: 0.28, ease }}
        className={`modal-card tc-${tool.tint} relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[32px] sm:max-h-[min(88dvh,860px)] sm:max-w-[640px] sm:rounded-[34px]`}>
        <div aria-hidden className="tool-card pointer-events-none absolute inset-x-0 top-0 h-44 rounded-none opacity-90 [box-shadow:none] [mask-image:linear-gradient(to_bottom,#000_35%,transparent)]" />
        <div className="relative flex items-start justify-between gap-3 px-5 pt-5 sm:px-7 sm:pt-6">
          <div className="min-w-0">
            <p className="text-ti text-[11.5px] font-medium uppercase tracking-[0.06em]">{tool.name} generator</p>
            <h2 className="mt-0.5 truncate text-[18px] tracking-[-0.02em]">{phase === "done" ? (sent ? "Sent" : "Ready to send") : phase === "gen" ? "Writing your document" : steps[step]}</h2>
          </div>
          <button onClick={onClose} aria-label="Close" className="capsule grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground"><X className="h-4 w-4" /></button>
        </div>

        {phase === "form" && (
          <div className="relative mt-4 flex gap-1.5 px-5 sm:px-7">
            {steps.map((s, i) => (
              <button key={s} onClick={() => setStep(i)} className="flex-1 text-left">
                <span className="capsule block h-1.5 overflow-hidden rounded-full"><motion.span className="bg-success block h-full rounded-full" animate={{ width: i <= step ? "100%" : "0%" }} transition={{ duration: 0.35, ease }} /></span>
                <span className={`mt-1.5 hidden text-[11px] sm:block ${i === step ? "text-foreground" : "text-muted-foreground"}`}>{i + 1}. {s}</span>
              </button>
            ))}
          </div>
        )}

        <div className="relative min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-5 [scrollbar-width:none] sm:px-7">
          <AnimatePresence mode="wait" initial={false}>
            {phase === "form" && (
              <motion.div key={step} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2, ease }}>
                {step === 0 && (
                  <div className="grid grid-cols-3 gap-3">
                    {designOptions.map((d) => (
                      <button key={d.id} onClick={() => setDesign(d.id)} className={`group rounded-[22px] p-2 text-left transition-transform hover:-translate-y-0.5 ${design === d.id ? "glass ring-2 ring-primary/50" : "capsule"}`}>
                        <DesignThumb id={d.id} />
                        <p className="mt-2 px-1 text-[13px] font-medium">{d.name}</p>
                        <p className="px-1 pb-1 text-[11px] leading-snug text-muted-foreground">{d.note}</p>
                      </button>
                    ))}
                  </div>
                )}
                {step === 1 && (
                  <div className="flex flex-col gap-3">
                    <Field label="Title"><input value={title} onChange={(e) => setTitle(e.target.value)} className="input-capsule" /></Field>
                    <Field label="Overview" action={<button onClick={aiWrite} className="tool-shine capsule text-ti relative inline-flex items-center gap-1 overflow-hidden rounded-full px-2.5 py-1 text-[11.5px] font-medium"><Sparkles className="h-3 w-3" /> {writing ? <span className="dot-typing"><span /><span /><span /></span> : "Write for me"}</button>}>
                      <textarea value={overview} onChange={(e) => setOverview(e.target.value)} rows={4} placeholder="What is this document about? A line or two is enough." className="input-capsule resize-none rounded-[20px] py-3" />
                    </Field>
                  </div>
                )}
                {step === 2 && (
                  <div className="flex flex-col gap-2">
                    {toolClients.map((c) => (
                      <button key={c.id} onClick={() => setClientId(c.id)} className={`flex items-center gap-3 rounded-full p-2 pr-4 text-left transition-colors ${clientId === c.id ? "glass" : "capsule"}`}>
                        <span className="metal grid h-9 w-9 shrink-0 place-items-center rounded-full text-[13px] font-semibold">{c.name[0]}</span>
                        <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{c.name} · {c.company}</span><span className="block truncate text-[12px] text-muted-foreground">{c.email}</span></span>
                        <Tick on={clientId === c.id} />
                      </button>
                    ))}
                  </div>
                )}
                {step === 3 && (
                  <div className="flex flex-col gap-2">
                    {projects.map((p) => (
                      <button key={p.id} onClick={() => { setProjectId(p.id); setAmount(String(p.budget)); }} className={`flex items-center gap-3 rounded-full p-2 pr-4 text-left ${projectId === p.id ? "glass" : "capsule"}`}>
                        <span className="metal grid h-9 w-9 shrink-0 place-items-center rounded-full"><Package className="h-4 w-4 text-primary" /></span>
                        <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{p.name}</span><span className="block text-[12px] text-muted-foreground">₹{inr(p.budget)} · due {p.due}</span></span>
                        <Tick on={projectId === p.id} />
                      </button>
                    ))}
                    <p className="px-2 pt-1 text-[12px] text-muted-foreground">Showing projects for {client.company}.</p>
                  </div>
                )}
                {step === 4 && (
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Amount (₹)"><input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} className="input-capsule" /></Field>
                    <Field label="Due date"><input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="input-capsule" /></Field>
                    <button onClick={() => setGst((v) => !v)} className="capsule col-span-2 flex items-center justify-between rounded-full px-4 py-2.5 text-[13px]">
                      Add 18% GST <span className={`relative h-6 w-10 rounded-full transition-colors ${gst ? "bg-success" : "bg-muted"}`}><motion.span layout className={`absolute top-0.5 h-5 w-5 rounded-full bg-background shadow-soft ${gst ? "right-0.5" : "left-0.5"}`} /></span>
                    </button>
                    <div className="col-span-2"><Field label="Anything else?"><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Payment terms, revisions, special notes…" className="input-capsule resize-none rounded-[20px] py-3" /></Field></div>
                  </div>
                )}
              </motion.div>
            )}

            {phase === "gen" && (
              <motion.div key="gen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center py-8 text-center">
                <div className="gen-dots">{Array.from({ length: 60 }).map((_, i) => <span key={i} style={{ animationDelay: `${((i % 12) + Math.floor(i / 12)) * 0.07}s` }} />)}</div>
                <GenSteps />
              </motion.div>
            )}

            {phase === "done" && (
              <motion.div key={`done-${version}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease }}>
                <Preview design={design} tool={tool} title={title} client={client.name} company={client.company} project={project?.name ?? ""} overview={overview} amount={Number(amount || 0)} total={total} gst={gst} due={due} version={version} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="relative flex items-center gap-2 px-5 pb-5 sm:px-7 sm:pb-6">
          {phase === "form" && (
            <>
              <button onClick={() => (step ? setStep(step - 1) : onClose())} className="capsule flex h-11 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium"><ArrowLeft className="h-4 w-4" /> {step ? "Back" : "Cancel"}</button>
              <span className="flex-1" />
              {step < steps.length - 1
                ? <button onClick={() => setStep(step + 1)} className="ink-ball flex h-11 items-center gap-1.5 rounded-full px-5 text-[13px] font-medium text-ink-foreground">Next <ArrowRight className="h-4 w-4" /></button>
                : <button onClick={generate} className="tool-shine tool-shine-loop bg-success relative flex h-11 items-center gap-1.5 overflow-hidden rounded-full px-5 text-[13px] font-medium text-primary-foreground"><Sparkles className="h-4 w-4" /> Generate</button>}
            </>
          )}
          {phase === "gen" && <p className="w-full text-center text-[12px] text-muted-foreground">This takes a few seconds</p>}
          {phase === "done" && (
            <>
              <button onClick={() => { setVersion((v) => v + 1); generate(); }} className="capsule flex h-11 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium"><RefreshCw className="h-4 w-4" /> <span className="hidden min-[400px]:inline">Regenerate</span></button>
              <button onClick={download} className="capsule flex h-11 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium"><Download className="h-4 w-4" /> <span className="hidden min-[400px]:inline">Download</span></button>
              <span className="flex-1" />
              <button onClick={() => setSent(true)} disabled={sent} className={`relative flex h-11 items-center gap-1.5 overflow-hidden rounded-full px-5 text-[13px] font-medium ${sent ? "bg-success text-primary-foreground" : "tool-shine ink-ball text-ink-foreground"}`}>
                {sent ? <><Check className="h-4 w-4" strokeWidth={3} /> Sent to {client.name.split(" ")[0]}</> : <><Send className="h-4 w-4" /> Send to client</>}
              </button>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
    </Layer>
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

function Field({ label, action, children }: { label: string; action?: React.ReactNode; children: React.ReactNode }) {
  return <label className="flex flex-col gap-1.5"><span className="flex items-center justify-between px-1 text-[12px] text-muted-foreground">{label}{action}</span>{children}</label>;
}
function Tick({ on }: { on: boolean }) {
  return <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full transition-colors ${on ? "bg-success text-primary-foreground" : "capsule"}`}>{on && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>;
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

function Preview(p: { design: DesignOption["id"]; tool: DocTool; title: string; client: string; company: string; project: string; overview: string; amount: number; total: number; gst: boolean; due: string; version: number }) {
  const dueTxt = new Date(p.due).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  return (
    <div className="overflow-hidden rounded-[22px] bg-background shadow-soft select-text">
      {p.design === "bold" && <div className="bg-ink px-5 py-5 text-ink-foreground"><p className="text-[11px] uppercase tracking-[0.08em] opacity-70">{p.tool.name} · v{p.version}</p><h3 className="mt-1 text-[20px]">{p.title}</h3></div>}
      {p.design === "studio" && <div className="h-3 bg-[var(--tc)]" />}
      <div className="p-5">
        {p.design !== "bold" && <><p className="text-ti text-[11px] font-medium uppercase tracking-[0.08em]">{p.tool.name} · v{p.version}</p><h3 className="mt-1 text-[18px]">{p.title}</h3></>}
        <div className="mt-4 grid grid-cols-2 gap-3 text-[12.5px]">
          <div><p className="text-muted-foreground">Prepared for</p><p className="font-medium">{p.client}</p><p className="text-muted-foreground">{p.company}</p></div>
          <div className="text-right"><p className="text-muted-foreground">From</p><p className="font-medium">Arjun Studio</p><p className="text-muted-foreground">Due {dueTxt}</p></div>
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
