import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { Check, Cloud, Download, Eye, FileSignature, FileText, Image as ImageIcon, PenLine, Receipt, Search, Wallet } from "lucide-react";
import { Pager, SectionHead, Segmented } from "./Widgets";
import type { ClientDoc, DocKind } from "@/data/documents";
import { useWorkspaceData } from "@/data/workspace";
import { clientAction, docsForClient, isOverdue, paginate, shortDate, totalOf, type PDoc } from "@/data/pipeline";
import { docOpener, useNow, usePipeline } from "@/lib/pipeline-store";
import { downloadStandIn } from "@/lib/download";
import { inr } from "./useCountUp";
import { reveal } from "./reveal";

const ease = [0.22, 1, 0.36, 1] as const;
const spring = { type: "spring", stiffness: 380, damping: 32 } as const;
type Filter = "all" | "waiting" | "proposal" | "contract" | "file";
const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "All" }, { id: "waiting", label: "Waiting for you" }, { id: "proposal", label: "Proposals" }, { id: "contract", label: "Contracts" }, { id: "file", label: "Receipts & files" },
];
const kindIcon: Record<DocKind, typeof FileText> = { proposal: FileText, contract: FileSignature, invoice: Receipt, file: ImageIcon };
const match = (r: { kind: DocKind; status: string }, f: Filter) => f === "all" || (f === "waiting" ? r.status === "waiting" : f === "file" ? r.kind === "file" || r.kind === "invoice" && r.status !== "waiting" : r.kind === f);

type Row = { id: string; name: string; kind: DocKind; meta: string; status: keyof typeof statusChip; doc?: PDoc; file?: ClientDoc };
const toKind = (k: PDoc["kind"]): DocKind => (k === "nda" ? "contract" : k === "receipt" ? "invoice" : k);

export function DocumentsPage({ top, freelancer }: { top: React.ReactNode; freelancer: string }) {
  const data = useWorkspaceData();
  const p = usePipeline();
  const now = useNow();
  const company = data.client.user.company;
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [filter, q]);
  // The studio's paperwork for this company (sent only), plus the files they shared.
  const rows: Row[] = useMemo(() => [
    ...docsForClient(p, company).map((d): Row => {
      const a = clientAction(d);
      return { id: d.id, name: `${d.title}`, kind: toKind(d.kind), doc: d,
        meta: `${d.number} · ${shortDate(d.created)}${d.kind !== "nda" ? ` · ₹${inr(totalOf(d))}` : ""}${isOverdue(d, now) ? " · overdue" : ""}`,
        status: a === "sign" || a === "pay" ? "waiting" : d.stage === "paid" ? "paid" : d.stage === "signed" ? "accepted" : d.stage === "declined" ? "declined" : d.stage === "changes" ? "changes" : "shared" };
    }),
    ...data.clientDocs.filter((f) => f.kind === "file").map((f): Row => ({ id: f.id, name: f.name, kind: "file", meta: `${f.date} · ${f.size}`, status: "shared", file: f })),
  ], [p, company, data.clientDocs, now]);
  const list = useMemo(() => rows.filter((r) => match(r, filter) && r.name.toLowerCase().includes(q.toLowerCase())), [rows, filter, q]);
  const { items, page: at, pages } = paginate(list, page, 8);
  const count = (f: Filter) => rows.filter((r) => match(r, f)).length;
  const signs = rows.filter((r) => r.doc && clientAction(r.doc) === "sign").length;
  const pays = rows.filter((r) => r.doc && clientAction(r.doc) === "pay").length;

  return (
    <>
      {top}
      <SectionHead eyebrow={`Shared by ${freelancer}`} title="Documents" sub={count("waiting") ? `${signs ? `${signs} to sign` : ""}${signs && pays ? " · " : ""}${pays ? `${pays} to pay` : ""} · ${rows.length} in total` : `All done · ${rows.length} in total`} />

      <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-6 lg:grid-cols-4">
        <Folder i={0} tone="green" title="Waiting for you" meta={count("waiting") ? `${count("waiting")} · sign or pay` : "Nothing to do"} active={filter === "waiting"} onClick={() => setFilter("waiting")}
          badge={count("waiting") ? <span className="chip-glass hidden whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium text-ink-foreground sm:inline">Needs you</span> : undefined}
          left={<div className="flex -space-x-1.5"><Avatar l={freelancer[0] ?? "S"} /><Avatar l={company[0] ?? "Y"} /></div>} papers="docs" />
        <Folder i={1} tone="silver" title="Proposals" meta={`${count("proposal")} file${count("proposal") === 1 ? "" : "s"}`} active={filter === "proposal"} onClick={() => setFilter("proposal")}
          left={<Zipper />} />
        <Folder i={2} tone="sky" title="Contracts" meta={`${count("contract")} file${count("contract") === 1 ? "" : "s"} · incl. NDAs`} active={filter === "contract"} onClick={() => setFilter("contract")}
          center={<Cloud className="h-8 w-8 text-[oklch(0.55_0.1_240)]" strokeWidth={1.6} />} papers="sheet" />
        <Folder i={3} tone="peach" title="Receipts & files" meta={`${count("file")} files`} active={filter === "file"} onClick={() => setFilter("file")}
          center={<span className="text-[40px] font-semibold leading-none text-ink-foreground/70">a</span>} papers="cards" />
      </div>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmented id="client-docs" value={filter} onChange={setFilter}
          items={filters.map((f) => ({ id: f.id, label: <>{f.label}{f.id === "waiting" && count("waiting") > 0 && <span className="notif-badge relative inline-grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px]">{count("waiting")}</span>}</> }))} />
        <label className="capsule flex h-10 items-center gap-2 px-4 sm:w-64">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search documents" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground" />
        </label>
      </div>

      <ul key={`${filter}-${at}`} className="mt-4 flex flex-col gap-2.5">
        <AnimatePresence>
          {items.map((r, i) => <DocRow key={r.id} r={r} i={i} freelancer={freelancer} />)}
        </AnimatePresence>
        {list.length === 0 && <li className="glass rounded-[28px] py-12 text-center text-[13px] text-muted-foreground">{filter === "waiting" ? "You're all caught up." : "Nothing here yet."}</li>}
      </ul>
      <Pager page={at} pages={pages} onChange={setPage} className="mt-5" />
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
    <motion.button onClick={onClick} initial={reveal(i).initial} animate={reveal(i).animate}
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
  changes: { label: "Changes asked", cls: "capsule text-muted-foreground" },
} as const;

function DocRow({ r, i, freelancer }: { r: Row; i: number; freelancer: string }) {
  const Icon = kindIcon[r.kind];
  const [got, setGot] = useState(false);
  const s = statusChip[r.status];
  const a = r.doc ? clientAction(r.doc) : "read";
  const openIt = () => { if (r.doc) docOpener.open(r.doc.id); else if (r.file) { downloadStandIn(r.file.name, freelancer); setGot(true); setTimeout(() => setGot(false), 1600); } };
  return (
    <motion.li layout="position" {...reveal(i)}
      whileHover={{ y: -2 }} className="cursor-pointer glass group flex items-center gap-3 rounded-[24px] p-2.5 pr-3 sm:gap-4 sm:rounded-full sm:pr-3">
      <span className="metal grid h-11 w-11 shrink-0 place-items-center rounded-full"><Icon className="h-[18px] w-[18px] text-primary" /></span>
      <button onClick={openIt} className="min-w-0 flex-1 text-left">
        <p className="truncate text-[13.5px] font-medium">{r.name}</p>
        <p className="truncate text-[12px] text-muted-foreground">{r.meta}</p>
      </button>
      {a !== "sign" && a !== "pay" && <span className={`${s.cls} hidden shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium sm:inline`}>{s.label}</span>}
      <div className="flex shrink-0 items-center gap-1.5">
        {a === "sign" || a === "pay" ? (
          <motion.button whileTap={{ scale: 0.94 }} onClick={openIt} aria-label={a === "pay" ? "Pay" : "Review and sign"} className="bg-success flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-full text-[12.5px] font-medium text-primary-foreground sm:h-9 sm:w-auto sm:px-3.5">{a === "pay" ? <Wallet className="h-4 w-4 sm:h-3.5 sm:w-3.5" /> : <PenLine className="h-4 w-4 sm:h-3.5 sm:w-3.5" />}<span className="hidden sm:inline">{a === "pay" ? "Pay" : "Sign"}</span></motion.button>
        ) : r.doc ? (
          <button onClick={openIt} aria-label="Open" className="gloss-btn grid h-9 w-9 place-items-center rounded-full"><Eye className="h-4 w-4" /></button>
        ) : (
          <motion.button whileTap={{ scale: 0.9 }} onClick={openIt} aria-label="Download" className="gloss-btn grid h-9 w-9 place-items-center rounded-full">
            <AnimatePresence mode="wait" initial={false}>
              {got ? <motion.span key="ok" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}><Check className="h-4 w-4 text-primary" strokeWidth={3} /></motion.span>
                : <motion.span key="dl" initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 6, opacity: 0 }}><Download className="h-4 w-4" /></motion.span>}
            </AnimatePresence>
          </motion.button>
        )}
      </div>
    </motion.li>
  );
}
