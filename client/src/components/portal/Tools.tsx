import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  ArrowLeft, ArrowRight, BadgeCheck, Bell, Calculator, Check, ClipboardList, CornerDownLeft, Download, FileSignature, GitPullRequest,
  ListChecks, Lock, Package, Presentation, Receipt, RefreshCw, Repeat, Send, Sparkles, Wand2,
} from "lucide-react";
import { ActionPill, Groove, NestSlot, SectionHead, Segmented } from "./Widgets";
import { GhostBtn, InkBtn, Label, Modal, Options, Question, StepBody, StepRail, ToggleRow, areaCls, fieldCls } from "./Forms";
import { reveal } from "./reveal";
import { useWorkspaceData } from "@/data/workspace";
import { useSession } from "@/lib/session";
import { designOptions, docTools, type DesignOption, type DocTool, type ToolGroup } from "@/data/tools";
import { inr } from "./useCountUp";

const icons = { presentation: Presentation, signature: FileSignature, receipt: Receipt, calculator: Calculator, list: ListChecks, lock: Lock, git: GitPullRequest, badge: BadgeCheck, bell: Bell, clipboard: ClipboardList, package: Package, repeat: Repeat } as const;
const ease = [0.22, 1, 0.36, 1] as const;
const groups: ("All" | ToolGroup)[] = ["All", "Sales", "Legal", "Money", "Project"];

/* ---------- Art: a little document per tool, drawn on a 96×124 sheet ----------
 * Classes (styles.css, "Tools"): ta-l line · ta-h heading line · ta-a accent fill · ta-s accent
 * stroke · ta-k knock-out stroke (the paper colour, for ticks on accent). The accent is the tool's
 * --ti, so each sheet has one colour and the card around it stays neutral. */
const R = (x: number, y: number, w: number, h = 5, c = "ta-l") => <rect x={x} y={y} width={w} height={h} rx={Math.min(h / 2, 3)} className={c} />;
const Head = ({ w = 46 }: { w?: number }) => <>{R(11, 12, 18, 5, "ta-a")}{R(11, 21, w, 5, "ta-h")}</>;

const art: Record<string, ReactNode> = {
  proposal: <><Head />{R(11, 33, 70)}{R(11, 41, 56)}
    {[14, 22, 31, 42].map((h, i) => <rect key={i} x={14 + i * 14} y={106 - h} width={10} height={h} rx={3} className="ta-a" opacity={0.3 + i * 0.23} />)}
    <path d="M19 86 L33 77 L47 68 L63 54" className="ta-s" strokeWidth={2.2} fill="none" /><circle cx={63} cy={54} r={3.4} className="ta-a" />
    {R(11, 109, 74, 1.5)}</>,
  contract: <><Head w={52} />{R(11, 33, 74)}{R(11, 41, 66)}{R(11, 49, 70)}{R(11, 57, 44)}
    <path d="M13 94c5-13 10-13 9-3s5 5 9-4 7-3 7 2 5 2 10-4" className="ta-s" strokeWidth={2.2} fill="none" />{R(11, 101, 46, 1.5)}
    <circle cx={75} cy={95} r={12} className="ta-a" /><circle cx={75} cy={95} r={8} className="ta-k" strokeWidth={1.4} fill="none" opacity={0.7} />
    <path d="M71 95.5l3 3 5.5-6" className="ta-k" strokeWidth={2.2} fill="none" /></>,
  invoice: <><Head w={34} />{R(56, 12, 29, 5)}{R(11, 33, 40)}
    {[46, 55, 64].map((y) => <g key={y}>{R(11, y, 38)}{R(69, y, 16)}</g>)}{R(11, 75, 74, 1.5, "ta-h")}
    {R(11, 83, 22, 5, "ta-h")}<rect x={51} y={80} width={34} height={11} rx={5.5} className="ta-a" />
    {[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => ((r + c) % 2 === 0 || (r === 1 && c === 1)) && <rect key={`${r}${c}`} x={11 + c * 5.5} y={98 + r * 5.5} width={4.5} height={4.5} rx={1} className="ta-h" />))}
    {R(33, 100, 26, 4)}{R(33, 108, 18, 4)}</>,
  quote: <><Head w={40} />{R(11, 33, 64)}{R(11, 41, 50)}
    {R(11, 62, 74, 4)}{R(11, 62, 46, 4, "ta-a")}<circle cx={57} cy={64} r={6} className="ta-paper ta-s" strokeWidth={2} />
    {R(11, 74, 10, 4)}{R(75, 74, 10, 4)}
    <rect x={11} y={88} width={48} height={14} rx={7} className="ta-a" opacity={0.22} />{R(17, 93, 22, 4, "ta-a")}{R(64, 92, 21, 6, "ta-h")}</>,
  sow: <><Head w={50} />
    {[34, 49, 64, 79, 94].map((y, i) => <g key={y}>
      {i < 3 ? <><rect x={11} y={y} width={10} height={10} rx={3} className="ta-a" /><path d={`M13.5 ${y + 5}l2 2 3.5-4`} className="ta-k" strokeWidth={1.8} fill="none" /></>
        : <rect x={11.75} y={y + 0.75} width={8.5} height={8.5} rx={2.6} className="ta-o" strokeWidth={1.5} />}
      {R(26, y + 2.5, [52, 44, 58, 38, 48][i]!, 5, i < 3 ? "ta-l" : "ta-h")}</g>)}</>,
  nda: <><Head w={36} />{R(11, 33, 70, 6, "ta-h")}{R(11, 43, 50, 6, "ta-h")}{R(11, 53, 62, 6, "ta-h")}
    <path d="M40 76v-6a8 8 0 0 1 16 0v6" className="ta-s" strokeWidth={3} fill="none" />
    <rect x={33} y={75} width={30} height={24} rx={7} className="ta-a" /><circle cx={48} cy={85} r={3} className="ta-paper" /><rect x={46.75} y={86} width={2.5} height={6} rx={1.25} className="ta-paper" />
    {R(26, 106, 44, 4)}</>,
  change: <><Head w={44} />{R(11, 33, 66)}
    <path d="M22 52v50M22 60c0 16 30 8 30 24" className="ta-s" strokeWidth={2.2} fill="none" />
    <circle cx={22} cy={52} r={4.5} className="ta-a" /><circle cx={22} cy={102} r={4.5} className="ta-a" /><circle cx={52} cy={86} r={4.5} className="ta-a" />
    {R(32, 49, 30, 5)}{R(62, 83, 23, 5, "ta-h")}<rect x={54} y={99} width={31} height={10} rx={5} className="ta-a" opacity={0.25} />{R(59, 102, 15, 4, "ta-a")}</>,
  receipt: <><Head w={40} />{R(11, 33, 52)}
    <circle cx={48} cy={72} r={19} className="ta-a" opacity={0.18} /><circle cx={48} cy={72} r={15} className="ta-s" strokeWidth={2.2} fill="none" strokeDasharray="3 3.2" />
    <path d="M40 72.5l5.5 5.5 11-12" className="ta-s" strokeWidth={3.2} fill="none" />
    {R(24, 99, 48, 4)}{R(32, 107, 32, 4, "ta-h")}</>,
  reminder: <><Head w={44} />{R(11, 33, 56)}
    <path d="M36 88h24l-3.5-5V73a8.5 8.5 0 0 0-17 0v10z" className="ta-a" /><circle cx={48} cy={92.5} r={3.2} className="ta-a" />
    <path d="M30 70a16 16 0 0 1 4.5-9.5M66 70a16 16 0 0 0-4.5-9.5" className="ta-s" strokeWidth={2.2} fill="none" />
    <rect x={30} y={102} width={36} height={10} rx={5} className="ta-a" opacity={0.22} />{R(36, 105, 24, 4, "ta-a")}</>,
  brief: <><rect x={34} y={7} width={28} height={9} rx={4.5} className="ta-h" />{R(11, 23, 46, 5, "ta-h")}
    {[36, 56, 76, 96].map((y, i) => <g key={y}><circle cx={15} cy={y + 2.5} r={4} className="ta-a" opacity={i < 2 ? 1 : 0.35} />{R(24, y, [54, 46, 58, 40][i]!, 5, "ta-h")}{R(24, y + 8, [40, 34, 44, 30][i]!, 4)}</g>)}</>,
  handover: <><Head w={48} />{R(11, 33, 60)}{R(11, 41, 44)}
    <rect x={21} y={62} width={54} height={40} rx={6} className="ta-a" opacity={0.2} /><rect x={21} y={62} width={54} height={40} rx={6} className="ta-s" strokeWidth={1.8} fill="none" />
    <rect x={43} y={62} width={10} height={40} className="ta-a" /><path d="M21 74h54" className="ta-s" strokeWidth={1.8} />
    {R(11, 108, 30, 4)}<path d="M66 106.5l3 3 5-5.5" className="ta-s" strokeWidth={2.4} fill="none" /></>,
  retainer: <><Head w={50} />
    {[0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3, 4].map((c) => { const k = r * 5 + c; return <rect key={k} x={11 + c * 15} y={34 + r * 13} width={11} height={9} rx={2.5} className={k < 13 ? "ta-a" : "ta-l"} opacity={k < 13 ? 0.35 + (k % 5) * 0.15 : 1} />; }))}
    <path d="M38 104a10 10 0 1 1 3 7" className="ta-s" strokeWidth={2.2} fill="none" /><path d="M36 99.5l2 4.5 4.5-2" className="ta-s" strokeWidth={2.2} fill="none" />
    {R(56, 98, 29, 5, "ta-h")}{R(56, 106, 20, 4)}</>,
};

/** A sheet of paper with the tool's drawing on it. */
export function ToolPaper({ id, className = "", style }: { id: string; className?: string; style?: CSSProperties }) {
  return (
    <div className={`tool-paper ${className}`} style={style}>
      <svg viewBox="0 0 96 124" className="h-full w-full" aria-hidden>{art[id] ?? art["proposal"]}</svg>
    </div>
  );
}

/** Four-point sparkle, the one magic mark on this page (filled, round tips). */
const SPARK = "M12 1.5c.7 5.6 3.4 9.1 9 10.5-5.6 1.4-8.3 4.9-9 10.5-.7-5.6-3.4-9.1-9-10.5 5.6-1.4 8.3-4.9 9-10.5z";
function Spark({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <svg viewBox="0 0 24 24" aria-hidden className={`tool-spark ${className}`} style={style}><path d={SPARK} /></svg>;
}

/** Sparkles placed around the paper: [left %, top %, size px, delay s, burst x, burst y]. */
const sparks: [number, number, number, number, number, number][] = [
  [60, 14, 20, 0, 34, -26], [68, 50, 11, 1.1, 40, 8], [18, 22, 13, 0.6, -36, -18], [24, 72, 9, 1.8, -30, 22], [55, 80, 8, 0.9, 18, 30],
];

/** A dashed ring that turns slowly, carrying one or two accent "moons". */
function Orbit({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 200 200" className={`tool-orbit ${className}`}>
      <ellipse cx="100" cy="100" rx="96" ry="96" />
      <circle cx="100" cy="4" r="4" className="tool-moon" /><circle cx="17" cy="148" r="2.5" className="tool-moon" opacity={0.55} />
    </svg>
  );
}

/** The stage: a recessed panel with a dot field, a slow orbit line, a back sheet and the paper. */
function Stage({ id, size = "card" }: { id: string; size?: "card" | "hero" }) {
  return (
    <div className={`tool-stage tool-stage-${size}`}>
      <Orbit />
      <div className="tool-art">
        <span aria-hidden className="tool-paper tool-paper-back" />
        <ToolPaper id={id} />
        <span aria-hidden className="tool-ring" />
      </div>
      {sparks.map(([x, y, s, d, bx, by], k) => (
        <Spark key={k} style={{ left: `${x}%`, top: `${y}%`, width: s, height: s, animationDelay: `${d}s`, "--bx": `${bx}px`, "--by": `${by}px` } as CSSProperties} />
      ))}
    </div>
  );
}

function ToolCard({ t, i, onGenerate }: { t: DocTool; i: number; onGenerate: () => void }) {
  const [casting, setCasting] = useState(false);
  const still = useReducedMotion();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // The generate button "casts" first: the paper pops, a ring opens and the sparkles fly out, then the wizard opens.
  const cast = () => {
    if (casting) return;
    if (still) return onGenerate();
    setCasting(true);
    timer.current = setTimeout(() => { setCasting(false); onGenerate(); }, 420);
  };
  return (
    <motion.article {...reveal(i)} className={`tool-spell tc-${t.tint} nest-card glass cursor-pointer bg-glass-strong ${casting ? "is-casting" : ""}`}>
      <div className="p-pad">
        <div className="flex items-center gap-2">
          <p className="type-caption text-muted-foreground">{t.group}</p>
          {t.popular && <span className="tool-popular type-footnote inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium"><Sparkles className="h-3 w-3" /> Popular</span>}
        </div>
        <h3 className="type-headline mt-1.5">{t.name}</h3>
        <p className="type-subhead mt-1 line-clamp-2 min-h-[2.8em] text-muted-foreground">{t.desc}</p>
      </div>
      <Groove />
      <NestSlot className="relative p-0!">
        <div onClick={cast} className="cursor-pointer rounded-[inherit]"><Stage id={t.id} /></div>
        <div className="absolute bottom-3 right-3">
          <ActionPill label="Generate" onClick={cast} icon={<Wand2 className="h-4 w-4" />} className="tool-cta" />
        </div>
      </NestSlot>
    </motion.article>
  );
}

const heroSparks: [number, number, number, number][] = [[80, 12, 20, 0], [86, 56, 11, 1.1], [10, 20, 13, 0.6], [16, 76, 9, 1.8], [68, 86, 8, 0.9], [44, 8, 7, 1.4]];

/** Top card: describe the document or pick a popular one; Enter opens the best match. */
function Hero({ q, setQ, best, onPick }: { q: string; setQ: (v: string) => void; best: DocTool | undefined; onPick: (t: DocTool) => void }) {
  const popular = docTools.filter((t) => t.popular);
  return (
    <motion.section {...reveal(0)} className="tool-hero nest-card glass cursor-pointer bg-glass-strong md:flex-row!">
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-5 p-pad md:py-8 md:pl-8">
        <div>
          <p className="type-caption flex items-center gap-1.5 text-muted-foreground"><Sparkles className="h-3.5 w-3.5" /> Generate</p>
          <h2 className="type-title-2 mt-2">What are we making today?</h2>
          <p className="type-subhead mt-1.5 max-w-[52ch] text-muted-foreground">Name the document. Lee fills it from your client and project, you check it and send it.</p>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); if (best) onPick(best); }} className="tool-spellbar flex h-12 items-center gap-2 rounded-full pl-4 pr-1.5">
          <Wand2 className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="An invoice, a contract, an NDA…" aria-label="Search tools"
            className="type-subhead w-full min-w-0 bg-transparent text-foreground outline-none placeholder:text-muted-foreground" />
          {q && best && <span className="type-footnote hidden shrink-0 items-center gap-1 text-muted-foreground sm:inline-flex"><CornerDownLeft className="h-3.5 w-3.5" /> {best.name}</span>}
          <button type="submit" disabled={!best} aria-label={best ? `Generate ${best.name}` : "No match"}
            className="tool-shine relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-ink text-ink-foreground transition-opacity disabled:opacity-40">
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
        <div className="flex flex-wrap items-center gap-2">
          <span className="type-footnote text-muted-foreground">Popular</span>
          {popular.map((t) => (
            <button key={t.id} type="button" onClick={() => onPick(t)} className={`tc-${t.tint} capsule type-footnote inline-flex h-8 items-center gap-1.5 px-3 font-medium transition-transform active:scale-95`}>
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[var(--ti)]" />{t.name}
            </button>
          ))}
        </div>
      </div>
      <div className="hidden md:flex md:w-[44%] md:max-w-[460px]">
       <div className="nest-slot pl-0!">
        <div className="nest relative p-0!">
          <div className="tool-stage tool-stage-hero">
            <Orbit />
            <Orbit className="tool-orbit-2" />
            <div className="tool-fan">
              {popular.map((t, k) => <ToolPaper key={t.id} id={t.id} className={`tc-${t.tint} tool-fan-${k}`} />)}
            </div>
            {heroSparks.map(([x, y, s, d], k) => <Spark key={k} style={{ left: `${x}%`, top: `${y}%`, width: s, height: s, animationDelay: `${d}s` }} />)}
          </div>
        </div>
       </div>
      </div>
    </motion.section>
  );
}

export function ToolsPage({ top }: { top: React.ReactNode }) {
  const [group, setGroup] = useState<(typeof groups)[number]>("All");
  const [q, setQ] = useState("");
  const [active, setActive] = useState<DocTool | null>(null);
  const recentDocs = useWorkspaceData().tools.recent;
  const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const match = (t: DocTool) => words.every((w) => `${t.name} ${t.desc} ${t.keywords ?? ""}`.toLowerCase().includes(w));
  const list = useMemo(() => docTools.filter((t) => (group === "All" || t.group === group) && match(t)), [group, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const best = words.length ? docTools.find((t) => t.name.toLowerCase().startsWith(words[0]!)) ?? docTools.find(match) : undefined;
  return (
    <>
      {top}
      <SectionHead eyebrow="Document studio" title="Tools" sub="Proposals, contracts, invoices and more. Five short steps, then send it in one go." />

      <Hero q={q} setQ={setQ} best={best} onPick={setActive} />

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <Segmented id="tools" value={group} onChange={setGroup} items={groups.map((g) => ({ id: g, label: g }))} />
        <p className="type-footnote text-muted-foreground">{list.length} {list.length === 1 ? "tool" : "tools"}{q && ` for “${q}”`}</p>
      </div>

      <div key={group} className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-g sm:grid-cols-2 xl:grid-cols-3">
        {list.map((t, i) => <ToolCard key={t.id} t={t} i={i} onGenerate={() => setActive(t)} />)}
      </div>
      {list.length === 0 && <p className="type-subhead mt-10 text-center text-muted-foreground">No tool matches “{q}”.</p>}

      {recentDocs.length > 0 && <section className="mt-12">
        <h2 className="type-headline px-1">Recently generated</h2>
        <ul className="mt-3 flex flex-col gap-2">
          {recentDocs.map((d, i) => {
            const t = docTools.find((x) => x.name === d.tool);
            return (
              <motion.li key={d.id} {...reveal(i)} className="glass glass-thin flex min-w-0 items-center gap-3 rounded-[20px] p-3 pr-4">
                <ToolPaper id={t?.id ?? "proposal"} className={`tool-thumb tc-${t?.tint ?? "lilac"}`} />
                <div className="min-w-0 flex-1"><p className="type-callout truncate font-medium">{d.title}</p><p className="type-footnote truncate text-muted-foreground">{d.tool} · {d.client} · {d.when}</p></div>
                <span className={`type-footnote shrink-0 rounded-full px-2.5 py-1 font-medium ${d.status === "Accepted" ? "capsule-done" : "capsule text-muted-foreground"}`}>{d.status}</span>
              </motion.li>
            );
          })}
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
