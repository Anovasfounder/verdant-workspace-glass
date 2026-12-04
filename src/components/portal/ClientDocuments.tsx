import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { Check, Cloud, Download, Eye, FileSignature, FileText, Image as ImageIcon, PenLine, Receipt, Search, X } from "lucide-react";
import { Layer } from "./Widgets";
import { clientDocs, type ClientDoc, type DocKind } from "@/data/documents";
import { inr } from "./useCountUp";

const ease = [0.22, 1, 0.36, 1] as const;
const spring = { type: "spring", stiffness: 380, damping: 32 } as const;
type Filter = "all" | "waiting" | "proposal" | "contract" | "file";
const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "All" }, { id: "waiting", label: "Waiting for you" }, { id: "proposal", label: "Proposals" }, { id: "contract", label: "Contracts" }, { id: "file", label: "Other files" },
];
const kindIcon: Record<DocKind, typeof FileText> = { proposal: FileText, contract: FileSignature, invoice: Receipt, file: ImageIcon };
const match = (d: ClientDoc, f: Filter) => f === "all" || (f === "waiting" ? d.status === "waiting" : f === "file" ? d.kind === "file" || d.kind === "invoice" && d.status !== "waiting" : d.kind === f);

export function DocumentsPage({ top, freelancer }: { top: React.ReactNode; freelancer: string }) {
  const [docs, setDocs] = useState(clientDocs);
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<ClientDoc | null>(null);
  const list = useMemo(() => docs.filter((d) => match(d, filter) && d.name.toLowerCase().includes(q.toLowerCase())), [docs, filter, q]);
  const count = (f: Filter) => docs.filter((d) => match(d, f)).length;
  const accept = (id: string) => setDocs((l) => l.map((d) => (d.id === id ? { ...d, status: "accepted" } : d)));

  return (
    <>
      <div className="flex flex-col-reverse gap-4">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, ease }}>
          <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-muted-foreground">Shared by {freelancer}</p>
          <h1 className="mt-1 text-[26px] sm:text-[30px]">Documents</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">{count("waiting")} waiting for you · {docs.length} in total</p>
        </motion.div>
        <div className="sticky-top">{top}</div>
      </div>

      <div className="mt-7 grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-6 lg:grid-cols-4">
        <Folder i={0} tone="green" title="Waiting for you" meta={`${count("waiting")} files · needs action`} active={filter === "waiting"} onClick={() => setFilter("waiting")}
          badge={<span className="chip-glass hidden whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium text-ink-foreground sm:inline">Updated 1d</span>}
          left={<div className="flex -space-x-1.5"><Avatar l="A" /><Avatar l="Y" /></div>} papers="docs" />
        <Folder i={1} tone="silver" title="Proposals" meta={`${count("proposal")} file · accepted`} active={filter === "proposal"} onClick={() => setFilter("proposal")}
          badge={<span className="capsule px-2.5 py-1 text-[11px] font-semibold">v1 · Accepted</span>} left={<Zipper />} />
        <Folder i={2} tone="sky" title="Contracts" meta={`${count("contract")} file · version 2`} active={filter === "contract"} onClick={() => setFilter("contract")}
          center={<Cloud className="h-8 w-8 text-[oklch(0.55_0.1_240)]" strokeWidth={1.6} />} papers="sheet" />
        <Folder i={3} tone="peach" title="Other files" meta={`${count("file")} files · brand & designs`} active={filter === "file"} onClick={() => setFilter("file")}
          badge={<span className="chip-glass rounded-full px-2 py-0.5 text-[11px] font-medium text-ink-foreground">v2.1</span>} center={<span className="text-[40px] font-semibold leading-none text-ink-foreground/70">a</span>} papers="cards" />
      </div>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="capsule flex max-w-full gap-1 overflow-x-auto p-1 [scrollbar-width:none]">
          {filters.map((f) => (
            <button key={f.id} onClick={() => setFilter(f.id)} className={`relative h-8 shrink-0 rounded-full px-3.5 text-[12.5px] font-medium transition-colors ${filter === f.id ? "text-ink-foreground" : "text-muted-foreground hover:text-foreground"}`}>
              {filter === f.id && <motion.span layoutId="doc-filter" transition={spring} className="ink-ball absolute inset-0 rounded-full" />}
              <span className="relative">{f.label}{f.id === "waiting" && count("waiting") > 0 && <span className="notif-badge relative ml-1.5 inline-grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px]">{count("waiting")}</span>}</span>
            </button>
          ))}
        </div>
        <label className="capsule flex h-10 items-center gap-2 px-4 sm:w-64">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search documents" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground" />
        </label>
      </div>

      <motion.ul layout className="mt-4 flex flex-col gap-2.5">
        <AnimatePresence initial={false} mode="popLayout">
          {list.map((d, i) => <DocRow key={d.id} d={d} i={i} onOpen={() => setOpen(d)} />)}
        </AnimatePresence>
        {list.length === 0 && <li className="glass rounded-[28px] py-12 text-center text-[13px] text-muted-foreground">Nothing here yet.</li>}
      </motion.ul>

      <AnimatePresence>{open && <ReviewSheet d={docs.find((x) => x.id === open.id) ?? open} onClose={() => setOpen(null)} onAccept={accept} />}</AnimatePresence>
    </>
  );
}

function Avatar({ l }: { l: string }) {
  return <span className="chip-glass grid h-7 w-7 place-items-center rounded-full text-[11px] font-semibold text-ink-foreground">{l}</span>;
}
function Zipper() {
  return (
    <div className="flex flex-col items-center gap-[3px]">
      <span className="metal h-5 w-3 rounded-full" />
      {Array.from({ length: 7 }).map((_, i) => <span key={i} className="h-[2px] w-3 rounded-full bg-muted-foreground/40" />)}
    </div>
  );
}

function Folder({ i, tone, title, meta, active, onClick, badge, left, center, papers }: {
  i: number; tone: "green" | "silver" | "sky" | "peach"; title: string; meta: string; active: boolean; onClick: () => void;
  badge?: React.ReactNode; left?: React.ReactNode; center?: React.ReactNode; papers?: "docs" | "sheet" | "cards";
}) {
  return (
    <motion.button onClick={onClick} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03, duration: 0.3, ease }}
      whileHover="hover" whileTap={{ scale: 0.97 }}
      className={`group flex flex-col items-center rounded-[28px] p-3 pb-4 text-center transition-colors sm:p-4 ${active ? "bg-foreground/[0.045]" : "hover:bg-foreground/[0.03]"}`}>
      <div className="relative aspect-[1.35] w-full max-w-[260px]">
        <div className={`folder-back-${tone} absolute bottom-[8%] left-[4%] top-[6%] w-[40%] rounded-t-[16px]`} />
        <div className={`folder-back-${tone} absolute inset-x-[4%] bottom-[8%] top-[14%] rounded-[18px]`} />
        {papers === "docs" && [0, 1].map((k) => (
          <motion.div key={k} variants={{ hover: { y: -14 - k * 4, rotate: k ? 8 : -6 } }} initial={{ rotate: k ? 5 : -4 }} transition={spring}
            className={`paper absolute top-[2%] h-[52%] w-[38%] rounded-[10px] p-2.5 ${k ? "left-[46%]" : "left-[14%]"}`}>
            {[70, 90, 55, 80].map((w, j) => <span key={j} className="mb-1.5 block h-[3px] rounded-full bg-muted-foreground/25" style={{ width: `${w}%` }} />)}
          </motion.div>
        ))}
        {papers === "sheet" && (
          <motion.div variants={{ hover: { y: -12 } }} transition={spring} className="paper absolute inset-x-[12%] top-[6%] h-[50%] rounded-[10px] p-3">
            <span className="block h-[4px] w-1/2 rounded-full bg-muted-foreground/30" /><span className="mt-2 block h-[3px] w-4/5 rounded-full bg-muted-foreground/20" />
          </motion.div>
        )}
        {papers === "cards" && [["oklch(0.85 0.15 85)", -12, "18%"], ["oklch(0.97 0.02 60)", 0, "38%"], ["oklch(0.66 0.2 15)", 12, "58%"]].map(([c, r, l], k) => (
          <motion.div key={k} variants={{ hover: { y: -16, rotate: (r as number) * 1.4 } }} initial={{ rotate: r as number }} transition={spring}
            className="paper absolute top-[4%] grid h-[42%] w-[28%] place-items-center rounded-[10px] text-[18px] font-semibold" style={{ left: l as string, background: c as string }}>
            {k === 1 && <span className="text-[oklch(0.45_0.12_40)]">Aa</span>}
          </motion.div>
        ))}
        <motion.div variants={{ hover: { rotateX: -10, y: 2 } }} transition={spring} style={{ transformOrigin: "bottom", transformPerspective: 600 }}
          className={`folder-front-${tone} absolute inset-x-0 bottom-0 top-[34%] flex items-end justify-between overflow-hidden rounded-[20px] p-3 backdrop-blur-md`}>
          <span aria-hidden className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent" />
          <span className="relative">{left}</span>
          {center && <span className="absolute inset-0 grid place-items-center">{center}</span>}
          <span className="relative">{badge}</span>
        </motion.div>
      </div>
      <p className="mt-3 text-[14px] font-medium">{title}</p>
      <p className="text-[12px] text-muted-foreground">{meta}</p>
    </motion.button>
  );
}

const statusChip = {
  waiting: { label: "Waiting for you", cls: "notif-badge relative" },
  accepted: { label: "Accepted", cls: "capsule-done" },
  paid: { label: "Paid", cls: "capsule-done" },
  shared: { label: "Shared", cls: "capsule text-muted-foreground" },
  declined: { label: "Declined", cls: "capsule text-destructive" },
} as const;

function DocRow({ d, i, onOpen }: { d: ClientDoc; i: number; onOpen: () => void }) {
  const Icon = kindIcon[d.kind];
  const [got, setGot] = useState(false);
  const s = statusChip[d.status];
  return (
    <motion.li layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.03, duration: 0.35, ease } }} exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
      className="glass group flex items-center gap-3 rounded-[24px] p-2.5 pr-3 transition-transform hover:-translate-y-0.5 sm:gap-4 sm:rounded-full sm:pr-3">
      <span className="metal grid h-11 w-11 shrink-0 place-items-center rounded-full"><Icon className="h-[18px] w-[18px] text-primary" /></span>
      <button onClick={onOpen} className="min-w-0 flex-1 text-left">
        <p className="truncate text-[13.5px] font-medium">{d.name}{d.version && <span className="ml-1.5 text-muted-foreground">· v{d.version}</span>}</p>
        <p className="truncate text-[12px] text-muted-foreground">{d.date} · {d.size}{d.amount ? ` · ₹${inr(d.amount)}` : ""}</p>
      </button>
      <span className={`${s.cls} hidden shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium sm:inline`}>{s.label}</span>
      <div className="flex shrink-0 items-center gap-1.5">
        {d.status === "waiting" ? (
          <motion.button whileTap={{ scale: 0.94 }} onClick={onOpen} className="bg-success flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium text-primary-foreground"><PenLine className="h-3.5 w-3.5" /> {d.kind === "invoice" ? "View" : "Review"}</motion.button>
        ) : (
          <button onClick={onOpen} aria-label="Preview" className="gloss-btn grid h-9 w-9 place-items-center rounded-full"><Eye className="h-4 w-4" /></button>
        )}
        <motion.button whileTap={{ scale: 0.9 }} onClick={() => { setGot(true); setTimeout(() => setGot(false), 1600); }} aria-label="Download" className="gloss-btn grid h-9 w-9 place-items-center rounded-full">
          <AnimatePresence mode="wait" initial={false}>
            {got ? <motion.span key="ok" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}><Check className="h-4 w-4 text-primary" strokeWidth={3} /></motion.span>
              : <motion.span key="dl" initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 6, opacity: 0 }}><Download className="h-4 w-4" /></motion.span>}
          </AnimatePresence>
        </motion.button>
      </div>
    </motion.li>
  );
}

function ReviewSheet({ d, onClose, onAccept }: { d: ClientDoc; onClose: () => void; onAccept: (id: string) => void }) {
  const [agree, setAgree] = useState(false);
  const [name, setName] = useState("");
  const [step, setStep] = useState<"read" | "code" | "done">(d.status === "accepted" ? "done" : "read");
  const [code, setCode] = useState("");
  const canSign = d.kind === "contract" || d.kind === "proposal";
  const waiting = d.status === "waiting";
  return (
    <Layer onClose={onClose}>
    <motion.div className="fixed inset-0 z-[85] flex items-end justify-center p-3 sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="modal-scrim absolute inset-0" onClick={onClose} />
      <motion.div initial={{ y: 40, scale: 0.97 }} animate={{ y: 0, scale: 1 }} exit={{ y: 30, scale: 0.98, opacity: 0 }} transition={spring}
        role="dialog" aria-modal="true" aria-label={d.name} className="modal-card relative max-h-[90dvh] w-full max-w-[580px] overflow-y-auto rounded-[32px] [scrollbar-width:none]">
        <div className="flex items-start justify-between gap-3 p-5 pb-3">
          <div className="min-w-0">
            <p className="text-[12px] text-muted-foreground">{d.kind[0]!.toUpperCase() + d.kind.slice(1)}{d.version ? ` · Version ${d.version}` : ""} · {d.date}</p>
            <h3 className="truncate text-[18px]">{d.name}</h3>
          </div>
          <button onClick={onClose} aria-label="Close" className="capsule grid h-8 w-8 shrink-0 place-items-center text-muted-foreground"><X className="h-3.5 w-3.5" /></button>
        </div>
        <div className="mx-5 max-h-[34vh] overflow-y-auto rounded-[22px] bg-popover p-5 shadow-soft">
          <div className="mb-4 flex items-center justify-between"><span className="h-2 w-24 rounded-full bg-muted-foreground/25" /><span className="text-[11px] text-muted-foreground">Page 1 of 3</span></div>
          <p className="text-[13px] leading-relaxed">{d.summary}</p>
          {d.amount && <p className="display-num mt-4 text-[26px]">₹{inr(d.amount)}</p>}
          {[90, 75, 85, 60, 80].map((w, j) => <span key={j} className="mt-2.5 block h-[3px] rounded-full bg-muted-foreground/15" style={{ width: `${w}%` }} />)}
        </div>
        <div className="p-5">
          <AnimatePresence mode="wait">
            {step === "done" ? (
              <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="flex items-center gap-3">
                <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...spring, delay: 0.05 }} className="bg-success grid h-10 w-10 place-items-center rounded-full text-primary-foreground"><Check className="h-5 w-5" strokeWidth={3} /></motion.span>
                <div className="min-w-0 flex-1"><p className="text-[14px] font-medium">Accepted</p><p className="text-[12px] text-muted-foreground">A copy has been sent to your email.</p></div>
                <button className="gloss-btn flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px]"><Download className="h-4 w-4" /> Download</button>
              </motion.div>
            ) : waiting && canSign && step === "code" ? (
              <motion.form key="code" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} onSubmit={(e) => { e.preventDefault(); if (code.length === 6) { onAccept(d.id); setStep("done"); } }} className="flex flex-col gap-3">
                <p className="text-[13px] text-muted-foreground">We sent a 6-digit code to asha@ashafoods.in. Enter it to accept.</p>
                <div className="flex gap-2">
                  <input autoFocus inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="••••••" className="capsule h-11 min-w-0 flex-1 px-4 text-center text-[16px] tracking-[0.5em] outline-none" />
                  <button disabled={code.length !== 6} className="bg-success h-11 rounded-full px-5 text-[13px] font-medium text-primary-foreground disabled:opacity-50">Accept</button>
                </div>
              </motion.form>
            ) : waiting && canSign ? (
              <motion.div key="read" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: -20 }} className="flex flex-col gap-3">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button onClick={() => setAgree((v) => !v)} className="capsule flex h-11 flex-1 items-center gap-2.5 px-3 text-left text-[13px]">
                    <span className={`grid h-5 w-5 place-items-center rounded-full transition-colors ${agree ? "bg-success text-primary-foreground" : "gloss-btn"}`}>{agree && <Check className="h-3 w-3" strokeWidth={3} />}</span>
                    I have read and agree
                  </button>
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="capsule h-11 flex-1 px-4 text-[13px] outline-none placeholder:text-muted-foreground" />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-2"><button className="gloss-btn h-10 rounded-full px-4 text-[13px]">Ask for changes</button><button className="gloss-btn h-10 rounded-full px-4 text-[13px] text-muted-foreground">Decline</button></div>
                  <motion.button whileTap={{ scale: 0.95 }} disabled={!agree || name.trim().length < 2} onClick={() => setStep("code")} className="bg-success h-10 rounded-full px-5 text-[13px] font-medium text-primary-foreground disabled:opacity-50">Send code and accept</motion.button>
                </div>
              </motion.div>
            ) : (
              <motion.div key="view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-end gap-2">
                {waiting && d.kind === "invoice" && <button className="bg-success h-10 rounded-full px-5 text-[13px] font-medium text-primary-foreground">Pay ₹{inr(d.amount ?? 0)}</button>}
                <button className="gloss-btn flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px]"><Download className="h-4 w-4" /> Download</button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </motion.div>
    </Layer>
  );
}
