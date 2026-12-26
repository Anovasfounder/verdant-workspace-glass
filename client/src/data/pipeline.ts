// The studio's paper trail, end to end: lead → proposal → contract (+ NDA) → invoices → payments → receipts.
//
// One record set that both portals read. The freelancer sends; the client signs only the
// documents that need a signature (proposals, contracts, NDAs) and pays invoices; every step
// lands in the document's history, moves the lead, and shows up in Money.
// Everything here is pure (state in, new state out) so the rules are tested in src/test/pipeline.test.ts.
import type { ActionItem } from "./home";
import type { Lead } from "./leads";

export type PKind = "proposal" | "contract" | "nda" | "invoice" | "receipt";
/** draft → sent → viewed → signed / paid. "changes" = the client asked for edits; "void" = cancelled. */
export type PStage = "draft" | "sent" | "viewed" | "signed" | "changes" | "declined" | "paid" | "void";
export type PWho = "you" | "client" | "lee";
export type PayVia = "upi" | "card" | "netbanking" | "bank" | "cash";

export interface PLine { id: string; label: string; amount: number }
/** A titled list on the paper: deliverables, milestones, exclusions, a checklist. */
export interface PSection { heading: string; items: string[] }
/** The paper's layout. Missing = "modern" (documents made before layouts existed). */
export type PTemplate = "kite" | "horizon" | "mono" | "modern" | "corporate" | "executive" | "aura" | "classic" | "bold";
/** The client's billing details, copied onto the document when it is made. */
export interface PBillTo { email?: string; address?: string; gstin?: string }
export interface PEvent { at: string; who: PWho; text: string }
export interface PDoc {
  clientId?: string;
  id: string;
  kind: PKind;
  number: string;
  title: string;
  /** The company the document is for (matches the client portal's company). */
  client: string;
  /** The person who signs or pays. */
  contact: string;
  leadId?: string;
  /** Invoices: the project payment this one asks for (paying it marks that payment paid). Handover notes: the project they close. */
  projectId?: string;
  milestoneId?: string;
  /** The studio's latest reminder, shown in the client's portal until they act. */
  reminder?: { at: string; note?: string };
  /** The document this one came from: a contract from its proposal, a receipt from its invoice. */
  parentId?: string;
  stage: PStage;
  /** Only proposals, contracts and NDAs are signed. Invoices and receipts never ask for a signature. */
  needsSignature: boolean;
  /** Work lines before GST. */
  lines: PLine[];
  gstRate: number;
  terms: string[];
  created: string;
  due?: string;
  views: number;
  signedBy?: string;
  signedAt?: string;
  paidAt?: string;
  paidVia?: PayVia;
  /** Invoices: ids of the studio's payment methods (Money → Where you get paid) the client may use. Empty or missing = all of them. */
  payTo?: string[];
  /** What the client asked to change, or why they declined. */
  note?: string;
  /** The Tools generator that made it ("sow", "retainer"…); names the paper when set. */
  tool?: string;
  /** Opening paragraph under the title. */
  intro?: string;
  sections?: PSection[];
  template?: PTemplate;
  billTo?: PBillTo;
  /** The client says an open invoice is paid; it stays open until the studio confirms it. */
  claim?: PayClaim;
  history: PEvent[];
}
/** How the client says they paid: a reference (UTR) and a proof file sent in Messages, both optional. */
export interface PayClaim { at: string; via: "upi" | "bank" | "netbanking" | "cash"; method?: string; ref?: string; proof?: string }
export interface PPayment { id: string; docId: string; number: string; client: string; amount: number; via: PayVia; at: string }
export interface Pipeline { leads: Lead[]; docs: PDoc[]; payments: PPayment[]; counters: Record<PKind, number> }

export const emptyPipeline: Pipeline = { leads: [], docs: [], payments: [], counters: { proposal: 0, contract: 0, nda: 0, invoice: 0, receipt: 0 } };

export const kindName: Record<PKind, string> = { proposal: "Proposal", contract: "Contract", nda: "NDA", invoice: "Invoice", receipt: "Receipt" };
/** Tools that write onto a base kind under their own name (a scope of work is a contract the client signs). */
export const toolLabel: Record<string, string> = { quote: "Quotation", sow: "Scope of work", change: "Change request", brief: "Onboarding brief", handover: "Handover note", retainer: "Retainer agreement", request: "Payment request" };
/** What the paper is called: the tool's name when a tool made it, else its kind. */
export const docLabel = (d: Pick<PDoc, "kind" | "tool">) => (d.tool && toolLabel[d.tool]) || kindName[d.kind];
export const kindPlural: Record<PKind, string> = { proposal: "Proposals", contract: "Contracts", nda: "NDAs", invoice: "Invoices", receipt: "Receipts" };
export const kindPrefix: Record<PKind, string> = { proposal: "PRO", contract: "CON", nda: "NDA", invoice: "INV", receipt: "RCT" };
/** Signing is part of the document itself: only agreements are signed. */
export const signedKind = (k: PKind) => k === "proposal" || k === "contract" || k === "nda";
export const payVia: { id: PayVia; label: string }[] = [
  { id: "upi", label: "UPI" }, { id: "bank", label: "Bank transfer" }, { id: "card", label: "Card" }, { id: "netbanking", label: "Net banking" }, { id: "cash", label: "Cash" },
];

const DAY = 86_400_000;
const lineId = () => `ln-${Math.random().toString(36).slice(2, 9)}`;
export const addDays = (iso: string, days: number) => new Date(Date.parse(iso) + days * DAY).toISOString();

/* ---------- money ---------- */

export function totals(d: Pick<PDoc, "lines" | "gstRate">) {
  const sub = d.lines.reduce((s, l) => s + l.amount, 0);
  const gst = Math.round(sub * d.gstRate);
  return { sub, gst, total: sub + gst };
}
export const totalOf = (d: Pick<PDoc, "lines" | "gstRate">) => totals(d).total;

/** Splits `value` into parts by weight; the parts are whole rupees and add up exactly. */
export function splitByWeight(value: number, weights: number[]) {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const parts = weights.map((w) => Math.floor((value * w) / sum));
  const rest = value - parts.reduce((a, b) => a + b, 0);
  if (parts.length) parts[parts.length - 1]! += rest;
  return parts;
}

/* ---------- Lee: drafts that save typing ---------- */

const phasePlans: { test: RegExp; phases: [string, number][] }[] = [
  { test: /store|shop|commerce|catalogue|catalog/i, phases: [["Discovery & product setup", 15], ["Store design", 30], ["Build, payments & shipping", 40], ["Launch & training", 15]] },
  { test: /brand|identity|logo/i, phases: [["Research & moodboard", 25], ["Logo & identity system", 50], ["Brand guidelines", 25]] },
  { test: /app|portal|booking|dashboard|platform/i, phases: [["Discovery & user flows", 15], ["UI design", 30], ["Build", 40], ["Testing & launch", 15]] },
  { test: /audit|review|research/i, phases: [["Audit", 60], ["Report & recommendations", 40]] },
  { test: /landing|website|site|web/i, phases: [["Discovery & content plan", 20], ["Design", 35], ["Build", 35], ["Launch", 10]] },
];
/** Lee splits an enquiry into priced phases, from what the lead needs. */
export function draftLines(need: string, value: number): PLine[] {
  const plan = phasePlans.find((p) => p.test.test(need))?.phases ?? [["Discovery", 20], ["Design & build", 65], ["Delivery & handover", 15]];
  const amounts = splitByWeight(Math.max(0, Math.round(value)), plan.map(([, w]) => w));
  return plan.map(([label], i) => ({ id: lineId(), label, amount: amounts[i] ?? 0 }));
}

export const defaultTerms: Record<PKind, string[]> = {
  proposal: ["Valid for 14 days.", "Includes 2 rounds of revisions per phase.", "50% advance to start, 50% on delivery."],
  contract: ["Work starts once the advance is paid.", "2 revision rounds included; extra rounds billed separately.", "You own the final files once paid in full.", "Either side can end the contract with 7 days' notice; finished work is billed."],
  nda: ["Both sides keep each other's business information private.", "Lasts 2 years from signing.", "Doesn't cover information that's already public."],
  invoice: ["Pay by UPI or bank transfer.", "Please quote the invoice number with your payment."],
  receipt: ["Thank you. This receipt confirms your payment."],
};

/** A friendly (or, when it's late, firmer) reminder, ready to send. */
export function leeReminder(d: PDoc, studio: string, now: string): string {
  const first = d.contact.split(" ")[0] || d.contact;
  const late = overdueDays(d, now);
  if (d.kind === "invoice") {
    const amt = "₹" + totalOf(d).toLocaleString("en-IN");
    return late > 0
      ? `Hi ${first}, invoice ${d.number} for ${amt} was due ${late} day${late === 1 ? "" : "s"} ago. Could you take a look today? You can pay it from your portal. Thanks! — ${studio}`
      : `Hi ${first}, a gentle reminder that invoice ${d.number} for ${amt} is due${d.due ? ` on ${shortDate(d.due)}` : " soon"}. You can pay it from your portal whenever you are ready. — ${studio}`;
  }
  return d.views > 1
    ? `Hi ${first}, I saw you had a look at the ${kindName[d.kind].toLowerCase()} — happy to walk through anything on a 10-minute call. Otherwise you can sign it right here in your portal. — ${studio}`
    : `Hi ${first}, sharing the ${kindName[d.kind].toLowerCase()} (${d.number}) again in case it got buried. It takes about a minute to review and sign. — ${studio}`;
}

/** First reply / follow-up for a lead, by where it stands. */
export function leeFollowUp(l: Lead, studio: string): string {
  const first = l.name.split(" ")[0] || l.name;
  // What they need, only when it reads like a short description ("a new website"); otherwise "your project",
  // so a one-word or long enquiry never gives "thanks for reaching out about you!".
  const words = l.need.trim().split(/\s+/).filter(Boolean);
  const need = words.length >= 2 && words.length <= 8 && !/[.!?\n]/.test(l.need.trim()) && l.need.trim() !== "New enquiry" ? l.need.trim().toLowerCase() : "your project";
  if (l.stage === "new") return `Hi ${first}, thanks for reaching out about ${need}! I'd love to learn more. Are you free for a 20-minute call this week? — ${studio}`;
  if (l.stage === "contacted") return `Hi ${first}, great speaking with you. I'm putting together a proposal for ${need} and will share it shortly. — ${studio}`;
  if (l.stage === "proposal") return `Hi ${first}, did you get a chance to look at the proposal? Happy to adjust scope or timing to fit. — ${studio}`;
  return `Hi ${first}, excited to get started! I'll send the contract and advance invoice so we can kick off. — ${studio}`;
}

/** One line of advice for the document, when there's something worth saying. */
export function leeInsight(d: PDoc, now: string): string | null {
  const late = overdueDays(d, now);
  if (d.stage === "void") return null;
  if (d.kind === "invoice" && late > 0) return `${late} day${late === 1 ? "" : "s"} late. A short, friendly nudge today usually gets it paid this week.`;
  if (d.stage === "changes") return `${d.contact.split(" ")[0]} asked for changes: “${d.note ?? ""}”. Edit and resend — it goes back as a new version.`;
  if (d.stage === "viewed" && d.needsSignature && d.views >= 3) return `Opened ${d.views}× but not signed. That usually means a question — offer a quick call.`;
  if (d.stage === "draft") return d.kind === "invoice" ? "Ready to send. The client can pay by UPI straight from the link." : "Ready to send. The client signs it in their portal.";
  if (d.kind === "proposal" && d.stage === "signed") return "Accepted. Lee drafted the contract and advance invoice — send them together.";
  return null;
}

/* ---------- dates ---------- */

export function overdueDays(d: PDoc, now: string) {
  if (d.kind !== "invoice" || !d.due || (d.stage !== "sent" && d.stage !== "viewed")) return 0;
  return Math.max(0, Math.floor((Date.parse(now) - Date.parse(d.due)) / DAY));
}
export const isOverdue = (d: PDoc, now: string) => overdueDays(d, now) > 0;
export function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
export function ago(iso: string, now: string) {
  const s = Math.max(0, (Date.parse(now) - Date.parse(iso)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return shortDate(iso);
}

/* ---------- making documents ---------- */

/** The handover note that closes a project, if one is written. Notes saved before they were tied to a project match by client and title. */
export const handoverFor = (docs: PDoc[], project: { id: string; name: string; clientId: string }) =>
  docs.find((d) => d.tool === "handover" && d.stage !== "void" && (d.projectId ? d.projectId === project.id : d.clientId === project.clientId && d.title.includes(project.name)));

export interface DocDraft { clientId?: string; kind: PKind; title: string; client: string; contact: string; lines: { label: string; amount: number }[]; gstRate?: number; due?: string; leadId?: string; parentId?: string; projectId?: string; milestoneId?: string; needsSignature?: boolean; terms?: string[]; payTo?: string[]; tool?: string; intro?: string; sections?: PSection[]; template?: PTemplate; billTo?: PBillTo }

/** Sections without a heading or items are dropped; blank items too. */
export const cleanSections = (list: PSection[] = []) =>
  list.map((x) => ({ heading: x.heading.trim(), items: x.items.map((i) => i.trim()).filter(Boolean) })).filter((x) => x.heading && x.items.length);

export function createDoc(p: Pipeline, draft: DocDraft, now: string, who: PWho = "you"): [Pipeline, PDoc] {
  const n = p.counters[draft.kind] + 1;
  const doc: PDoc = {
    id: `doc-${draft.kind}-${n}-${Date.parse(now).toString(36)}`,
    kind: draft.kind,
    number: `${kindPrefix[draft.kind]}-${String(n).padStart(3, "0")}`,
    title: draft.title.trim() || kindName[draft.kind],
    client: draft.client.trim(),
    ...(draft.clientId ? {clientId:draft.clientId} : {}),
    contact: draft.contact.trim() || draft.client.trim(),
    stage: draft.kind === "receipt" ? "paid" : "draft",
    // Invoices and receipts never ask for a signature, whatever the caller says.
    needsSignature: signedKind(draft.kind) && (draft.needsSignature ?? true),
    lines: draft.lines.map((l) => ({ id: lineId(), label: l.label, amount: Math.max(0, Math.round(l.amount)) })),
    gstRate: draft.gstRate ?? (draft.kind === "nda" ? 0 : 0.18),
    terms: draft.terms ?? defaultTerms[draft.kind],
    created: now,
    views: 0,
    history: [{ at: now, who, text: who === "lee" ? "Drafted by Lee" : "Created" }],
    ...(draft.due ? { due: draft.due } : {}),
    ...(draft.leadId ? { leadId: draft.leadId } : {}),
    ...(draft.parentId ? { parentId: draft.parentId } : {}),
    ...(draft.projectId && draft.kind !== "receipt" ? { projectId: draft.projectId, ...(draft.kind === "invoice" && draft.milestoneId ? { milestoneId: draft.milestoneId } : {}) } : {}),
    ...(draft.kind === "invoice" && draft.payTo?.length ? { payTo: [...new Set(draft.payTo)] } : {}),
    ...(draft.tool ? { tool: draft.tool } : {}),
    ...(draft.intro?.trim() ? { intro: draft.intro.trim() } : {}),
    ...(cleanSections(draft.sections).length ? { sections: cleanSections(draft.sections) } : {}),
    ...(draft.template && draft.template !== "modern" ? { template: draft.template } : {}),
    ...(draft.billTo && Object.values(draft.billTo).some((v) => v?.trim()) ? { billTo: Object.fromEntries(Object.entries(draft.billTo).filter(([, v]) => v?.trim()).map(([k, v]) => [k, v!.trim()])) as PBillTo } : {}),
  };
  return [{ ...p, docs: [doc, ...p.docs], counters: { ...p.counters, [draft.kind]: n } }, doc];
}

/** Lee turns a lead into a priced proposal and moves the lead to "Proposal". */
export function proposalFromLead(p: Pipeline, leadId: string, now: string, gstRate?: number): [Pipeline, PDoc | null] {
  const lead = p.leads.find((l) => l.id === leadId);
  if (!lead) return [p, null];
  const existing = p.docs.find((d) => d.leadId === leadId && d.kind === "proposal" && d.stage !== "void" && d.stage !== "declined");
  if (existing) return [p, existing];
  const [next, doc] = createDoc(p, {
    kind: "proposal", title: lead.need, client: lead.company === "—" ? lead.name : lead.company, contact: lead.name,
    lines: draftLines(lead.need, lead.value), leadId, due: addDays(now, 14),
    ...(lead.clientId ? { clientId: lead.clientId } : {}),
    ...(gstRate !== undefined ? { gstRate } : {}),
  }, now, "lee");
  return [updateLead(next, leadId, { stage: "proposal", next: "Send the proposal" }), doc];
}

export function updateLead(p: Pipeline, id: string, patch: Partial<Lead>): Pipeline {
  return { ...p, leads: p.leads.map((l) => (l.id === id ? { ...l, ...patch } : l)) };
}

/* ---------- moving documents ---------- */

const log = (d: PDoc, at: string, who: PWho, text: string): PDoc => ({ ...d, history: [...d.history, { at, who, text }] });
const put = (p: Pipeline, d: PDoc): Pipeline => ({ ...p, docs: p.docs.map((x) => (x.id === d.id ? d : x)) });
const find = (p: Pipeline, id: string) => p.docs.find((d) => d.id === id);

export type DocPatch = Partial<Pick<PDoc, "title" | "lines" | "gstRate" | "due" | "terms" | "contact" | "needsSignature" | "intro" | "sections" | "template" | "client" | "clientId" | "billTo" | "payTo" | "projectId" | "milestoneId">>;
/** Edits a draft (or a document the client asked to change). A portal recipient, once set, never changes. Empty optional fields are removed. */
export function editDoc(p: Pipeline, id: string, patch: DocPatch): Pipeline {
  const d = find(p, id);
  if (!d || (d.stage !== "draft" && d.stage !== "changes")) return p;
  if (patch.clientId !== undefined && d.clientId && patch.clientId !== d.clientId) return p;
  const next: PDoc = { ...d, ...patch };
  next.needsSignature = signedKind(d.kind) && next.needsSignature;
  if (next.billTo && !Object.values(next.billTo).some((v) => v?.trim())) delete next.billTo;
  if (!next.intro?.trim()) delete next.intro;
  if (next.sections && !next.sections.length) delete next.sections;
  if (next.payTo && (d.kind !== "invoice" || !next.payTo.length)) delete next.payTo;
  if (!next.due) delete next.due;
  if (!next.projectId) delete next.projectId;
  if (!next.milestoneId || d.kind !== "invoice") delete next.milestoneId;
  return put(p, next);
}

export function sendDoc(p: Pipeline, id: string, now: string, channel = "client portal"): Pipeline {
  const d = find(p, id);
  if (!d || (d.stage !== "draft" && d.stage !== "changes")) return p;
  const resend = d.stage === "changes";
  const { reminder: _previousReminder, ...current } = d;
  let next: Pipeline = put(p, log({ ...current, stage: "sent", views: 0 }, now, "you", `${resend ? "Revised and resent" : "Sent"} by ${channel}`));
  if (d.leadId && d.kind === "proposal") next = updateLead(next, d.leadId, { stage: "proposal", next: "Waiting for them to review" });
  return next;
}

export function viewDoc(p: Pipeline, id: string, now: string): Pipeline {
  const d = find(p, id);
  if (!d || (d.stage !== "sent" && d.stage !== "viewed")) return p;
  return put(p, log({ ...d, stage: "viewed", views: d.views + 1 }, now, "client", "Opened by client"));
}

/** Puts a reminder on the document, which the client's portal shows. */
export function nudgeDoc(p: Pipeline, id: string, now: string, note = ""): Pipeline {
  const d = find(p, id);
  if (!d || (d.stage !== "sent" && d.stage !== "viewed")) return p;
  if (d.claim) return p;
  const reminder = { at: now, ...(note.trim() ? { note: note.trim().slice(0, 1000) } : {}) };
  return put(p, log({ ...d, reminder }, now, "you", "Reminder sent to their portal"));
}

/**
 * The client signs. A signed proposal wins the lead and Lee prepares the onboarding pack
 * (contract + advance invoice) as drafts, so the studio reviews and sends them in one tap.
 */
export function signDoc(p: Pipeline, id: string, name: string, now: string): Pipeline {
  const d = find(p, id);
  if (!d || !d.needsSignature || (d.stage !== "sent" && d.stage !== "viewed")) return p;
  let next = put(p, log({ ...d, stage: "signed", signedBy: name.trim(), signedAt: now }, now, "client", `Signed by ${name.trim()}`));
  if (d.kind === "proposal") {
    if (d.leadId) next = updateLead(next, d.leadId, { stage: "won", next: "Send contract & advance invoice" });
    next = onboardingPack(next, id, now);
  }
  return next;
}

/** The client signed a proposal in their portal: win the lead and draft the onboarding pack, as signDoc does. */
export function afterClientSigned(p: Pipeline, id: string, now: string): Pipeline {
  const d = find(p, id);
  if (!d || d.kind !== "proposal" || d.stage !== "signed") return p;
  const next = d.leadId ? updateLead(p, d.leadId, { stage: "won", next: "Send contract & advance invoice" }) : p;
  return onboardingPack(next, id, now);
}

/** Contract + 50% advance invoice drafted from an accepted proposal (skipped if they already exist). */
export function onboardingPack(p: Pipeline, proposalId: string, now: string): Pipeline {
  const prop = find(p, proposalId);
  if (!prop) return p;
  let next = p;
  const kids = p.docs.filter((d) => d.parentId === proposalId && d.stage !== "void");
  if (!kids.some((d) => d.kind === "contract")) {
    [next] = createDoc(next, { kind: "contract", ...(prop.clientId?{clientId:prop.clientId}:{}), title: prop.title, client: prop.client, contact: prop.contact, lines: prop.lines, gstRate: prop.gstRate, parentId: proposalId, ...(prop.leadId ? { leadId: prop.leadId } : {}) }, now, "lee");
  }
  if (!kids.some((d) => d.kind === "invoice")) {
    const advance = Math.round(totals(prop).sub / 2);
    [next] = createDoc(next, { kind: "invoice", ...(prop.clientId?{clientId:prop.clientId}:{}), title: `Advance · ${prop.title}`, client: prop.client, contact: prop.contact, lines: [{ label: `50% advance for ${prop.title}`, amount: advance }], gstRate: prop.gstRate, due: addDays(now, 7), parentId: proposalId, ...(prop.leadId ? { leadId: prop.leadId } : {}) }, now, "lee");
  }
  return next;
}

/** Drafts that came from the same accepted proposal (the onboarding pack). */
export function packFor(p: Pipeline, proposalId: string) {
  return p.docs.filter((d) => d.parentId === proposalId && d.stage !== "void");
}

export function requestChanges(p: Pipeline, id: string, note: string, now: string): Pipeline {
  const d = find(p, id);
  if (!d || (d.stage !== "sent" && d.stage !== "viewed")) return p;
  let next = put(p, log({ ...d, stage: "changes", note: note.trim() }, now, "client", `Asked for changes: “${note.trim()}”`));
  if (d.leadId && d.kind === "proposal") next = updateLead(next, d.leadId, { next: "Revise the proposal" });
  return next;
}

export function declineDoc(p: Pipeline, id: string, reason: string, now: string): Pipeline {
  const d = find(p, id);
  if (!d || (d.stage !== "sent" && d.stage !== "viewed")) return p;
  let next = put(p, log({ ...d, stage: "declined", note: reason.trim() }, now, "client", `Declined${reason.trim() ? `: “${reason.trim()}”` : ""}`));
  if (d.leadId && d.kind === "proposal") next = updateLead(next, d.leadId, { stage: "lost", next: "Declined the proposal" });
  return next;
}

/** An invoice is paid: the payment is recorded and a receipt is issued. */
export function payDoc(p: Pipeline, id: string, via: PayVia, now: string, who: PWho = "client"): Pipeline {
  const d = find(p, id);
  if (!d || d.kind !== "invoice" || (d.stage !== "sent" && d.stage !== "viewed")) return p;
  const amount = totalOf(d);
  const label = payVia.find((v) => v.id === via)?.label ?? via;
  let next = put(p, log({ ...d, stage: "paid", paidAt: now, paidVia: via }, now, who, who === "client" ? `Paid by ${label}` : `Payment recorded (${label})`));
  next = { ...next, payments: [{ id: `pay-${d.id}`, docId: d.id, number: d.number, client: d.client, amount, via, at: now }, ...next.payments] };
  const [withReceipt, receipt] = createDoc(next, { kind: "receipt", ...(d.billTo ? { billTo: d.billTo } : {}), ...(d.template ? { template: d.template } : {}), ...(d.clientId?{clientId:d.clientId}:{}), title: `Payment for ${d.number}`, client: d.client, contact: d.contact, lines: d.lines, gstRate: d.gstRate, parentId: d.id }, now, "lee");
  return put(withReceipt, { ...receipt, paidAt: now, paidVia: via, history: [{ at: now, who: "lee", text: `Issued automatically for ${d.number}` }] });
}

/** The client says they paid an open invoice (the portal saves this on the server; /demo uses it here). */
export function claimPaid(p: Pipeline, id: string, claim: Omit<PayClaim, "at">, now: string): Pipeline {
  const d = find(p, id);
  if (!d || d.kind !== "invoice" || (d.stage !== "sent" && d.stage !== "viewed")) return p;
  return put(p, log({ ...d, claim: { ...claim, at: now } }, now, "client", "Says it is paid"));
}

/** The studio confirms a payment the client reported: recorded as theirs, with the way they paid. */
export function confirmClaim(p: Pipeline, id: string, now: string): Pipeline {
  const d = find(p, id);
  if (!d?.claim) return p;
  const via: PayVia = d.claim.via === "cash" ? "cash" : d.claim.via;
  return payDoc(p, id, via, now, "you");
}

/** The studio hasn't received the money the client reported: the invoice goes back to waiting. */
export function dismissClaim(p: Pipeline, id: string, now: string): Pipeline {
  const d = find(p, id);
  if (!d?.claim || (d.stage !== "sent" && d.stage !== "viewed")) return p;
  const { claim: _gone, ...rest } = d;
  return put(p, log(rest, now, "you", "Payment not received yet"));
}

/** A document saved without a portal recipient is shared into a client's portal (only once). */
export function shareDoc(p: Pipeline, id: string, clientId: string, now: string): Pipeline {
  const d = find(p, id);
  if (!d || d.clientId) return p;
  return put(p, log({ ...d, clientId }, now, "you", d.stage === "draft" ? "Linked portal recipient" : "Shared in the client portal"));
}

/** Ties an invoice to the project payment it asks for (made before the project existed, like the advance). */
/** Files a deal's papers under the project it became, whatever stage they are at. */
export function tagProject(p: Pipeline, ids: string[], projectId: string): Pipeline {
  return { ...p, docs: p.docs.map((d) => (ids.includes(d.id) && !d.projectId ? { ...d, projectId } : d)) };
}

export function linkInvoice(p: Pipeline, id: string, projectId: string, milestoneId: string): Pipeline {
  const d = find(p, id);
  if (!d || d.kind !== "invoice" || d.stage === "void" || d.milestoneId) return p;
  return put(p, { ...d, projectId, milestoneId });
}

/** The studio marks a document signed outside the app (paper or email). */
export function markSigned(p: Pipeline, id: string, now: string): Pipeline {
  const d = find(p, id);
  if (!d || !d.needsSignature) return p;
  const ready = d.stage === "sent" || d.stage === "viewed" ? p : sendDoc(p, id, now);
  return signDoc(ready, id, `${d.contact} (offline)`, now);
}

export function voidDoc(p: Pipeline, id: string, now: string): Pipeline {
  const d = find(p, id);
  if (!d || d.stage === "paid" || d.stage === "signed" || d.stage === "void") return p;
  return put(p, log({ ...d, stage: "void" }, now, "you", "Cancelled"));
}

export function duplicateDoc(p: Pipeline, id: string, now: string): [Pipeline, PDoc | null] {
  const d = find(p, id);
  if (!d || d.kind === "receipt") return [p, null];
  return createDoc(p, {
    ...(d.clientId ? { clientId: d.clientId } : {}), kind: d.kind, title: d.title, client: d.client, contact: d.contact, lines: d.lines, gstRate: d.gstRate, terms: d.terms, needsSignature: d.needsSignature,
    ...(d.tool ? { tool: d.tool } : {}), ...(d.intro ? { intro: d.intro } : {}), ...(d.sections ? { sections: d.sections } : {}), ...(d.template ? { template: d.template } : {}), ...(d.billTo ? { billTo: d.billTo } : {}), ...(d.payTo ? { payTo: d.payTo } : {}),
  }, now);
}

/* ---------- reading ---------- */

/** What the client should do with a document: sign it, pay it, wait for the studio, or nothing. */
export type ClientAction = "sign" | "pay" | "waiting" | "done" | "read";
export function clientAction(d: PDoc): ClientAction {
  if (d.stage === "sent" || d.stage === "viewed") return d.kind === "invoice" ? (d.claim ? "waiting" : "pay") : d.needsSignature ? "sign" : "read";
  if (d.stage === "changes") return "waiting";
  if (d.stage === "signed" || d.stage === "paid") return "done";
  return "read";
}

/** What's waiting on the client in these documents, reminded ones first. */
export function waitingOnClient(docs: PDoc[], studio: string): ActionItem[] {
  return docs
    .filter((d) => (d.stage === "sent" || d.stage === "viewed") && !d.claim && (d.reminder || clientAction(d) !== "read"))
    .sort((a, b) => (b.reminder?.at ?? "").localeCompare(a.reminder?.at ?? "") || (a.due ?? "9").localeCompare(b.due ?? "9"))
    .map((d) => {
      const act = clientAction(d);
      return {
        id: d.id, kind: act === "pay" ? "Invoice" : "Follow-up", title: d.title,
        meta: `${d.number}${act === "pay" ? ` · ₹${totalOf(d).toLocaleString("en-IN")}${d.due ? ` · due ${shortDate(d.due)}` : ""}` : ""}${d.reminder ? ` · ${studio} sent a reminder` : ""}`,
        cta: act === "pay" ? "Pay" : act === "sign" ? "Sign" : "Read",
      };
    });
}

/** Documents the client can see: sent ones only (never drafts or cancelled ones). */
export function docsForClient(p: Pipeline, company: string) {
  const c = company.trim().toLowerCase();
  return p.docs.filter((d) => d.client.trim().toLowerCase() === c && d.stage !== "draft" && d.stage !== "void");
}

export function money(p: Pipeline, now: string) {
  const open = p.docs.filter((d) => d.kind === "invoice" && (d.stage === "sent" || d.stage === "viewed"));
  const month = new Date(now).toISOString().slice(0, 7);
  return {
    outstanding: open.reduce((s, d) => s + totalOf(d), 0),
    overdue: open.filter((d) => isOverdue(d, now)).reduce((s, d) => s + totalOf(d), 0),
    openCount: open.length,
    overdueCount: open.filter((d) => isOverdue(d, now)).length,
    collectedThisMonth: p.payments.filter((x) => x.at.slice(0, 7) === month).reduce((s, x) => s + x.amount, 0),
    collected: p.payments.reduce((s, x) => s + x.amount, 0),
  };
}

/* ---------- autopilot: what needs doing next ---------- */

export type Run =
  | { type: "send"; id: string }
  | { type: "sendPack"; ids: string[] }
  | { type: "nudge"; id: string }
  | { type: "nudgeAll"; ids: string[] }
  | { type: "open"; id: string }
  | { type: "draftProposal"; leadId: string }
  | { type: "openLead"; leadId: string }
  | { type: "startProject"; proposalId: string };
export interface NextAction { id: string; tone: "urgent" | "money" | "ready" | "follow"; title: string; detail: string; cta: string; run: Run }

/** The little a deal needs to know about a project to tell whether its work has been set up. */
export type DealProject = { clientId: string; name: string; startDate?: string | undefined };

/** A signed proposal whose paperwork is done but whose project nobody has set up yet. */
export function needsProject(p: Pipeline, prop: PDoc, projects: DealProject[], now: string) {
  if (prop.kind !== "proposal" || prop.stage !== "signed") return false;
  if (Date.parse(now) - Date.parse(prop.signedAt ?? prop.created) > 45 * DAY) return false;
  const pack = packFor(p, prop.id);
  if (pack.some((d) => d.stage === "draft" || (d.kind === "contract" && d.needsSignature && d.stage !== "signed"))) return false;
  if (prop.projectId || pack.some((d) => d.projectId)) return false;
  const client = prop.clientId ?? pack.find((d) => d.clientId)?.clientId;
  const signed = (prop.signedAt ?? prop.created).slice(0, 10);
  return !projects.some((x) => x.name === prop.title || (!!client && x.clientId === client && (x.startDate ?? "") >= signed));
}

/** The studio's to-do list, worked out from the paper trail. Most urgent first. */
export function nextActions(p: Pipeline, now: string, projects?: DealProject[]): NextAction[] {
  const out: NextAction[] = [];
  for (const d of p.docs.filter((x) => x.kind === "invoice" && x.claim && (x.stage === "sent" || x.stage === "viewed"))) {
    out.push({ id: `claim-${d.id}`, tone: "money", title: `${d.client} reported a payment`, detail: `${d.number} · ₹${totalOf(d).toLocaleString("en-IN")}`, cta: "Review", run: { type: "open", id: d.id } });
  }
  const late = p.docs.filter((d) => !d.claim && isOverdue(d, now));
  if (late.length > 1) out.push({ id: "late-all", tone: "urgent", title: `${late.length} invoices overdue`, detail: `₹${late.reduce((s, d) => s + totalOf(d), 0).toLocaleString("en-IN")} waiting`, cta: "Remind all", run: { type: "nudgeAll", ids: late.map((d) => d.id) } });
  else for (const d of late) out.push({ id: `late-${d.id}`, tone: "urgent", title: `${d.number} is ${overdueDays(d, now)}d late`, detail: `${d.client} · ₹${totalOf(d).toLocaleString("en-IN")}`, cta: "Remind", run: { type: "nudge", id: d.id } });

  for (const prop of p.docs.filter((d) => d.kind === "proposal" && d.stage === "signed")) {
    const pack = packFor(p, prop.id).filter((d) => d.stage === "draft");
    if (pack.length) out.push({ id: `pack-${prop.id}`, tone: "ready", title: `${prop.client} said yes`, detail: `Send ${pack.map((d) => kindName[d.kind].toLowerCase()).join(" + ")}`, cta: "Send pack", run: { type: "sendPack", ids: pack.map((d) => d.id) } });
    else if (projects && needsProject(p, prop, projects, now)) out.push({ id: `project-${prop.id}`, tone: "ready", title: `Set up ${prop.client}'s project`, detail: "Signed. Scope and prices are filled in", cta: "Set up", run: { type: "startProject", proposalId: prop.id } });
  }
  for (const d of p.docs.filter((x) => x.stage === "changes")) out.push({ id: `chg-${d.id}`, tone: "follow", title: `${d.client} asked for changes`, detail: `${d.number} · “${d.note ?? ""}”`, cta: "Revise", run: { type: "open", id: d.id } });
  for (const d of p.docs.filter((x) => x.stage === "viewed" && x.needsSignature && x.views >= 2)) out.push({ id: `view-${d.id}`, tone: "follow", title: `${d.contact.split(" ")[0]} opened ${d.number} ${d.views}×`, detail: "Not signed yet", cta: "Nudge", run: { type: "nudge", id: d.id } });
  const drafts = p.docs.filter((d) => d.stage === "draft" && !d.parentId);
  for (const d of drafts.slice(0, 3)) out.push({ id: `draft-${d.id}`, tone: "ready", title: `${d.number} is ready`, detail: `${kindName[d.kind]} · ${d.client}`, cta: "Review", run: { type: "send", id: d.id } });
  for (const l of p.leads.filter((x) => x.stage === "contacted" && !p.docs.some((d) => d.leadId === x.id && d.kind === "proposal")).slice(0, 2))
    out.push({ id: `lead-${l.id}`, tone: "follow", title: `Proposal for ${l.company === "—" ? l.name : l.company}`, detail: `Lee can draft it from “${l.need}”`, cta: "Draft", run: { type: "draftProposal", leadId: l.id } });
  for (const l of p.leads.filter((x) => x.stage === "new").slice(0, 2))
    out.push({ id: `new-${l.id}`, tone: "follow", title: `Reply to ${l.name.split(" ")[0]}`, detail: l.need, cta: "Open", run: { type: "openLead", leadId: l.id } });
  return out;
}

/* ---------- lists ---------- */

export function paginate<T>(list: T[], page: number, size: number) {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const at = Math.min(Math.max(1, page), pages);
  return { items: list.slice((at - 1) * size, at * size), page: at, pages };
}
