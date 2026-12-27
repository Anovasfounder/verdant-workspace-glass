// Tools: every generator writes a real document into the paper trail (data/pipeline.ts), so it
// shows up in Documents, the client's portal and Money like any other. A tool is a base kind
// (proposal, contract, nda, invoice) plus starting content built from the studio's own records:
// the client, their project's quote, milestones, deliverables and commitments, or the lead.
// Two tools act on documents that already exist: a receipt records a payment on an open
// invoice, a reminder nudges an unpaid invoice or an unsigned document.
// Pure functions only: tested in src/test/tools.test.ts.
import type { Lead } from "./leads";
import type { ProjectFull } from "./projects";
import { quoteTotals, milestoneAmounts, milestoneBill, paymentReady } from "./projects";
import { projectProgress } from "./project-stages";
import { defaultTerms, draftLines, splitByWeight, type PDoc, type PKind, type PSection, type PTemplate } from "./pipeline";

export type ToolId = "proposal" | "quote" | "contract" | "sow" | "nda" | "change" | "invoice" | "receipt" | "reminder" | "brief" | "handover" | "retainer";
export type ToolGroup = "Sales" | "Legal" | "Money" | "Project";
/** doc = fill in and save a new document; receipt / reminder = act on an invoice or document you already sent. */
export type ToolFlow = "doc" | "receipt" | "reminder";

export interface DocTool {
  id: ToolId; name: string; desc: string; group: ToolGroup; icon: string; keywords: string; popular?: boolean;
  kind: PKind; flow: ToolFlow;
  /** Has priced lines and a total. */
  money: boolean;
  /** Signature: true = asked by default, false = off by default, null = never (invoices). */
  sign: boolean | null;
  /** A date on the paper: due (invoices) or valid until (offers), in days from today. */
  due: { label: string; days: number[]; initial: number } | null;
  /** Can start from an open lead, not only a client. */
  fromLead: boolean;
}

const offer = { label: "Valid for", days: [7, 14, 30], initial: 14 };
export const docTools: DocTool[] = [
  { id: "proposal", name: "Proposal", desc: "Scope, timeline and price, priced from the project's quote. The client accepts by signing.", group: "Sales", icon: "presentation", keywords: "pitch offer deck scope price", popular: true, kind: "proposal", flow: "doc", money: true, sign: true, due: offer, fromLead: true },
  { id: "contract", name: "Contract", desc: "Scope, payment schedule, revisions and ownership, ready for e-sign.", group: "Legal", icon: "signature", keywords: "agreement terms esign sign legal", popular: true, kind: "contract", flow: "doc", money: true, sign: true, due: null, fromLead: false },
  { id: "invoice", name: "Invoice", desc: "Invoice from the milestones that are due, with your UPI or bank details.", group: "Money", icon: "receipt", keywords: "bill gst upi payment charge", popular: true, kind: "invoice", flow: "doc", money: true, sign: null, due: { label: "Due in", days: [0, 7, 15, 30], initial: 7 }, fromLead: false },
  { id: "quote", name: "Quotation", desc: "A quick itemised estimate before the full proposal.", group: "Sales", icon: "calculator", keywords: "estimate price quotation", kind: "proposal", flow: "doc", money: true, sign: true, due: offer, fromLead: true },
  { id: "sow", name: "Scope of work", desc: "Deliverables, milestones, what's not included and how work is accepted.", group: "Project", icon: "list", keywords: "scope deliverables milestones exclusions", kind: "contract", flow: "doc", money: true, sign: true, due: null, fromLead: false },
  { id: "nda", name: "NDA", desc: "Keeps both sides' business information private.", group: "Legal", icon: "lock", keywords: "confidential secret privacy", kind: "nda", flow: "doc", money: false, sign: true, due: null, fromLead: true },
  { id: "change", name: "Change request", desc: "Extra work outside the agreed scope, with its price and new date.", group: "Project", icon: "git", keywords: "extra scope variation addition", kind: "contract", flow: "doc", money: true, sign: true, due: { label: "Valid for", days: [3, 7, 14], initial: 7 }, fromLead: false },
  { id: "receipt", name: "Payment receipt", desc: "Record money received on an open invoice; the receipt is issued and shared.", group: "Money", icon: "badge", keywords: "paid thanks payment received record", kind: "receipt", flow: "receipt", money: true, sign: null, due: null, fromLead: false },
  { id: "reminder", name: "Payment reminder", desc: "A polite nudge for an unpaid invoice or an unsigned document, shown in the client portal.", group: "Money", icon: "bell", keywords: "due late overdue nudge follow up", kind: "invoice", flow: "reminder", money: false, sign: null, due: null, fromLead: false },
  { id: "brief", name: "Onboarding brief", desc: "What you need from the client and the kickoff checklist.", group: "Project", icon: "clipboard", keywords: "kickoff onboarding questionnaire start", kind: "contract", flow: "doc", money: false, sign: false, due: null, fromLead: false },
  { id: "handover", name: "Handover note", desc: "What was delivered, where it lives and how support works; the client signs off.", group: "Project", icon: "package", keywords: "delivery files final logins sign off", kind: "contract", flow: "doc", money: false, sign: true, due: null, fromLead: false },
  { id: "retainer", name: "Retainer agreement", desc: "Monthly hours, fee, extra-hour rate and rollover.", group: "Legal", icon: "repeat", keywords: "monthly hours subscription maintenance", kind: "contract", flow: "doc", money: true, sign: true, due: null, fromLead: false },
];
export const toolById = (id: string) => docTools.find((t) => t.id === id);

/* ---------- the styles ---------- */
// "classic" and "bold" are retired from the picker; documents already saved with them still render.
export interface DocTemplate { id: PTemplate; name: string; note: string }
export const docTemplates: DocTemplate[] = [
  { id: "kite", name: "Kite", note: "A real kite on a pale sky, blue accents" },
  { id: "horizon", name: "Horizon", note: "Glowing dotted horizon, cream pages" },
  { id: "mono", name: "Mono", note: "Black and white, stippled light" },
];
/** The style a new paper starts on. Older styles (Aura, Corporate, Executive, Modern, Classic, Bold) still draw for papers saved with them. */
export const DEFAULT_TEMPLATE: PTemplate = "kite";
/** Aura's two-weight title: "Project" thin over "Proposal" bold; "Payment receipt" splits after the first word. */
export function auraWords(label: string, kind: PKind): [string, string] {
  if (kind === "proposal" && label === "Proposal") return ["Project", "Proposal"];
  const words = label.trim().split(/\s+/);
  return words.length > 1 ? [words[0]!, words.slice(1).join(" ")] : ["", label];
}
/* ---------- starting content ---------- */

/** Who the document is for, from a client record or a lead. */
export interface Party { company: string; contact: string; clientId?: string; leadId?: string; email?: string; address?: string; gstin?: string }
export interface SeedInput { party: Party | null; project: ProjectFull | null; lead: Lead | null; studio: string; /** Does the studio charge GST? Missing = it hasn't said. */ gst?: boolean | undefined; /** Invoices: the project payment being asked for; null = other work. Missing = whatever is due. */ paymentId?: string | null | undefined }
export interface DraftLine { label: string; amount: number }
export interface ToolDraft { title: string; intro: string; lines: DraftLine[]; sections: PSection[]; terms: string[]; gst: boolean; sign: boolean; dueDays: number | null }
export interface RetainerPlan { hours: number; fee: number; rate: number; rollover: boolean }

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

/** The project's quote as document lines (quantity folded into the label, any discount spread across lines). */
export function projectLines(p: ProjectFull | null): DraftLine[] {
  if (!p) return [];
  const items = p.quote.items.filter((i) => i.label.trim() && i.qty > 0 && i.rate > 0);
  if (!items.length) return [];
  const raw = items.map((i) => i.qty * i.rate);
  const { taxable } = quoteTotals(p.quote);
  const amounts = taxable === raw.reduce((a, b) => a + b, 0) ? raw : splitByWeight(taxable, raw);
  return items.map((i, n) => ({ label: i.qty > 1 ? `${i.label} × ${i.qty}` : i.label, amount: amounts[n] ?? 0 }));
}
/** The project's value before GST (quote after discount). */
export const projectValue = (p: ProjectFull | null) => (p ? quoteTotals(p.quote).taxable : 0);

/** Milestones with their share of the quote: "Design — 40% · ₹40,000 · 12 Jan". */
export function milestoneItems(p: ProjectFull | null, withMoney = true): string[] {
  if (!p?.milestones.length) return [];
  const value = projectValue(p);
  const amounts = milestoneAmounts(value, p.milestones.map((m) => m.share));
  return p.milestones.map((m, i) => [m.label, `${m.share}%`, withMoney && value ? inr(amounts[i] ?? 0) : "", m.due ? `due ${m.due}` : ""].filter(Boolean).join(" · "));
}

/** Invoice lines: the milestones that are due now; use the full quote only if there is no milestone plan. */
export function invoiceLines(p: ProjectFull | null): DraftLine[] {
  if (!p) return [];
  const value = projectValue(p);
  const due = p.milestones.map((m, i) => ({ m, i })).filter(({ m }) => m.status === "due");
  if (value && due.length) {
    const amounts = milestoneAmounts(value, p.milestones.map((m) => m.share));
    return due.map(({ m, i }) => ({ label: `${m.label} (${m.share}% of ${p.name})`, amount: amounts[i] ?? 0 }));
  }
  return p.milestones.length ? [] : projectLines(p);
}

/** Another invoice that already asks for this project payment, drafts included. `own` is the invoice being written. */
export const invoiceFor = (docs: PDoc[], projectId: string, paymentId: string, own?: string | null) => {
  const on = docs.filter((d) => d.id !== own && d.kind === "invoice" && d.projectId === projectId && d.milestoneId === paymentId && d.stage !== "void");
  return on.find((d) => d.stage !== "draft") ?? on[0];
};
/** Project payments an invoice can still ask for: not paid, and not already sent on another invoice. */
export function openPayments(p: ProjectFull | null, docs: PDoc[], own?: string | null) {
  return (p?.milestones ?? []).filter((m) => m.status !== "paid" && (invoiceFor(docs, p!.id, m.id, own)?.stage ?? "draft") === "draft");
}
/** The one to start with: marked due, or the next one the work has reached. Null when nothing is ready to bill. */
export function suggestedPayment(p: ProjectFull | null, docs: PDoc[]): string | null {
  if (!p) return null;
  const open = openPayments(p, docs);
  const next = p.milestones[paymentReady(p, projectProgress(p))];
  return (open.find((m) => m.status === "due") ?? open.find((m) => m.id === next?.id))?.id ?? null;
}
/** Title and line for one project payment. */
export function paymentDraft(p: ProjectFull, id: string): Pick<ToolDraft, "title" | "lines"> | null {
  const m = p.milestones.find((x) => x.id === id);
  return m ? { title: `${m.label} · ${p.name}`, lines: [{ label: `${m.label} (${m.share}% of ${p.name})`, amount: milestoneBill(p, id) }] } : null;
}

export function retainerParts(plan: RetainerPlan, deliverables: string[] = [], gst = false): { lines: DraftLine[]; sections: PSection[] } {
  return {
    lines: [{ label: `Monthly retainer · ${plan.hours} hours`, amount: plan.fee }],
    sections: [
      { heading: "Included each month", items: deliverables.length ? deliverables : ["Design and development support", "Updates, fixes and small improvements", "A short monthly note on what was done"] },
      { heading: "How hours work", items: [
        `${plan.hours} hours a month for ${inr(plan.fee)}${gst ? " before GST" : ""}`,
        plan.rate > 0 ? `Extra hours at ${inr(plan.rate)} an hour, only after you approve them` : "Extra hours only after you approve them",
        plan.rollover ? "Unused hours roll over to the next month, once" : "Unused hours don't roll over",
      ] },
    ],
  };
}
export const defaultRetainer = (p: ProjectFull | null): RetainerPlan => {
  const rate = p?.commitments.extraRevisionRate || 0;
  return { hours: 20, fee: rate ? rate * 20 : 0, rate, rollover: false };
};

const sec = (heading: string, items: (string | false | null | undefined)[]): PSection => ({ heading, items: items.filter((x): x is string => !!x && !!x.trim()) });

/** The first draft of a document, from what the studio already has on record. Everything stays editable. */
export function seedDraft(tool: DocTool, { party, project: p, lead, studio, gst: charges, paymentId }: SeedInput): ToolDraft {
  const company = party?.company || "the client";
  const name = p?.name || lead?.need || "";
  const c = p?.commitments;
  const revisions = c?.revisions ?? 2;
  const lines = projectLines(p);
  const priced = lines.length ? lines : lead && lead.value > 0 ? draftLines(lead.need, lead.value).map(({ label, amount }) => ({ label, amount })) : [];
  const gst = charges !== false && (p ? p.quote.gst : !!charges);
  const base: ToolDraft = { title: name, intro: "", lines: [], sections: [], terms: [...defaultTerms[tool.kind]], gst, sign: tool.sign ?? false, dueDays: tool.due?.initial ?? null };
  const timeline = sec("Timeline", [p?.start && `Starts ${p.start}`, p?.due && `Delivered by ${p.due}`, ...milestoneItems(p, false)]);
  const support = c ? [`${revisions} rounds of revisions included${c.extraRevisionRate ? `; extra rounds at ${inr(c.extraRevisionRate)} each` : ""}`, c.responseHours ? `Replies within ${c.responseHours} hours${c.channel ? ` on ${c.channel}` : ""}` : "", c.supportDays ? `${c.supportDays} days of support after delivery` : ""] : [];

  switch (tool.id) {
    case "proposal":
      return { ...base, lines: priced,
        intro: p?.brief?.trim() || (name ? `How we'll deliver ${name.toLowerCase()} for ${company}: what you get, when, and what it costs.` : ""),
        sections: [sec("What you get", p?.deliverables ?? []), timeline, sec("Payment plan", milestoneItems(p))],
        terms: ["Valid until the date above.", `Includes ${revisions} rounds of revisions per phase.`, p?.paymentTerms?.trim() || "50% advance to start, 50% on delivery."] };
    case "quote":
      return { ...base, lines: priced, title: name ? `Quotation · ${name}` : "Quotation",
        intro: name ? `An itemised estimate for ${name.toLowerCase()}. Accept it here and we'll schedule the work.` : "",
        sections: [sec("Included", p?.deliverables ?? []), sec("Not included", ["Anything not listed above, quoted separately", "Third-party costs such as domains, hosting, plugins and stock assets"])],
        terms: ["Valid until the date above.", gst ? "Prices are in INR; GST at 18% is added where shown." : "Prices are in INR.", "Work is scheduled once you accept and the advance is paid."] };
    case "contract":
      return { ...base, lines: priced,
        intro: name ? `This contract covers ${name} between ${studio || "the studio"} and ${company}.` : "",
        sections: [sec("Scope", p?.deliverables ?? []), timeline, sec("Payment schedule", [...milestoneItems(p), p?.paymentTerms]), sec("Revisions and support", support)],
        terms: [...defaultTerms.contract] };
    case "sow":
      return { ...base, lines: priced, title: name ? `Scope of work · ${name}` : "Scope of work",
        intro: p?.brief?.trim() || "",
        sections: [
          sec("Deliverables", p?.deliverables ?? []),
          sec("Milestones", milestoneItems(p)),
          sec("You provide", p?.requirements.map((r) => r.text) ?? []),
          sec("Not included", ["New pages, screens or features not listed above", "Copywriting, photography and translation unless listed", "Third-party costs such as domains, hosting, plugins and stock assets"]),
          sec("Acceptance", [`Each milestone is reviewed in the client portal; ${revisions} revision rounds are included`, "A milestone counts as accepted when you approve it, or 5 working days after delivery without feedback"]),
        ],
        terms: ["Changes to this scope go through a signed change request.", "Dates move if feedback or materials arrive late."] };
    case "nda":
      return { ...base, title: "Mutual non-disclosure agreement",
        intro: `${studio || "The studio"} and ${company} will share information while working${name ? ` on ${name}` : " together"}. Both sides agree to keep it private.`,
        sections: [
          sec("What stays private", ["Business plans, pricing, finances and customer lists", "Designs, code, files and logins shared for the work", "Anything either side marks as confidential"]),
          sec("What it doesn't cover", ["Information that is already public", "Information either side already had or builds independently", "Disclosure required by law"]),
        ] };
    case "change":
      return { ...base, title: name ? `Change request · ${name}` : "Change request", lines: [{ label: "", amount: 0 }],
        intro: name ? `Work asked for outside the agreed scope of ${name}. Nothing changes until you approve it.` : "Work asked for outside the agreed scope. Nothing changes until you approve it.",
        sections: [sec("What changes", []), sec("Effect on timeline", [p?.due && `Current delivery date: ${p.due}`])],
        terms: ["Work on these changes starts once you approve this request.", "Billed with the next invoice.", "Everything else in the original agreement stays the same."] };
    case "invoice": {
      const pay = p && paymentId ? paymentDraft(p, paymentId) : null;
      const inv = paymentId === undefined ? invoiceLines(p) : p?.milestones.length ? [] : projectLines(p);
      return { ...base, lines: pay?.lines ?? (p ? inv : priced), title: pay?.title ?? name,
        terms: [...defaultTerms.invoice, ...(p?.paymentTerms?.trim() ? [p.paymentTerms.trim()] : [])] };
    }
    case "retainer": {
      const parts = retainerParts(defaultRetainer(p), p?.deliverables ?? [], gst);
      return { ...base, ...parts, title: name ? `Monthly retainer · ${name}` : "Monthly retainer",
        intro: `Ongoing monthly support for ${company}, with a fixed number of hours and a clear rate for anything extra.`,
        terms: ["Billed monthly in advance.", "Minimum term of 3 months; after that either side can end it with 30 days' notice.", "Urgent requests are answered within 1 working day."] };
    }
    case "brief":
      return { ...base, title: name ? `Kickoff brief · ${name}` : "Kickoff brief",
        intro: `Welcome aboard. This lists what we need from ${company} to start${name ? ` ${name}` : ""}, and what happens in the first week.`,
        sections: [
          sec("About the project", [p?.brief]),
          sec("What we need from you", p?.requirements.length ? p.requirements.map((r) => r.text) : ["Logo and brand files", "Content and images", "Logins: domain, hosting, social accounts", "One person who approves work"]),
          sec("Kickoff checklist", ["Kickoff call booked", "Portal access set up", "Advance invoice paid", "Timeline agreed"]),
        ],
        terms: [] };
    case "handover":
      return { ...base, title: name ? `Handover · ${name}` : "Handover",
        intro: name ? `${name} is complete. Here's what was delivered, where it lives and how support works. Signing confirms sign-off.` : "",
        sections: [
          sec("Delivered", p?.deliverables ?? []),
          sec("Where it lives", p?.links.map((l) => `${l.label}: ${l.url}`) ?? []),
          sec("Support", [c?.supportDays ? `${c.supportDays} days of support from sign-off` : "", c?.responseHours ? `Replies within ${c.responseHours} hours` : ""]),
          sec("Next steps", ["Change the passwords of any logins shared during the project", "Keep a copy of the final files"]),
        ],
        terms: ["Signing confirms the work is delivered as agreed.", "Support covers fixes to delivered work, not new features."] };
    default:
      return base;
  }
}
