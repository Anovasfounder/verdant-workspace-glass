import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import { useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Flame, Globe, Hand, Instagram, Linkedin, Plus, Search, Snowflake, Sun, Users, X, Briefcase } from "lucide-react";
import { Layer } from "./Widgets";
import { leadsSeed, nextStage, pipelineValue, prevStage, qualities, sources, stages, type Lead, type LeadQuality, type LeadSource } from "@/data/leads";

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

function Segmented<T extends string>({ value, onChange, items, id }: { value: T; onChange: (v: T) => void; items: { id: T; label: ReactNode }[]; id: string }) {
  return (
    <div className="glass glass-thin flex w-full gap-1 overflow-x-auto rounded-full p-1 [scrollbar-width:none] sm:w-auto">
      {items.map((it) => (
        <button key={it.id} onClick={() => onChange(it.id)} className="relative h-9 shrink-0 rounded-full px-4 text-[12.5px] font-medium text-foreground/70 transition-colors hover:text-foreground">
          {value === it.id && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-full bg-ink" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
          <span className={`relative flex items-center gap-1.5 ${value === it.id ? "text-ink-foreground" : ""}`}>{it.label}</span>
        </button>
      ))}
    </div>
  );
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
          <div key={s.id} className="flex flex-col items-center gap-2">
            <div className="flex h-24 w-full items-end">
              <motion.div initial={{ height: 0 }} animate={{ height: `${(bars[i]! / max) * 100}%` }} transition={{ delay: 0.1 + i * 0.07, duration: 0.7, ease }}
                className={`w-full min-h-3 rounded-[14px] shadow-[inset_0_1px_0_rgb(255_255_255/0.7),inset_0_-2px_6px_rgb(0_0_0/0.06)] ${i === 3 ? "bg-progress" : "bg-foreground/[0.07]"}`} />
            </div>
            <span className="text-[11px] text-muted-foreground">{s.label} · <b className="text-foreground">{bars[i]}</b></span>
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
              <motion.span className="absolute inset-y-0 left-0 rounded-full bg-primary/12" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ delay: 0.15 + i * 0.05, duration: 0.7, ease }} />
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
    <motion.div layout layoutId={lead.id} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ type: "spring", stiffness: 380, damping: 32 }} className="relative">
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
        <div className="mt-3 flex items-center gap-1.5">
          <span className={`${qTag[lead.quality]} flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium`}><QI className="h-3 w-3" />{lead.quality}</span>
          <span className="capsule flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px]"><Icon className="h-3 w-3" />{lead.source}</span>
          <b className="ml-auto text-[13px] font-semibold">{short(lead.value)}</b>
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

function Chips<T extends string>({ items, value, onChange, render }: { items: T[]; value: T; onChange: (v: T) => void; render?: (v: T) => ReactNode }) {
  return <div className="flex flex-wrap gap-1.5">{items.map((v) => (
    <button type="button" key={v} onClick={() => onChange(v)} className={`h-8 rounded-full px-3 text-[12px] font-medium capitalize transition-all ${value === v ? "bg-ink text-ink-foreground" : "capsule"}`}>{render ? render(v) : v}</button>
  ))}</div>;
}

function AddLead({ onAdd, onClose }: { onAdd: (l: Lead) => void; onClose: () => void }) {
  const [f, setF] = useState({ name: "", company: "", need: "", value: "", source: "LinkedIn" as LeadSource, quality: "warm" as LeadQuality, next: "" });
  const ok = f.name.trim() && f.value;
  const field = (k: "name" | "company" | "need" | "value" | "next", label: string, ph: string) => (
    <label className="flex flex-col gap-1.5"><span className="text-[11.5px] text-muted-foreground">{label}</span>
      <input value={f[k]} inputMode={k === "value" ? "numeric" : undefined} onChange={(e) => setF({ ...f, [k]: k === "value" ? e.target.value.replace(/\D/g, "") : e.target.value })} placeholder={ph} className="input-capsule h-11 rounded-full px-4 text-[13px] outline-hidden" /></label>
  );
  return (
    <Sheet title="Add a lead" onClose={onClose}>
      <form className="mt-5 flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (!ok) return; onAdd({ id: `l${Date.now()}`, name: f.name.trim(), company: f.company.trim() || "—", need: f.need.trim() || "New enquiry", value: Number(f.value), source: f.source, quality: f.quality, stage: "new", next: f.next.trim() || "First reply", added: "Just now" }); }}>
        {field("name", "Name", "Ravi Menon")}{field("company", "Company", "Menon Realty")}{field("need", "What they need", "Website redesign")}{field("value", "Expected value (₹)", "50000")}
        <div className="flex flex-col gap-1.5"><span className="text-[11.5px] text-muted-foreground">Where did they come from?</span><Chips items={sources} value={f.source} onChange={(v) => setF({ ...f, source: v })} /></div>
        <div className="flex flex-col gap-1.5"><span className="text-[11.5px] text-muted-foreground">How likely to buy?</span><Chips items={["hot", "warm", "cold"] as LeadQuality[]} value={f.quality} onChange={(v) => setF({ ...f, quality: v })} /></div>
        {field("next", "Next step", "Discovery call Friday")}
        <button disabled={!ok} className="mt-2 h-12 rounded-full bg-ink text-[13.5px] font-medium text-ink-foreground transition-opacity disabled:opacity-40">Add to pipeline</button>
      </form>
    </Sheet>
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
      <p className="mt-5 text-[12px] font-medium">Progress {lead.stage === "lost" && <span className="tag tag-peach ml-1 rounded-full px-2 py-0.5 text-[10.5px]">Archived</span>}</p>
      <div className="mt-2 grid grid-cols-4 gap-1.5">
        {stages.map((s, i) => (
          <button key={s.id} onClick={() => onChange({ ...lead, stage: s.id })} className="flex flex-col items-center gap-1.5">
            <span className={`h-2 w-full rounded-full transition-colors ${i <= idx ? "bg-progress" : "bg-muted"}`} />
            <span className={`text-[11px] ${i === idx ? "font-semibold" : "text-muted-foreground"}`}>{s.label}</span>
          </button>
        ))}
      </div>
      <p className="mt-5 text-[12px] font-medium">Quality</p>
      <div className="mt-2"><Chips items={["hot", "warm", "cold"] as LeadQuality[]} value={lead.quality} onChange={(q) => onChange({ ...lead, quality: q })} /></div>
      <p className="mt-5 text-[12px] font-medium">Source</p>
      <div className="mt-2"><Chips items={sources} value={lead.source} onChange={(s) => onChange({ ...lead, source: s })} /></div>
      <p className="mt-5 text-[12px] font-medium">Notes</p>
      <textarea value={lead.note ?? ""} onChange={(e) => onChange({ ...lead, note: e.target.value })} placeholder="Budget, timeline, what they liked…" className="input-capsule mt-2 min-h-24 rounded-[20px] p-3.5 text-[13px] outline-hidden" />
      <div className="mt-auto flex gap-2 pt-5">
        <button onClick={() => onChange({ ...lead, stage: lead.stage === "lost" ? "new" : "lost" })} className="gloss-btn h-11 flex-1 rounded-full text-[12.5px] font-medium">{lead.stage === "lost" ? "Restore" : "Archive"}</button>
        <button onClick={() => onChange({ ...lead, stage: nextStage(lead.stage) })} disabled={lead.stage === "won" || lead.stage === "lost"} className="h-11 flex-1 rounded-full bg-ink text-[12.5px] font-medium text-ink-foreground disabled:opacity-40">Move ahead</button>
      </div>
    </Sheet>
  );
}

/* ---------- Page ---------- */
export function LeadsPage({ top }: { top: ReactNode }) {
  const [leads, setLeads] = useState<Lead[]>(leadsSeed);
  const [q, setQ] = useState<LeadQuality | "all">("all");
  const [src, setSrc] = useState<LeadSource | null>(null);
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [tip, setTip] = useState(true);

  const shown = useMemo(() => leads.filter((l) => (q === "all" || l.quality === q) && (!src || l.source === src) && (`${l.name} ${l.company} ${l.need}`.toLowerCase().includes(search.toLowerCase()))), [leads, q, src, search]);
  const move = (id: string, dir: 1 | -1) => setLeads((ls) => ls.map((l) => (l.id === id ? { ...l, stage: dir === 1 ? nextStage(l.stage) : prevStage(l.stage) } : l)));
  const open = leads.find((l) => l.id === openId);
  const archived = leads.filter((l) => l.stage === "lost").length;

  return (
    <>
      <div className="sticky-top flex justify-end">{top}</div>
      <div className="mt-4"><h1 className="text-[22px] font-semibold tracking-tight">Leads</h1><p className="text-[12.5px] text-muted-foreground">Every enquiry, from first hello to won deal.</p></div>

      <AnimatePresence>{tip && (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0, marginTop: 0 }} className="capsule mt-4 flex items-center gap-3 rounded-full py-1.5 pl-1.5 pr-2">
          <span className="anim-nudge gloss-btn grid h-8 w-8 shrink-0 place-items-center rounded-full"><Hand className="h-4 w-4" /></span>
          <p className="min-w-0 flex-1 text-[12px] text-muted-foreground"><b className="text-foreground">Swipe a card right</b> to move it ahead, left to step back. Tap it for details.</p>
          <button onClick={() => setTip(false)} aria-label="Dismiss tip" className="grid h-7 w-7 shrink-0 place-items-center rounded-full hover:bg-muted"><X className="h-3.5 w-3.5" /></button>
        </motion.div>
      )}</AnimatePresence>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <PipelineCard leads={leads} />
        <SourcesCard leads={leads} active={src} onPick={setSrc} />
        <QualityStack leads={leads} active={q} onPick={setQ} />
      </div>

      <div className="mt-8 flex flex-col gap-3 md:flex-row md:items-center">
        <Segmented id="q" value={q} onChange={setQ} items={[{ id: "all", label: `All · ${leads.length}` }, ...qualities.map((x) => { const I = qIcon[x.id]; return { id: x.id, label: <><I className="h-3.5 w-3.5" />{x.label}</> }; })]} />
        <label className="input-capsule flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full px-4 md:max-w-xs"><Search className="h-4 w-4 shrink-0 text-muted-foreground" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search leads" className="w-full min-w-0 bg-transparent text-[13px] outline-hidden" /></label>
        <motion.button whileTap={{ scale: 0.95 }} onClick={() => setAdding(true)} className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-ink px-5 text-[13px] font-medium text-ink-foreground md:ml-auto"><Plus className="h-4 w-4" /> Add lead</motion.button>
      </div>

      <div className="-mx-4 mt-5 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:px-0">
        <div className="grid min-w-[880px] grid-cols-4 gap-3">
          {stages.map((s, i) => {
            const col = shown.filter((l) => l.stage === s.id);
            return (
              <section key={s.id} className="glass-thin pill-glass flex flex-col gap-2.5 rounded-[28px] p-2.5">
                <header className="flex items-center gap-2 px-2 pt-1">
                  <span className={`h-2 w-2 rounded-full ${i === 3 ? "bg-primary" : "bg-foreground/30"}`} />
                  <p className="text-[13px] font-semibold">{s.label}</p>
                  <span className="capsule rounded-full px-2 py-0.5 text-[10.5px]">{col.length}</span>
                  <span className="ml-auto text-[11.5px] text-muted-foreground">{short(col.reduce((a, l) => a + l.value, 0))}</span>
                </header>
                <AnimatePresence mode="popLayout">
                  {col.map((l) => <LeadCard key={l.id} lead={l} onMove={move} onOpen={() => setOpenId(l.id)} />)}
                </AnimatePresence>
                {!col.length && <p className="rounded-[20px] border border-dashed border-foreground/10 px-3 py-6 text-center text-[11.5px] text-muted-foreground">Nothing here yet</p>}
              </section>
            );
          })}
        </div>
      </div>
      {archived > 0 && <p className="mt-3 text-[11.5px] text-muted-foreground">{archived} archived lead{archived > 1 ? "s" : ""} hidden from the board.</p>}

      <AnimatePresence>
        {adding && <AddLead key="add" onClose={() => setAdding(false)} onAdd={(l) => { setLeads((ls) => [l, ...ls]); setAdding(false); }} />}
        {open && <LeadDetail key="detail" lead={open} onClose={() => setOpenId(null)} onChange={(n) => setLeads((ls) => ls.map((l) => (l.id === n.id ? n : l)))} />}
      </AnimatePresence>
    </>
  );
}
