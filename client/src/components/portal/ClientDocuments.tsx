import { StateArt } from "@/components/brand/StateArt";
import { useEffect, useMemo, useState } from "react";
import { Check, Download, FileSignature, FileText, Image as ImageIcon, Receipt } from "lucide-react";
import { Pager, SectionHead, Segmented } from "./Widgets";
import type { ClientDoc, DocKind } from "@/data/documents";
import { useWorkspaceData } from "@/data/workspace";
import { clientAction, docsForClient, isOverdue, paginate, shortDate, totalOf, type PDoc } from "@/data/pipeline";
import { docOpener, useNow, usePipeline } from "@/lib/pipeline-store";
import { downloadStandIn } from "@/lib/download";
import { inr } from "./useCountUp";
import { ClientDocView } from "./ClientDocView";
import { SearchBox } from "./SearchBox";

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
  const opened = docOpener.use();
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
        meta: `${d.number} · ${shortDate(d.created)}${d.kind !== "nda" && totalOf(d) > 0 ? ` · ₹${inr(totalOf(d))}` : ""}${a === "pay" && isOverdue(d, now) ? " · overdue" : ""}`,
        status: a === "sign" || a === "pay" ? "waiting" : d.claim && d.stage !== "paid" ? "confirming" : d.stage === "paid" ? "paid" : d.stage === "signed" ? "accepted" : d.stage === "declined" ? "declined" : d.stage === "changes" ? "changes" : "shared" };
    }),
    ...data.clientDocs.filter((f) => f.kind === "file").map((f): Row => ({ id: f.id, name: f.name, kind: "file", meta: `${f.date} · ${f.size}`, status: "shared", file: f })),
  ], [p, company, data.clientDocs, now]);
  const list = useMemo(() => rows.filter((r) => match(r, filter) && r.name.toLowerCase().includes(q.toLowerCase())), [rows, filter, q]);
  const { items, page: at, pages } = paginate(list, page, 10);
  const count = (f: Filter) => rows.filter((r) => match(r, f)).length;
  const signs = rows.filter((r) => r.doc && clientAction(r.doc) === "sign").length;
  const pays = rows.filter((r) => r.doc && clientAction(r.doc) === "pay").length;
  const todo = [signs ? `${signs} to sign` : "", pays ? `${pays} to pay` : ""].filter(Boolean).join(" · ");
  const total = rows.length === 1 ? "1 document" : `${rows.length} documents`;

  if (opened && rows.some((r) => r.doc?.id === opened)) {
    return <>{top}<ClientDocView id={opened} studio={freelancer} signer={data.client.user.name} /></>;
  }

  return (
    <>
      {top}
      <SectionHead eyebrow={`Shared by ${freelancer}`} title="Documents" sub={rows.length === 0 ? "Nothing shared yet" : todo ? `${todo} · ${total}` : `Nothing waiting for you · ${total}`} />

      {rows.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Segmented id="client-docs" value={filter} onChange={setFilter}
            items={filters.map((f) => ({ id: f.id, label: <>{f.label}{f.id === "waiting" && count("waiting") > 0 && <span className="ml-1 tabular-nums opacity-60">{count("waiting")}</span>}</> }))} />
          <SearchBox className="sm:w-64" value={q} onChange={setQ} placeholder="Search documents" suggestions={rows.map((r) => ({ label: r.name, hint: r.kind }))} />
        </div>
      )}

      <ul key={`${filter}-${at}`} className="mt-4 flex flex-col divide-y divide-border overflow-hidden rounded-[24px] border border-border">
        {items.map((r) => <DocRow key={r.id} r={r} freelancer={freelancer} />)}
        {list.length === 0 && <li className="py-12 text-center text-[13px] text-muted-foreground"><StateArt scene={rows.length && (q.trim() || filter !== "waiting") ? "search" : "documents"} />{rows.length === 0 ? `When ${freelancer || "your studio"} sends a proposal, contract or invoice, it shows up here.` : q.trim() ? "No documents match your search." : filter === "waiting" ? "You're all caught up." : "Nothing here."}</li>}
      </ul>
      <Pager page={at} pages={pages} onChange={setPage} className="mt-5" />
    </>
  );
}

const statusChip = {
  waiting: { label: "Waiting for you", cls: "text-foreground font-medium" },
  confirming: { label: "Payment to confirm", cls: "text-muted-foreground" },
  accepted: { label: "Signed", cls: "text-muted-foreground" },
  paid: { label: "Paid", cls: "text-muted-foreground" },
  shared: { label: "Shared", cls: "text-muted-foreground" },
  declined: { label: "Declined", cls: "text-destructive" },
  changes: { label: "Changes asked", cls: "text-muted-foreground" },
} as const;

function DocRow({ r, freelancer }: { r: Row; freelancer: string }) {
  const Icon = kindIcon[r.kind];
  const [got, setGot] = useState(false);
  const s = statusChip[r.status];
  const a = r.doc ? clientAction(r.doc) : "read";
  const openIt = () => { if (r.doc) docOpener.open(r.doc.id); else if (r.file) { downloadStandIn(r.file.name, freelancer); setGot(true); setTimeout(() => setGot(false), 1600); } };
  return (
    <li>
      <button type="button" onClick={openIt} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/40 sm:gap-4">
        <Icon className="h-[18px] w-[18px] shrink-0 text-muted-foreground" strokeWidth={1.7} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-medium">{r.name}</span>
          <span className="block truncate text-[12px] text-muted-foreground">{r.meta}</span>
        </span>
        {a === "sign" || a === "pay" ? (
          <span className="shrink-0 rounded-full bg-foreground px-3.5 py-1.5 text-[12.5px] font-medium text-background">{a === "pay" ? "Pay" : "Sign"}</span>
        ) : r.file ? (
          <span className="grid h-8 w-8 shrink-0 place-items-center text-muted-foreground">{got ? <Check className="h-4 w-4" strokeWidth={3} /> : <Download className="h-4 w-4" />}</span>
        ) : (
          <span className={`hidden shrink-0 text-[12px] sm:inline ${s.cls}`}>{s.label}</span>
        )}
      </button>
    </li>
  );
}
