"use client";

// One document viewer for both sides. The studio edits, sends, reminds, records signatures and
// payments; the client reads, signs (only when the document needs a signature), asks for
// changes, declines or pays. Every action goes through the shared paper trail (pipeline-store).
import { useBusiness } from "@/lib/business";
import { AnimatePresence, motion } from "framer-motion";
import { useReducedMotion } from "@/lib/motion-pref";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Ban, Bell, Check, Clock, CopyPlus, Download, FileSignature, FolderPlus, Link2, PenLine, Plus, Send, Wallet, X, UserPlus } from "lucide-react";
import { leadToClient } from "@/lib/lead-client";
import "./paper.css";
import { CountUp } from "./useCountUp";
import type { PayMethod } from "@/data/money";
import { Lee } from "@/components/brand/Brand";
import {
  ago, clientAction, docLabel, leeInsight, leeReminder, needsProject, overdueDays, packFor, payVia, shortDate, signedKind, totals,
  type PDoc, type PayVia, type PSection, type PStage, type PTemplate,
} from "@/data/pipeline";
import { publishDocuments, docOpener, pipe, pipelineStore, toast, useNow, usePipeline } from "@/lib/pipeline-store";
import { PayOptions, useInvoiceMethods } from "./PayOptions";
import { DocumentShare } from "./DocumentShare";
import { useAccess } from "./Workspace";
import { useSync } from "@/lib/records";
import { navigateSheet } from "@/lib/navigate-sheet";
import { clientsStore, methodsStore, projectsStore } from "@/lib/session";
import { prefillProject } from "@/lib/project-start";
import { useDocBrand } from "@/lib/doc-brand";
import { auraWords } from "@/data/tools";
import { AuraPaper } from "./AuraPaper";
import { posterLook } from "@/data/aura";
import { SlideToAct } from "./SlideToAct";
import { Layer } from "./Widgets";
import { haptic } from "./Sheet";

const claimVia = { upi: "UPI", bank: "bank transfer", netbanking: "net banking", cash: "cash" } as const;
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const spring = { type: "spring", stiffness: 380, damping: 32 } as const;

/**
 * "Save as PDF": copies the paper on screen (the open viewer's, else the page's) into a box of
 * its own directly under <body> and prints only that, so long documents run onto more pages.
 * Printing it in place clipped them to one screen inside scrolling and animated containers.
 */
export function printDoc() {
  const paper = document.querySelector<HTMLElement>('[aria-modal="true"] .doc-paper') ?? document.querySelector<HTMLElement>(".doc-paper");
  if (!paper) return;
  document.querySelector(".print-root")?.remove();
  const root = document.createElement("div");
  root.className = "print-root";
  const copy = paper.cloneNode(true) as HTMLElement;
  // cloneNode keeps the starting value of a field, not what was typed since.
  const typed = paper.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea");
  copy.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea").forEach((x, i) => { x.value = typed[i]!.value; });
  root.append(copy);
  document.body.append(root);
  const html = document.documentElement;
  const title = document.title;
  document.title = paper.dataset["file"] || title; // the suggested file name
  html.classList.add("print-doc");
  window.addEventListener("afterprint", () => { html.classList.remove("print-doc"); document.title = title; root.remove(); }, { once: true });
  window.print();
}

const stampFor: Partial<Record<PStage, string>> = { paid: "Paid", signed: "Signed", void: "Cancelled", declined: "Declined", draft: "Draft", changes: "Changes asked" };
export const stageLabel = (d: PDoc, now: string): string => {
  if (d.claim && (d.stage === "sent" || d.stage === "viewed")) return "Payment to confirm";
  if (overdueDays(d, now) > 0) return `${overdueDays(d, now)}d overdue`;
  return { draft: "Draft", sent: "Sent", viewed: d.views > 1 ? `Viewed ${d.views}×` : "Viewed", signed: "Signed", changes: "Changes asked", declined: "Declined", paid: "Paid", void: "Cancelled" }[d.stage];
};

/** The steps a document walks through, as dots: draft → sent → viewed → signed / paid. */
export function DocSteps({ d, now }: { d: PDoc; now: string }) {
  const steps: PStage[] = ["draft", "sent", "viewed"];
  if (d.kind === "invoice" || d.needsSignature) steps.push(d.kind === "invoice" ? "paid" : "signed");
  const order: Record<PStage, number> = { draft: 0, changes: 0, sent: 1, viewed: 2, signed: 3, paid: 3, declined: 2, void: -1 };
  const at = order[d.stage];
  const bad = d.stage === "declined" || d.stage === "void" || overdueDays(d, now) > 0;
  if (d.kind === "receipt") return <span className="text-[11px] font-medium text-[oklch(0.52_0.15_150)]">Issued {shortDate(d.created)}</span>;
  return (
    <div className="flex items-center gap-1" aria-label={stageLabel(d, now)}>
      {steps.map((s, i) => (
        <motion.span key={s} layout className={`h-1.5 rounded-full ${i <= at ? (bad && i === at ? "bg-[oklch(0.66_0.2_25)]" : "bg-[oklch(0.68_0.15_150)]") : "bg-muted"}`}
          animate={{ width: i === at ? 22 : 8 }} transition={spring} />
      ))}
      <span className={`ml-1.5 whitespace-nowrap text-[11px] font-medium ${bad ? "text-destructive" : "text-muted-foreground"}`}>{stageLabel(d, now)}</span>
    </div>
  );
}

/** "Pay by UPI (GPay) or bank transfer (HDFC)…" from the methods chosen for this invoice. */
function payLine(d: PDoc, all: PayMethod[]) {
  const usable = all.filter((m) => m.kind !== "card");
  const chosen = d.payTo?.length ? usable.filter((m) => d.payTo!.includes(m.id)) : usable;
  if (!chosen.length) return "Pay by UPI or bank transfer; the details are in your portal.";
  const names = chosen.map((m) => `${m.kind === "bank" ? "bank transfer" : m.kind === "qr" ? "QR" : "UPI"} (${m.label})`);
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}` : names[0];
  return `Pay by ${list}; the details are in your portal.`;
}

/* ---------- the paper itself ---------- */
/** Lines are shown for anything priced; NDAs and note-style documents (brief, handover) have none. */
const showsLines = (d: PDoc) => d.kind === "invoice" || d.kind === "receipt" || d.lines.length > 0;

/** Sections as headed lists. While editing, each section is a heading and one item per line. */
function Sections({ d, editing, look }: { d: PDoc; editing: boolean; look: PTemplate }) {
  const serif = look === "classic";
  const list = d.sections ?? [];
  if (!list.length && !editing) return null;
  const set = (next: PSection[]) => pipe.edit(d.id, { sections: next });
  return (
    <div className={look === "aura" ? "mt-9 space-y-9" : "mt-6 space-y-5"}>
      {list.map((x, i) => editing ? (
        <div key={i} className="space-y-1.5">
          <span className="flex items-center gap-1">
            <input aria-label="Section heading" value={x.heading} onChange={(e) => set(list.map((y, j) => (j === i ? { ...y, heading: e.target.value } : y)))} className="doc-input text-[12px] font-semibold uppercase tracking-wider" />
            <DeleteButton immediate iconOnly size="xs" aria-label="Remove section" onClick={() => set(list.filter((_, j) => j !== i))} className="doc-noprint" />
          </span>
          <textarea aria-label={`${x.heading} items`} rows={Math.max(2, x.items.length + 1)} value={x.items.join("\n")} onChange={(e) => set(list.map((y, j) => (j === i ? { ...y, items: e.target.value.split("\n") } : y)))} className="doc-input resize-y text-[12.5px] leading-relaxed" />
        </div>
      ) : (
        look === "aura" ? (
          <section key={i}>
            <AuraHead n={(d.intro ? 2 : 1) + i} text={x.heading} />
            <ul className="mt-3 space-y-1.5 text-[13px] leading-relaxed">{x.items.filter((it) => it.trim()).map((it, k) => <li key={k} className="flex gap-2.5"><span aria-hidden className="aura-dot" /><span>{it}</span></li>)}</ul>
          </section>
        ) :
        <section key={i} className={look === "executive" ? "doc-rule grid gap-x-5 gap-y-1.5 border-t pt-4 sm:grid-cols-[130px_minmax(0,1fr)]" : ""}>
          <p className={`doc-head ${serif ? "doc-serif text-[15px] font-semibold" : look === "corporate" ? "text-[13px] font-semibold" : look === "executive" ? "doc-accent text-[10.5px] font-semibold uppercase tracking-[0.14em]" : "doc-muted text-[10.5px] font-semibold uppercase tracking-wider"}`}>
            {look === "corporate" && <span className="doc-accent mr-2 tabular-nums">{String(i + 1).padStart(2, "0")}</span>}{x.heading}
          </p>
          <ul className={`space-y-1 text-[12.5px] leading-relaxed ${look === "executive" ? "" : "mt-1.5"} ${look === "corporate" ? "pl-[26px]" : ""}`}>{x.items.filter((it) => it.trim()).map((it, k) => <li key={k} className="flex gap-2"><span aria-hidden className="doc-muted">–</span><span>{it}</span></li>)}</ul>
        </section>
      ))}
      {editing && <button type="button" onClick={() => set([...list, { heading: "New section", items: [] }])} className="doc-noprint flex items-center gap-1 text-[12px] font-medium text-[oklch(0.5_0.15_150)]"><Plus className="h-3.5 w-3.5" />Add a section</button>}
    </div>
  );
}

/** True once this document gets signed while it is open; false for one that was already signed. */
export function useJustSigned(d: PDoc) {
  const opened = useRef({ id: d.id, signed: !!d.signedBy });
  if (opened.current.id !== d.id) opened.current = { id: d.id, signed: !!d.signedBy };
  return !!d.signedBy && !opened.current.signed;
}

/** A numbered Aura heading: the last word bold, the rest thin ("WHAT'S **INCLUDED**"). */
function AuraHead({ n, text }: { n: number; text: string }) {
  const words = text.trim().split(/\s+/);
  const last = words.pop() ?? "";
  return (
    <div className="doc-head">
      <p className="aura-k flex items-center gap-2.5"><span className="aura-num tabular-nums">{String(n).padStart(2, "0")}</span><span aria-hidden className="aura-tick" /></p>
      <h3 className="aura-h mt-1.5">{words.length > 0 && <>{words.join(" ")} </>}<b>{last}</b></h3>
    </div>
  );
}

/** Aura's first page: gradient ring and orbs over a grid, the document's name large, who it's for. */
function AuraCover({ d, studio, logo, title, total }: { d: PDoc; studio: string; logo: ReactNode; title: ReactNode; total: number | null }) {
  const [thin, bold] = auraWords(docLabel(d), d.kind);
  const year = new Date(d.created).getFullYear();
  return (
    <header className="aura-cover -mx-6 -mt-7 px-6 pb-7 pt-7 sm:-mx-10 sm:-mt-9 sm:px-10 sm:pb-9 sm:pt-9">
      <span aria-hidden className="aura-art">
        <span className="aura-orb" style={{ top: "24%" }} /><span className="aura-orb" style={{ top: "38%" }} /><span className="aura-orb" style={{ top: "52%" }} />
        <span className="aura-ring" />
        <span className="aura-year">{year}</span>
      </span>
      <span aria-hidden className="aura-line" /><span aria-hidden className="aura-plus aura-plus-l" /><span aria-hidden className="aura-plus aura-plus-r" />
      <div className="relative flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2.5">{logo ?? <span className="aura-logo">{(studio[0] ?? "Q").toUpperCase()}</span>}<p className="truncate text-[14px] font-semibold">{studio}</p></div>
        <p className="aura-k shrink-0 tabular-nums">{d.number}</p>
      </div>
      <h2 className="aura-title relative mt-16 sm:mt-20">{thin && <span className="l">{thin}</span>}<span className="b">{bold}</span></h2>
      <div className="relative mt-5 flex flex-wrap items-start justify-between gap-3">
        <span className="aura-pill">{shortDate(d.created)}</span>
        <div className="min-w-0 max-w-[62%] text-right text-[14px] font-medium leading-snug">{title}<span className="aura-soft mt-0.5 block font-normal">for {d.client}</span></div>
      </div>
      <div className="relative mt-32 text-right sm:mt-40">
        <p className="text-[15px]">Prepared by:</p>
        <p className="text-[22px] font-extrabold uppercase leading-[1.05] tracking-[-0.01em] sm:text-[26px]">{studio}</p>
      </div>
      <div className="aura-rule relative mt-5 grid grid-cols-3 gap-3 pt-4 text-[11.5px] sm:gap-4 sm:text-[12px]">
        <div className="min-w-0">
          <p className="aura-k">{d.kind === "invoice" || d.kind === "receipt" ? "Billed to" : "Prepared for"}</p>
          <p className="mt-1 font-semibold">{d.contact}</p><p className="aura-soft">{d.client}</p>
          {d.billTo?.address && <p className="aura-soft whitespace-pre-line">{d.billTo.address}</p>}
          {d.billTo?.gstin && <p className="aura-soft">GSTIN {d.billTo.gstin}</p>}
          {d.billTo?.email && <p className="aura-soft">{d.billTo.email}</p>}
        </div>
        {d.due && d.kind !== "receipt" && <div><p className="aura-k">{d.kind === "invoice" ? "Due" : "Valid until"}</p><p className="mt-1 font-semibold">{shortDate(d.due)}</p></div>}
        {total !== null && <div><p className="aura-k">{d.kind === "receipt" ? "Paid" : "Total"}</p><p className="mt-1 font-semibold tabular-nums">{inr(total)}</p>{d.gstRate > 0 && <p className="aura-soft">incl. GST</p>}</div>}
      </div>
      <div className="aura-bar relative mt-5" />
    </header>
  );
}

export function Paper({ d, studio, editing }: { d: PDoc; studio: string; editing: boolean }) {
  const t = totals(d);
  const justSigned = useJustSigned(d);
  // Without GST there is only a total. While editing, the switch shows unless the studio said it doesn't charge GST.
  const { gst } = useBusiness();
  const showGst = d.gstRate > 0 || (editing && gst !== false);
  const invoiceMethods = methodsStore.use();
  const stamp = stampFor[d.stage];
  // A paper saved without a style draws as Aura. The poster styles (Kite, Horizon, Mono) read like
  // Aura with their own cover and art, and are edited on Aura's one-sheet layout.
  const chosen = d.template ?? "aura";
  const poster = posterLook(chosen);
  const look: PTemplate = poster ? "aura" : chosen;
  const brand = useDocBrand();
  const logo = brand.logo
    ? <img src={brand.logo} alt="" className="h-10 w-10 shrink-0 rounded-[8px] object-contain" />
    : null;
  const studioName = studio || "Your studio";
  const serif = look === "classic";
  const label = docLabel(d);
  const setLine = (id: string, patch: { label?: string; amount?: number }) => pipe.edit(d.id, { lines: d.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) });
  // Reading an Aura document: the three-sheet layout from the approved design. Editing keeps one sheet.
  if (poster && !editing) {
    return <AuraPaper look={poster} d={d} studio={studioName} logo={logo} justSigned={justSigned}
      style={brand.accent ? ({ "--doc-accent": brand.accent } as CSSProperties) : undefined}
      stamp={stamp ? <div className="as-stamp flex justify-end pr-2"><span className={`doc-stamp doc-stamp-${d.stage}`}>{stamp}</span></div> : null} />;
  }
  const meta = `${d.number} · ${shortDate(d.created)}`;
  const title = editing ? <input aria-label="Title" value={d.title} onChange={(e) => pipe.edit(d.id, { title: e.target.value })} className={`doc-input doc-serif text-[24px] ${look === "bold" ? "doc-input-dark" : ""}`} />
    : <h2 className={`doc-serif text-[26px] leading-tight sm:text-[30px] ${look === "classic" ? "text-center" : ""}`}>{d.title}</h2>;
  return (
    <article data-file={`${d.number} ${d.client}`} style={brand.accent ? ({ "--doc-accent": brand.accent } as CSSProperties) : undefined}
      className={`doc-paper doc-${look} mx-auto w-full max-w-[620px] px-6 pb-12 pt-7 sm:px-10 sm:pt-9`}>
      {look === "aura" ? (
        <AuraCover d={d} studio={studioName} logo={logo} total={showsLines(d) ? t.total : null}
          title={editing ? <input aria-label="Title" value={d.title} onChange={(e) => pipe.edit(d.id, { title: e.target.value })} className="doc-input text-right text-[14px]" /> : d.title} />
      ) : look === "bold" ? (
        <header className="doc-band -mx-6 -mt-7 px-6 pb-7 pt-7 sm:-mx-10 sm:-mt-9 sm:px-10 sm:pt-9">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2.5">{logo}<p className="text-[14px] font-semibold tracking-tight">{studioName}</p></div>
            <p className="text-right text-[11.5px] tabular-nums opacity-70">{meta}</p>
          </div>
          <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.18em] opacity-70">{label}</p>
          <div className="mt-1.5">{title}</div>
        </header>
      ) : look === "classic" ? (
        <header className="text-center">
          {logo && <div className="mb-2 flex justify-center">{logo}</div>}
          <p className="doc-serif text-[22px] tracking-tight">{studioName}</p>
          <div className="doc-double mx-auto mt-3" />
          <p className="mt-3 text-[10.5px] font-semibold uppercase tracking-[0.22em]">{label}</p>
          <p className="doc-muted text-[11.5px] tabular-nums">{meta}</p>
        </header>
      ) : look === "corporate" ? (
        <header>
          <div className="doc-bar -mx-6 -mt-7 mb-7 h-2 sm:-mx-10 sm:-mt-9 sm:mb-9" />
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">{logo}<p className="text-[16px] font-semibold tracking-tight">{studioName}</p></div>
            <div className="text-right"><p className="doc-accent text-[17px] font-bold uppercase leading-tight tracking-[0.06em]">{label}</p><p className="doc-muted mt-0.5 text-[11.5px] tabular-nums">{meta}</p></div>
          </div>
        </header>
      ) : look === "executive" ? (
        <header className="doc-exec-head flex items-center justify-between gap-4 py-4">
          <div className="flex min-w-0 items-center gap-3">{logo}<p className="doc-serif text-[19px] tracking-tight">{studioName}</p></div>
          <div className="text-right"><p className="text-[10.5px] font-semibold uppercase tracking-[0.2em]">{label}</p><p className="doc-muted text-[11.5px] tabular-nums">{meta}</p></div>
        </header>
      ) : (
        <header className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-2.5">{logo}<p className="text-[15px] font-semibold tracking-tight">{studioName}</p></div>
          <div className="text-right"><p className="doc-accent text-[10.5px] font-semibold uppercase tracking-[0.14em]">{label}</p><p className="doc-muted text-[11.5px] tabular-nums">{meta}</p></div>
        </header>
      )}

      {look !== "aura" && <div className={`grid grid-cols-2 gap-4 text-[12px] ${look === "bold" ? "mt-6" : "mt-7"} ${look === "classic" ? "doc-rule border-y py-3" : ""}`}>
        <div>
          <p className="doc-muted text-[10.5px] uppercase tracking-wider">{d.kind === "invoice" || d.kind === "receipt" ? "Billed to" : "Prepared for"}</p>
          <p className="mt-0.5 font-medium">{d.contact}</p><p className="doc-muted">{d.client}</p>
          {d.billTo?.address && <p className="doc-muted whitespace-pre-line">{d.billTo.address}</p>}
          {d.billTo?.gstin && <p className="doc-muted">GSTIN {d.billTo.gstin}</p>}
          {d.billTo?.email && <p className="doc-muted">{d.billTo.email}</p>}
        </div>
        {d.due && d.kind !== "receipt" && <div className="text-right"><p className="doc-muted text-[10.5px] uppercase tracking-wider">{d.kind === "invoice" ? "Due" : "Valid until"}</p><p className="mt-0.5 font-medium">{shortDate(d.due)}</p></div>}
      </div>}

      {look !== "bold" && look !== "aura" && <div className="mt-6">{title}</div>}

      {look === "aura" && (d.intro || editing) && <div className="mt-9"><AuraHead n={1} text="Overview" /></div>}
      {editing ? <textarea aria-label="Introduction" rows={3} value={d.intro ?? ""} placeholder="A line or two about this document (optional)" onChange={(e) => pipe.edit(d.id, { intro: e.target.value })} className="doc-input doc-serif mt-4 resize-y text-[14px] leading-relaxed" />
        : d.intro ? <p className="doc-serif mt-4 whitespace-pre-line text-[14px] leading-relaxed">{d.intro}</p>
        : d.kind === "nda" ? <p className="doc-serif mt-4 text-[14px] leading-relaxed">This agreement keeps the business information that {studio || "the studio"} and {d.client} share while working together private.</p> : null}

      <Sections d={d} editing={editing} look={look} />

      {(showsLines(d) || (editing && d.kind !== "nda")) && (
        <>
        {look === "aura" && <div className="mt-9"><AuraHead n={(d.intro ? 1 : 0) + (d.sections?.length ?? 0) + 1} text={d.kind === "invoice" || d.kind === "receipt" ? "The amount" : "Investment"} /></div>}
        <table className={`${look === "aura" ? "aura-table mt-4" : "mt-6"} w-full text-[13px] ${serif ? "doc-serif" : ""}`}>
          <thead><tr className={`text-left text-[10.5px] uppercase tracking-wider ${look === "corporate" ? "doc-thead-fill" : look === "bold" ? "doc-muted doc-thead-bold" : "doc-muted doc-rule border-b"}`}><th className={`pb-2 font-medium ${look === "bold" || look === "corporate" ? "pl-2 pt-2" : ""}`}>{d.kind === "proposal" && !d.tool ? "Phase" : "Item"}</th><th className={`pb-2 text-right font-medium ${look === "bold" || look === "corporate" ? "pr-2 pt-2" : ""}`}>Amount</th></tr></thead>
          <tbody>
            {d.lines.map((l) => (
              <tr key={l.id} className="doc-rule border-b">
                <td className="py-2.5 pr-3">{editing ? <input aria-label="Item" value={l.label} onChange={(e) => setLine(l.id, { label: e.target.value })} className="doc-input" /> : l.label}</td>
                <td className="py-2.5 text-right tabular-nums">{editing ? (
                  <span className="flex items-center justify-end gap-1">
                    <input aria-label="Amount" inputMode="numeric" value={l.amount} onChange={(e) => setLine(l.id, { amount: Number(e.target.value.replace(/\D/g, "")) || 0 })} className="doc-input w-24 text-right" />
                    <DeleteButton immediate iconOnly size="xs" aria-label="Remove line" onClick={() => pipe.edit(d.id, { lines: d.lines.filter((x) => x.id !== l.id) })} className="doc-noprint" />
                  </span>) : inr(l.amount)}</td>
              </tr>
            ))}
            {editing && <tr className="doc-noprint"><td colSpan={2} className="pt-2"><button type="button" onClick={() => pipe.edit(d.id, { lines: [...d.lines, { id: `ln-${Date.now()}`, label: "New item", amount: 0 }] })} className="flex items-center gap-1 text-[12px] font-medium text-[oklch(0.5_0.15_150)]"><Plus className="h-3.5 w-3.5" />Add a line</button></td></tr>}
          </tbody>
          <tfoot className="text-[12.5px]">
            {showGst && <><tr><td className="doc-muted pt-3">Subtotal</td><td className="pt-3 text-right tabular-nums">{inr(t.sub)}</td></tr>
            <tr><td className="doc-muted">{editing ? <label className="flex items-center gap-2"><input type="checkbox" checked={d.gstRate > 0} onChange={(e) => pipe.edit(d.id, { gstRate: e.target.checked ? 0.18 : 0 })} />GST 18%</label> : `GST ${Math.round(d.gstRate * 100)}%`}</td><td className="text-right tabular-nums">{inr(t.gst)}</td></tr></>}
            {look !== "aura" && <tr className={`text-[16px] font-semibold ${look === "bold" ? "doc-total-bold" : look === "corporate" ? "doc-total-fill" : look === "executive" ? "doc-total-line" : ""}`}><td className={look === "bold" || look === "corporate" ? "py-2 pl-2" : "pt-2"}>{d.kind === "receipt" ? "Paid" : "Total"}</td><td className={`text-right tabular-nums ${look === "bold" || look === "corporate" ? "py-2 pr-2" : "pt-2"}`}>{inr(t.total)}</td></tr>}
          </tfoot>
        </table>
        {look === "aura" && (
          <div className="aura-total doc-keep mt-4">
            <div><p className="aura-k !text-white/70">{d.kind === "receipt" ? "Paid" : "Total"}</p>{t.gst > 0 && <p className="mt-1 text-[12px] text-white/70">Incl. GST</p>}</div>
            <p className="text-[30px] font-light tracking-[-0.03em] tabular-nums sm:text-[38px]">{inr(t.total)}</p>
          </div>
        )}
        </>
      )}

      {(editing || d.terms.length > 0) && (
        <section className={look === "aura" ? "mt-9" : "mt-7"}>{look === "aura" ? <AuraHead n={(d.intro ? 1 : 0) + (d.sections?.length ?? 0) + (showsLines(d) ? 1 : 0) + 1} text="Terms" /> : <p className={`doc-head ${serif ? "doc-serif text-[15px] font-semibold" : look === "corporate" || look === "executive" ? "doc-accent text-[10.5px] font-semibold uppercase tracking-[0.14em]" : "doc-muted text-[10.5px] uppercase tracking-wider"}`}>Terms</p>}
          {editing ? <textarea aria-label="Terms" rows={5} value={d.terms.join("\n")} onChange={(e) => pipe.edit(d.id, { terms: e.target.value.split("\n") })} className="doc-input mt-2 resize-y text-[13px]" />
            : <ol className="mt-2 list-decimal space-y-1 pl-4 text-[12px] leading-relaxed">{d.terms.filter((x) => x.trim()).map((x, i) => <li key={i}>{x}</li>)}</ol>}
        </section>
      )}

      {d.needsSignature ? (
        <section className="doc-keep mt-9 grid grid-cols-2 gap-6 text-[11.5px]">
          <div><p className="doc-script text-[24px] leading-none">{studio.split(" ")[0] || "Studio"}</p><p className="doc-rule mt-1 border-t pt-1.5 doc-muted">For {studio || "the studio"}</p></div>
          <div>{d.signedBy ? <><p className={`doc-script text-[24px] leading-none text-[oklch(0.35_0.1_250)] ${justSigned ? "doc-sign-on" : ""}`}>{d.signedBy.replace(" (offline)", "")}</p><p className="doc-rule mt-1 border-t pt-1.5 doc-muted">Signed {d.signedAt ? shortDate(d.signedAt) : ""}{d.signedBy.includes("offline") ? " · on paper" : " · e-signed"}</p></>
            : <><p className="flex h-6 items-end gap-1 text-[11px] text-[oklch(0.6_0.15_60)]"><PenLine className="h-3.5 w-3.5" />Signature needed</p><p className="doc-rule mt-1 border-t border-dashed pt-1.5 doc-muted">For {d.client}</p></>}</div>
        </section>
      ) : d.kind === "invoice" ? (
        <p className="doc-muted mt-9 text-[11.5px]">{d.stage === "paid" ? `Paid ${d.paidAt ? shortDate(d.paidAt) : ""} by ${payVia.find((v) => v.id === d.paidVia)?.label ?? "transfer"}.` : `No signature needed. ${payLine(d, invoiceMethods)}`}</p>
      ) : null}
      {stamp && <div className="mt-8 flex justify-end pr-2"><span className={`doc-stamp doc-stamp-${d.stage}`}>{stamp}</span></div>}
      {look === "aura" && <div className="mt-10 flex items-center justify-between gap-3"><span className="aura-k">{d.number}</span><span className="aura-k">Sent with Quicklee</span></div>}
      {look === "aura" && <div className="aura-bar mt-3" />}
      {look === "aura" && <span aria-hidden className="aura-grid" />}
      <span className="doc-curl" aria-hidden />
    </article>
  );
}

/* ---------- side panel bits ---------- */
function Btn({ children, onClick, tone = "glass", disabled, label }: { children: ReactNode; onClick?: () => void; tone?: "glass" | "ink" | "green" | "danger"; disabled?: boolean; label?: string }) {
  const cls = { glass: "gloss-btn", ink: "bg-ink text-ink-foreground", green: "bg-success text-primary-foreground", danger: "gloss-btn text-destructive" }[tone];
  return <motion.button type="button" whileTap={{ scale: 0.95 }} disabled={disabled} aria-label={label} onClick={onClick} className={`flex h-11 items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-medium disabled:opacity-40 ${cls}`}>{children}</motion.button>;
}
function Choice<T extends string>({ items, value, onChange }: { items: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return <div className="flex flex-wrap gap-1.5">{items.map((x) => <button key={x.id} type="button" onClick={() => onChange(x.id)} aria-pressed={value === x.id} className={`h-9 rounded-full px-3.5 text-[12.5px] font-medium transition-colors ${value === x.id ? "bg-ink text-ink-foreground" : "capsule"}`}>{x.label}</button>)}</div>;
}
function LeeSays({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-[20px] bg-foreground/[0.04] p-3">
      <Lee mood="thinking" size={30} flat />
      <p className="text-[12.5px] leading-snug"><b className="font-semibold">Lee</b> <span className="text-muted-foreground">{text}</span></p>
    </div>
  );
}
function History({ d, now, audience }: { d: PDoc; now: string; audience: "studio" | "client" }) {
  const items = [...d.history].reverse().filter((h) => audience === "studio" || h.who !== "lee");
  return (
    <section><p className="mb-2 text-[12px] font-medium text-muted-foreground">History</p>
      <ol className="relative ml-1.5 border-l border-border pl-4">
        {items.map((h, i) => (
          <li key={i} className="relative pb-3 last:pb-0">
            <span className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full ring-2 ring-background ${h.who === "client" ? "bg-[oklch(0.62_0.13_250)]" : h.who === "lee" ? "bg-[oklch(0.7_0.15_80)]" : "bg-[oklch(0.68_0.15_150)]"}`} />
            <p className="text-[12.5px]">{audience === "client" ? h.text.replace("Opened by client", "You opened it") : h.text}</p>
            <p className="text-[11px] text-muted-foreground">{ago(h.at, now)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ---------- side panel: the document as a transaction (amount, from → to, progress) ---------- */
const sentRe = /^(Sent|Revised and resent) by/;
const stamp = (iso?: string) => iso ? { day: shortDate(iso), time: new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) } : null;

/** The clock marks a document that's waiting on someone to act. */
function StatusChip({ d, now, audience }: { d: PDoc; now: string; audience: "studio" | "client" }) {
  const act = clientAction(d);
  const text = audience === "client" && act === "sign" ? "Needs your signature" : audience === "client" && act === "pay" ? "To pay" : stageLabel(d, now);
  const bad = d.stage === "declined" || d.stage === "void" || overdueDays(d, now) > 0;
  const done = d.stage === "paid" || d.stage === "signed" || d.kind === "receipt";
  const waiting = !bad && !done && (d.stage === "sent" || d.stage === "viewed");
  const tone = bad ? "bg-destructive/10 text-destructive" : done ? "capsule-done" : d.claim ? "bg-[oklch(0.8_0.14_80/0.22)] text-[oklch(0.5_0.12_70)] dark:text-[oklch(0.85_0.12_80)]" : waiting ? "bg-[oklch(0.62_0.13_250/0.12)] text-[oklch(0.5_0.15_250)] dark:text-[oklch(0.8_0.1_250)]" : "bg-muted text-muted-foreground";
  return (
    <span className={`flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-semibold ${tone}`}>
      {done ? <Check aria-hidden className="h-3 w-3" strokeWidth={3} /> : waiting && <Clock aria-hidden className="h-3 w-3" />}
      {d.kind === "receipt" ? "Issued" : text}
    </span>
  );
}

/** The amount (or the title, for unpriced papers), the status, and who it goes from and to. */
function DocSummary({ d, studio, now, audience }: { d: PDoc; studio: string; now: string; audience: "studio" | "client" }) {
  const t = totals(d);
  const priced = showsLines(d);
  const sub = d.kind === "receipt" ? `Paid ${d.paidAt ? shortDate(d.paidAt) : ""}${d.paidVia ? ` by ${payVia.find((v) => v.id === d.paidVia)?.label ?? "transfer"}` : ""}`
    : priced ? `${d.title}${t.gst ? ` · incl. ${inr(t.gst)} GST` : ""}` : `${docLabel(d)}${!d.needsSignature && signedKind(d.kind) ? " · read only" : ""}`;
  // The round arrow sits in the gap between the two cards, so each keeps clear room beside it.
  const side = (label: string, name: string, who: string, me: boolean, pad: string) => (
    <div className={`min-w-0 flex-1 rounded-[18px] bg-surface-2 py-3 shadow-[0_0_0_1px_var(--hairline),0_8px_18px_-14px_oklch(0.2_0_0/0.35)] ${pad}`}>
      <p className="text-[10.5px] font-medium uppercase tracking-[0.1em] text-muted-foreground">{label}</p>
      <p className="truncate text-[13.5px] font-semibold">{name || "—"}</p>
      <p className="truncate text-[11.5px] text-muted-foreground">{me ? "You" : who}</p>
    </div>
  );
  return (
    <div className="flex flex-col gap-2">
      <div className="rounded-[22px] bg-surface-2 p-4 shadow-[0_0_0_1px_var(--hairline),0_10px_24px_-16px_oklch(0.2_0_0/0.35)]">
        <div className="flex items-start justify-between gap-3">
          <p className="pt-1 text-[11.5px] text-muted-foreground">{docLabel(d)} · {d.number}</p>
          <StatusChip d={d} now={now} audience={audience} />
        </div>
        {priced
          ? <p className="mt-1 leading-none"><span className="align-top text-[18px] text-muted-foreground">₹</span><span className="display-num text-[34px] tracking-[-0.03em]">{Math.round(t.total).toLocaleString("en-IN")}</span></p>
          : <p className="mt-1 text-[18px] font-semibold leading-snug tracking-[-0.01em]">{d.title}</p>}
        <p className="mt-1.5 truncate text-[12px] text-muted-foreground">{sub}</p>
      </div>
      <div className="relative flex items-stretch gap-2">
        {side("From", studio || "Your studio", "Studio", audience === "studio", "pl-3.5 pr-6")}
        <span aria-hidden className="absolute left-1/2 top-1/2 grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-surface-2 text-muted-foreground shadow-[0_0_0_4px_oklch(0.985_0.001_260),0_0_0_5px_var(--hairline)] dark:shadow-[0_0_0_4px_oklch(0.22_0.004_286),0_0_0_5px_var(--hairline)]"><ArrowRight className="h-4 w-4" /></span>
        {side("To", d.client, d.contact, audience === "client", "pl-6 pr-3.5")}
      </div>
    </div>
  );
}

interface TrackStep { title: string; sub: string; at: ReturnType<typeof stamp>; hint?: string }

/**
 * Where the document is, as a rail: dates on the left, a filled bar up to the current step and a
 * dashed line for the steps still ahead. Draft → sent → opened → paid / signed (read-only papers
 * stop at opened). A decline or cancel takes the last step's place in red.
 */
function DocTrack({ d, now, audience }: { d: PDoc; now: string; audience: "studio" | "client" }) {
  const reduce = useReducedMotion();
  if (d.kind === "receipt") return null;
  const sentAt = [...d.history].reverse().find((h) => sentRe.test(h.text));
  const openedAt = d.history.find((h) => h.text.startsWith("Opened") && (!sentAt || h.at >= sentAt.at));
  const endAt = [...d.history].reverse().find((h) => h.text.startsWith("Declined") || h.text === "Cancelled");
  const who = audience === "client" ? "you" : d.contact.split(" ")[0] || d.client;
  const final = d.kind === "invoice" ? "pay" : d.needsSignature ? "sign" : null;
  const steps: TrackStep[] = [
    { title: "Created", sub: audience === "studio" && d.history[0]?.text === "Drafted by Lee" ? "Drafted by Lee" : "Draft", at: stamp(d.created) },
    { title: "Sent", sub: sentAt ? sentAt.text.replace(/^Revised and resent/, "Resent") : "Not sent yet", at: stamp(sentAt?.at) },
    // Paid straight from Payments without opening the paper: there's no "opened" to wait for.
    ...(!openedAt && (d.stage === "paid" || d.claim) ? [] : [{ title: "Opened", sub: openedAt ? (d.views > 1 ? `Opened ${d.views} times` : `Opened by ${who}`) : `Not opened by ${who} yet`, at: stamp(openedAt?.at) }]),
  ];
  if (d.stage === "changes") steps.push({ title: "Changes asked", sub: d.note ? `“${d.note}”` : "Being revised", at: stamp([...d.history].reverse().find((h) => h.text.startsWith("Asked for changes"))?.at ?? d.created) });
  if (final === "pay") steps.push(d.stage === "paid"
    ? { title: "Paid", sub: `By ${payVia.find((v) => v.id === d.paidVia)?.label ?? "transfer"}`, at: stamp(d.paidAt) }
    : { title: d.claim ? "Paid, to confirm" : "Paid", sub: d.claim ? `${audience === "client" ? "You said" : `${who} says`} it's paid` : `${inr(totals(d).total)} to pay`, at: null, ...(d.due && { hint: `due ${shortDate(d.due)}` }) });
  if (final === "sign") steps.push(d.stage === "signed" ? { title: "Signed", sub: `By ${d.signedBy ?? who}`, at: stamp(d.signedAt) } : { title: "Signed", sub: "Waiting for a signature", at: null });
  const ended = d.stage === "declined" || d.stage === "void";
  if (ended) {
    const last = { title: d.stage === "void" ? "Cancelled" : "Declined", sub: d.stage === "declined" && d.note ? `“${d.note}”` : d.stage === "void" ? "No longer open" : `By ${who}`, at: stamp(endAt?.at) };
    if (final) steps[steps.length - 1] = last; else steps.push(last);
  }
  const reached = steps.map((s, i) => i === 0 || !!s.at || (i === steps.length - 1 && ended));
  const at = Math.max(0, reached.lastIndexOf(true));
  const bad = ended || overdueDays(d, now) > 0;
  const n = steps.length;
  const ROW = 60;
  const fill = n > 1 ? at / (n - 1) : 0;
  return (
    <section aria-label="Progress">
      <ol className="relative" style={{ height: (n - 1) * ROW + 40 }}>
        {/* rail: a dashed line all the way down, the filled bar over it up to the current step */}
        <span aria-hidden className="absolute bottom-[32px] left-[83px] top-[8px] w-0 border-l-2 border-dashed border-border" />
        <motion.span aria-hidden className={`absolute left-[79px] top-[2px] w-[10px] origin-top rounded-full ${bad ? "bg-[linear-gradient(180deg,oklch(0.7_0.17_25),oklch(0.6_0.2_25))]" : "bg-[linear-gradient(180deg,oklch(0.72_0.15_150),oklch(0.6_0.16_150))]"}`}
          style={{ height: `calc(${fill} * ${(n - 1) * ROW}px + 14px)` }} initial={reduce ? false : { scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }} />
        {steps.map((s, i) => {
          const done = reached[i]!, cur = i === at;
          return (
            <li key={i} className="absolute inset-x-0 flex items-start gap-3" style={{ top: i * ROW }}>
              <span className={`w-[64px] shrink-0 text-right text-[11.5px] leading-tight tabular-nums ${done ? "text-foreground/80" : "text-muted-foreground/70"}`}>
                {s.at ? <>{s.at.day}<span className="block text-[10.5px] text-muted-foreground">{s.at.time}</span></> : s.hint ?? ""}
              </span>
              <span className="relative grid h-4 w-4 shrink-0 place-items-center">
                {cur ? <motion.span initial={reduce ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.45, type: "spring", stiffness: 420, damping: 22 }}
                    className={`h-4 w-4 rounded-full bg-white shadow-[0_1px_3px_oklch(0.2_0_0/0.3)] ring-[3px] ${bad ? "ring-[oklch(0.62_0.2_25)]" : "ring-[oklch(0.62_0.16_150)]"}`} />
                  : done ? <span className="h-1.5 w-1.5 rounded-full bg-white/90" />
                  : <span className={`rounded-full ${i === n - 1 ? "h-3 w-3 bg-foreground/55" : "h-2 w-2 bg-border"}`} />}
              </span>
              <span className="min-w-0 flex-1 -mt-0.5">
                <span className={`block truncate text-[13.5px] font-medium ${cur && bad ? "text-destructive" : done ? "" : "text-muted-foreground"}`}>{s.title}</span>
                <span className="block truncate text-[11.5px] text-muted-foreground">{s.sub}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/* ---------- studio actions ---------- */
function StudioActions({ d, studio, now, onClose }: { d: PDoc; studio: string; now: string; onClose: () => void }) {
  const p = usePipeline();
  const sync = useSync();
  const { can } = useAccess();
  const methods = useInvoiceMethods();
  const chosen = methods.filter((m) => !d.payTo?.length || d.payTo.includes(m.id)).map((m) => m.id);
  const [mode, setMode] = useState<"none" | "remind" | "pay">("none");
  const [recipient, setRecipient] = useState("");
  const [msg, setMsg] = useState(() => leeReminder(d, studio, now));
  const [via, setVia] = useState<PayVia>("upi");
  const pack = d.kind === "proposal" && d.stage === "signed" ? packFor(p, d.id) : [];
  const open = d.stage === "sent" || d.stage === "viewed";

  const clients = clientsStore.use();
  const target = clients.find((c) => c.id === (d.clientId ?? recipient));
  const draft = d.stage === "draft" || d.stage === "changes";
  const permission = d.kind === "invoice" || d.kind === "receipt" ? "payments" : "documents";
  const ready = !!target?.portal?.enabled && target.portal.permissions.includes(permission);
  const claim = open && d.kind === "invoice" ? d.claim : undefined;
  const company = d.client.trim().toLowerCase();
  const lead = !d.clientId && d.stage !== "void" && !clients.some((c) => c.company.trim().toLowerCase() === company) ? p.leads.find((l) => l.id === d.leadId) : undefined;
  const [adding, setAdding] = useState(false);
  // The deal this paper belongs to: once it is signed, the next step is the project itself.
  const projects = projectsStore.use();
  const up = (x: PDoc | undefined) => (x?.parentId ? p.docs.find((y) => y.id === x.parentId) : undefined);
  const deal = [d, up(d), up(up(d))].find((x) => x?.kind === "proposal");
  const setUp = !!deal && can("projects") && needsProject(p, deal, projects, now);
  return (
    <div className="flex flex-col gap-3">
      {setUp && !claim && (
        <Btn tone="green" onClick={() => { onClose(); prefillProject(deal.id); navigateSheet("projects", { replace: false }); }}><FolderPlus className="h-4 w-4" />Set up the project</Btn>
      )}
      {claim && (
        <div className="rounded-[20px] border border-border p-3.5">
          <p className="text-[13.5px] font-semibold">{d.contact.split(" ")[0] || d.client} says it's paid</p>
          <p className="mt-0.5 text-[12px] text-muted-foreground">
            {inr(totals(d).total)} by {claimVia[claim.via]}{claim.method && claim.method !== claimVia[claim.via] ? ` · ${claim.method}` : ""} · {shortDate(claim.at)}{claim.ref ? ` · ref ${claim.ref}` : ""}
          </p>
          {claim.proof && <button type="button" onClick={() => { const c = d.clientId; onClose(); if (c) navigateSheet("chats", { replace: false, chat: c }); }} className="mt-1.5 text-[12px] font-medium underline underline-offset-4">See the screenshot in Chats</button>}
          <p className="mt-2 text-[11.5px] text-muted-foreground">Check your bank or UPI app before you confirm.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Btn onClick={() => { pipe.dismissClaim(d.id); toast.show("Marked as not received"); }}>Not received</Btn>
            <Btn disabled={!can("money")} tone="green" onClick={() => { pipe.confirmClaim(d.id); haptic(20); toast.show("Payment confirmed · receipt issued", undefined, totals(d).total); }}><Check className="h-4 w-4" />Confirm</Btn>
          </div>
        </div>
      )}
      {lead && (
        <div className="space-y-2.5 rounded-[20px] border border-border p-3.5">
          <p className="text-[13px] font-semibold">{lead.name} isn't a client yet</p>
          <p className="text-[12px] text-muted-foreground">Add them and their portal is ready, so they can open, sign and pay for this. You can fill in the rest later in Clients.</p>
          <Btn tone="ink" disabled={adding} onClick={async () => { setAdding(true); const c = await leadToClient(lead.id); setAdding(false); if (c) { haptic(14); toast.show(`${c.company} added. Now publish it`); } }}><UserPlus className="h-4 w-4" />{adding ? "Adding…" : `Add ${lead.name.split(" ")[0]} as a client`}</Btn>
        </div>
      )}
      {!d.clientId && !lead && d.stage !== "void" && (
        <div className="space-y-2 rounded-[20px] border border-border p-3 text-xs">
          <label>Portal recipient
            <select className="form-field mt-1 w-full p-2" value={recipient} onChange={(e) => setRecipient(e.target.value)}>
              <option value="">Choose a client…</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.company} · {c.name} · {c.email}</option>)}
            </select>
          </label>
          <p>Check the recipient carefully. Once linked, this document stays with that client.</p>
          <Btn disabled={!target} onClick={() => { if (target) pipe.share(d.id, target.id); }}><Link2 className="h-4 w-4" />{draft ? "Link draft" : "Share in portal"}</Btn>
        </div>
      )}
      {sync.cloud && !ready && !lead && d.stage !== "void" && (
        <button className="text-left text-xs underline" onClick={() => { onClose(); navigateSheet("clients", { replace: false }); }}>
          Open Clients to add a client or enable {permission} under Portal
        </button>
      )}
      {d.clientId && !draft && d.stage !== "void" && <DocumentShare doc={d} email={target?.portal?.email || target?.email || ""} />}
      {draft && (
        <>
          {d.clientId && <p className="text-xs">Portal recipient · {target?.company || d.client} · {target?.name || d.contact}</p>}
          {d.kind === "invoice" && can("money") && (
            <PayOptions methods={methods} value={chosen} onChange={(ids) => {
              if (ids.length) pipe.edit(d.id, { payTo: ids });
              else toast.show("Keep at least one payment method");
            }} />
          )}
          {signedKind(d.kind) && (
            <label className="capsule flex items-center gap-3 rounded-[18px] px-3.5 py-2.5 text-[12.5px]">
              <input type="checkbox" checked={d.needsSignature} onChange={(e) => pipe.edit(d.id, { needsSignature: e.target.checked })} className="h-4 w-4 accent-[oklch(0.6_0.15_150)]" />
              <span className="flex-1">Ask {d.contact.split(" ")[0]} to sign<span className="block text-[11px] text-muted-foreground">They sign from their approved portal device. Turn off for documents they only need to read.</span></span>
            </label>
          )}
          <Btn tone="green" disabled={sync.cloud && (!d.clientId || !ready || sync.failed || sync.saving)} onClick={() => { publishDocuments([d.id]); haptic(14); }}><Send className="h-4 w-4" />{d.stage === "changes" ? "Publish revision" : "Publish to portal"}</Btn>
        </>
      )}

      {open && mode === "none" && (
        <div className="grid grid-cols-2 gap-2">
          <Btn disabled={!!claim} tone="ink" onClick={() => { setMsg(leeReminder(d, studio, now)); setMode("remind"); }}><Bell className="h-4 w-4" />Remind</Btn>
          {d.kind === "invoice" && !claim && can("money") && <Btn tone="green" onClick={() => setMode("pay")}><Wallet className="h-4 w-4" />Record payment</Btn>}
          {d.needsSignature && <Btn onClick={() => { pipe.markSigned(d.id); toast.show("Marked as signed on paper"); }}><FileSignature className="h-4 w-4" />Signed offline</Btn>}
        </div>
      )}
      <AnimatePresence initial={false}>
        {mode === "remind" && (
          <motion.div key="remind" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="flex flex-col gap-2 overflow-hidden">
            <p className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground"><Lee mood="done" size={18} flat />Lee wrote this — edit if you like</p>
            <textarea maxLength={1000} rows={5} value={msg} onChange={(e) => setMsg(e.target.value)} className="form-field w-full resize-none px-3.5 py-3 text-[13px]" />
            <div className="flex gap-2">
              <Btn onClick={() => setMode("none")}>Back</Btn>
              <Btn tone="ink" onClick={() => { toast.show(pipe.remind([d.id], msg)); setMode("none"); haptic(14); }}><Bell className="h-4 w-4" />Send to their portal</Btn>
            </div>
          </motion.div>
        )}
        {mode === "pay" && (
          <motion.div key="pay" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="flex flex-col gap-2 overflow-hidden">
            <p className="text-[12px] font-medium text-muted-foreground">How did {d.contact.split(" ")[0]} pay {inr(totals(d).total)}?</p>
            <Choice items={payVia} value={via} onChange={setVia} />
            <div className="flex gap-2"><Btn onClick={() => setMode("none")}>Back</Btn><Btn tone="green" onClick={() => { pipe.pay(d.id, via, "you"); setMode("none"); toast.show("Payment recorded · receipt issued", undefined, totals(d).total); haptic(20); }}><Check className="h-4 w-4" />Mark paid</Btn></div>
          </motion.div>
        )}
      </AnimatePresence>

      {d.kind === "proposal" && d.stage === "signed" && !pack.length && (
        <Btn onClick={() => pipe.afterClientSigned(d.id)}>Draft contract and advance invoice</Btn>
      )}
      {pack.length > 0 && (
        <div className="rounded-[20px] bg-foreground/[0.04] p-3">
          <p className="text-[12.5px] font-semibold">Onboarding pack</p>
          <ul className="mt-2 flex flex-col gap-1.5">{pack.map((x) => (
            <li key={x.id}><button type="button" onClick={() => docOpener.open(x.id)} className="flex w-full items-center gap-2 text-left text-[12.5px]"><span className={`h-2 w-2 rounded-full ${x.stage === "draft" ? "bg-[oklch(0.75_0.12_80)]" : "bg-[oklch(0.68_0.15_150)]"}`} /><span className="flex-1 truncate">{x.number} · {docLabel(x)}</span><span className="text-muted-foreground">{stageLabel(x, now)}</span></button></li>
          ))}</ul>
          {pack.some((x) => x.stage === "draft") && <div className="mt-3"><Btn tone="ink" onClick={() => { publishDocuments(pack.filter((x) => x.stage === "draft").map((x) => x.id)); }}><Send className="h-4 w-4" />Publish drafts</Btn></div>}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Btn onClick={printDoc}><Download className="h-4 w-4" />PDF</Btn>
        {d.kind !== "receipt" && <Btn onClick={() => { const c = pipe.duplicate(d.id); if (c) { docOpener.open(c.id); toast.show(`Copied as ${c.number}`); } }}><CopyPlus className="h-4 w-4" />Duplicate</Btn>}
        {d.stage !== "paid" && d.stage !== "signed" && d.stage !== "void" && d.kind !== "receipt" && (
          <Btn tone="danger" onClick={() => { const before = p; pipe.void(d.id); toast.show(`${d.number} cancelled`, () => pipelineStore.set(before)); onClose(); }}><Ban className="h-4 w-4" />Cancel</Btn>
        )}
      </div>
    </div>
  );
}

/* ---------- client actions: sign only when it's needed, pay invoices ---------- */
import { useSession as useDocSession } from "@/lib/session";
import { currentGeneration } from "@/lib/store";
import { respondToDocument } from "@/app/actions/documents";
import { DeleteButton } from "./DeleteButton";

async function portalResponse(id:string,op:"sign"|"view"|"decline"|"changes",note=""){
  const scope=currentGeneration();
  const docs=await respondToDocument(id,op,note).catch(()=>null);
  if(!docs){toast.show("Couldn't save. Reload and check your access.");return;}
  if(currentGeneration()===scope){
    pipelineStore.set(p=>({...p,docs}));
    if(op!=="view")toast.show("Response saved");
  }
}

function ClientActions({ d, signerName, email }: { d: PDoc; signerName: string; email: string }) {
  const portal=useDocSession()?.accountId.startsWith("portal-");
  const act = clientAction(d);
  const [step, setStep] = useState<"read" | "code" | "changes" | "decline">("read");
  const [name, setName] = useState(signerName);
  const [agree, setAgree] = useState(false);
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [via, setVia] = useState<PayVia>("upi");
  const [payState, setPayState] = useState<"idle" | "busy" | "done">("idle");

  if (act === "done") return (
    <div className="flex items-center gap-3 rounded-[20px] bg-foreground/[0.04] p-3">
      <span className="bg-success grid h-10 w-10 place-items-center rounded-full text-primary-foreground"><Check className="h-5 w-5" strokeWidth={3} /></span>
      <div className="min-w-0 flex-1"><p className="text-[14px] font-medium">{d.stage === "paid" ? "Paid — thank you" : "Signed"}</p><p className="text-[12px] text-muted-foreground">{d.stage === "paid" ? "Your receipt is in Documents." : portal ? "Your signature was recorded." : "A copy was sent to your email."}</p></div>
      <Btn onClick={printDoc} label="Download"><Download className="h-4 w-4" /></Btn>
    </div>
  );
  if (act === "waiting") return <LeeSays text="You asked for changes. You'll get the new version here as soon as it's ready." />;
  if (act === "read") return <div className="flex justify-end"><Btn onClick={printDoc}><Download className="h-4 w-4" />Download</Btn></div>;

  if (act === "pay") return (
    <div className="flex flex-col gap-3">
      <p className="text-[12px] font-medium text-muted-foreground">Pay {inr(totals(d).total)} with</p>
      <Choice items={payVia.filter((v) => v.id !== "cash")} value={via} onChange={setVia} />
      <SlideToAct label={`Slide to pay ${inr(totals(d).total)}`} doneLabel="Paid" busyLabel="Paying…" state={payState}
        onComplete={() => { setPayState("busy"); setTimeout(() => { pipe.pay(d.id, via); setPayState("done"); haptic(24); toast.show("Payment sent · receipt in Documents", undefined, totals(d).total); }, 900); }} />
      <p className="text-center text-[11px] text-muted-foreground">No signature needed for invoices.</p>
    </div>
  );

  // sign
  return (
    <AnimatePresence mode="wait" initial={false}>
      {step === "read" && (
        <motion.div key="read" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: -16 }} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5"><span className="text-[12px] font-medium text-muted-foreground">Type your full name to sign</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="form-field doc-script h-12 w-full px-3.5 text-[22px]" /></label>
          <button type="button" role="checkbox" aria-checked={agree} onClick={() => setAgree((v) => !v)} className="form-field flex h-12 w-full items-center gap-3 px-3.5 text-left text-[13px]">
            <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-[6px] ${agree ? "bg-ink text-ink-foreground" : "shadow-[inset_0_0_0_1.5px_var(--border)]"}`}>{agree && <Check className="h-3 w-3" strokeWidth={3} />}</span>I've read the {docLabel(d).toLowerCase()} and agree
          </button>
          <Btn tone="ink" disabled={!agree || name.trim().length < 2} onClick={() => setStep("code")}><FileSignature className="h-4 w-4" />Sign with a code</Btn>
          <div className="flex gap-2"><button type="button" onClick={() => setStep("changes")} className="h-9 flex-1 rounded-full text-[12.5px] font-medium hover:bg-muted">Ask for changes</button><button type="button" onClick={() => setStep("decline")} className="h-9 flex-1 rounded-full text-[12.5px] font-medium text-destructive hover:bg-muted">Decline</button></div>
        </motion.div>
      )}
      {step === "code" && (
        <motion.form key="code" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="flex flex-col gap-3"
          onSubmit={(e) => { e.preventDefault(); if (code.length === 6) { pipe.sign(d.id, name); haptic(24); toast.show(`${d.number} signed`); } }}>
          <label className="flex flex-col gap-1.5"><span className="text-[12px] font-medium text-muted-foreground">6-digit code sent to {email || "your email"} <span className="opacity-70">(demo: any 6 digits)</span></span>
            <input autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="••••••" className="form-field h-12 w-full px-3.5 text-center text-[18px] tracking-[0.5em]" /></label>
          <div className="flex gap-2"><Btn onClick={() => setStep("read")}>Back</Btn><Btn tone="green" disabled={code.length !== 6}><Check className="h-4 w-4" />Sign</Btn></div>
        </motion.form>
      )}
      {(step === "changes" || step === "decline") && (
        <motion.form key={step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="flex flex-col gap-3"
          onSubmit={(e) => { e.preventDefault(); if (!note.trim()) return; if (step === "changes") { pipe.changes(d.id, note); toast.show("Sent. You'll get a new version here"); } else { pipe.decline(d.id, note); toast.show("Declined"); } }}>
          <label className="flex flex-col gap-1.5"><span className="text-[12px] font-medium text-muted-foreground">{step === "changes" ? "What should change?" : "Mind sharing why?"}</span>
            <textarea autoFocus rows={4} value={note} onChange={(e) => setNote(e.target.value)} placeholder={step === "changes" ? "e.g. Split the payment into three parts" : "e.g. Went with another option"} className="form-field w-full resize-none px-3.5 py-3 text-[13px]" /></label>
          <div className="flex gap-2"><Btn onClick={() => setStep("read")}>Back</Btn><Btn tone={step === "changes" ? "ink" : "danger"} disabled={!note.trim()}>{step === "changes" ? "Send request" : "Decline"}</Btn></div>
        </motion.form>
      )}
    </AnimatePresence>
  );
}

/* ---------- the viewer ---------- */
export function DocViewer({ id, audience, studio, signer, onClose }: { id: string; audience: "studio" | "client"; studio: string; signer?: { name: string; email: string }; onClose: () => void }) {
  const p = usePipeline();
  const now = useNow();
  const d = p.docs.find((x) => x.id === id);
  const [editing, setEditing] = useState(false);
  const viewed = useRef(false);
  // The client opening a sent document counts as a view (once per opening).
  const device=useDocSession()?.accountId.startsWith("portal-");
  useEffect(() => { if (audience === "client" && d && !viewed.current && (d.stage === "sent" || d.stage === "viewed")) { viewed.current = true; if(device) void portalResponse(d.id,'view'); else pipe.view(d.id); } }, [audience, d,device]);
  if (!d) return null;
  const canEdit = audience === "studio" && (d.stage === "draft" || d.stage === "changes");
  const insight = audience === "studio" ? leeInsight(d, now) : null;

  return (
    <Layer onClose={onClose}>
      <motion.div className="modal-scrim fixed inset-0 z-[86] overflow-y-auto overscroll-contain" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
        <motion.div role="dialog" aria-modal="true" aria-label={`${docLabel(d)} ${d.number}`} onClick={(e) => e.stopPropagation()}
          initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={spring}
          className="mx-auto grid min-h-full w-full max-w-[1080px] grid-cols-1 items-start gap-5 p-3 pb-40 sm:p-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:pb-6">
          <div className="flex items-center justify-between gap-2 lg:col-span-2">
            <div className="min-w-0"><p className="truncate text-[13px] font-medium text-white/90">{d.number} · {d.client}</p><DocSteps d={d} now={now} /></div>
            <div className="flex items-center gap-2">
              {canEdit && <button type="button" onClick={() => setEditing((v) => !v)} className={`h-10 rounded-full px-4 text-[13px] font-medium ${editing ? "bg-success text-primary-foreground" : "gloss-btn"}`}>{editing ? "Done editing" : "Edit"}</button>}
              <button type="button" onClick={onClose} aria-label="Close" className="gloss-btn grid h-10 w-10 place-items-center rounded-full"><X className="h-4 w-4" /></button>
            </div>
          </div>

          <Paper d={d} studio={studio} editing={editing && canEdit} />

          {/* Actions: a side panel on wide screens, a bottom tray in thumb reach on phones */}
          <aside className="modal-card fixed inset-x-2 bottom-2 z-[2] flex max-h-[52dvh] flex-col gap-4 overflow-y-auto rounded-[28px] p-4 [scrollbar-width:none] lg:sticky lg:inset-auto lg:top-6 lg:max-h-[calc(100dvh-48px)] lg:p-5">
            <DocSummary d={d} studio={studio} now={now} audience={audience} />
            <DocTrack d={d} now={now} audience={audience} />
            {insight && <LeeSays text={insight} />}
            {audience === "studio"
              ? <StudioActions key={d.stage} d={d} studio={studio} now={now} onClose={onClose} />
              : <ClientActions key={d.stage} d={d} signerName={signer?.name ?? ""} email={signer?.email ?? ""} />}
            <details><summary className="cursor-pointer text-[12px] font-medium text-muted-foreground">All activity · {d.history.length}</summary><div className="mt-3"><History d={d} now={now} audience={audience} /></div></details>
          </aside>
        </motion.div>
      </motion.div>
    </Layer>
  );
}

/** Mount once per portal: shows whichever document someone asked to open (docOpener.open(id)). */
export function DocHost({ audience, studio, signer }: { audience: "studio" | "client"; studio: string; signer?: { name: string; email: string } }) {
  const id = docOpener.use();
  return <AnimatePresence>{id && <DocViewer key={id} id={id} audience={audience} studio={studio} {...(signer ? { signer } : {})} onClose={docOpener.close} />}</AnimatePresence>;
}

/** The toast any action can raise, with Undo when the action can be taken back. */
function PaymentBadge() {
  return (
    <span aria-hidden className="payment-badge relative grid size-9 shrink-0 place-items-center rounded-full">
      <Check size={19} strokeWidth={2.6} />
      {Array.from({ length: 8 }, (_, i) => (
        <i key={i} aria-hidden style={{ "--dir": i % 2 ? 1 : -1, "--dy": (i * 23 % 49 - 24) + "px", animationDelay: (i * 0.04) + "s" } as CSSProperties} />
      ))}
    </span>
  );
}

export function GlobalToast() {
  const reduced = useReducedMotion();
  const t = toast.use();
  useEffect(() => { if (!t) return; const h = setTimeout(toast.clear, t.undo ? 5000 : 2600); return () => clearTimeout(h); }, [t]);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(
    <div className="ui-scale contents">
      <AnimatePresence>
        {t && (
          <motion.div key={t.key} initial={reduced ? false : { y: -12, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={reduced ? { opacity: 0 } : { y: -40, opacity: 0, scale: 0.95 }} transition={spring}
            role="status" className={`fixed left-1/2 top-[calc(5rem+env(safe-area-inset-top))] z-[95] flex w-max max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-3 border border-[var(--hairline)] bg-popover px-3.5 text-foreground shadow-[0_10px_32px_-8px_rgb(0_0_0/0.22)] dark:shadow-[0_12px_36px_rgb(0_0_0/0.42)] ${t.amount !== undefined ? "rounded-[20px] py-3" : "rounded-full py-2"}`}>
            {t.amount !== undefined ? (
              <>
                <PaymentBadge />
                <span className="flex min-w-0 flex-col gap-0.5 text-left">
                  <span className="sr-only">{inr(t.amount)}</span>
                  <span aria-hidden className="grid text-[18px] font-semibold leading-[22px] tracking-[-0.025em] tabular-nums [overflow-wrap:anywhere]">
                    <span className="invisible col-start-1 row-start-1">{inr(t.amount)}</span>
                    <CountUp className="col-start-1 row-start-1" to={t.amount} duration={0.6} format={inr} />
                  </span>
                  <span className="text-[13px] leading-[18px] text-foreground/70">{t.text}</span>
                </span>
              </>
            ) : (
              <>
                <span className="bg-success grid size-5 shrink-0 place-items-center rounded-full"><Check className="size-3 text-white" strokeWidth={3} /></span>
                <span className="truncate text-[13px] font-medium">{t.text}</span>
              </>
            )}
            {t.undo && (
              <button type="button" onClick={() => { t.undo?.(); toast.clear(); }}
                className="ml-1 h-9 shrink-0 rounded-full bg-foreground/[0.08] px-3.5 text-[13px] font-semibold transition-colors hover:bg-foreground/[0.14] focus-visible:ring-2 focus-visible:ring-primary">
                Undo
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}

