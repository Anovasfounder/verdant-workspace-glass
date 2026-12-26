// The document writer's shapes and pure helpers: what is sent to the model, what comes back,
// and a check for figures the model made up. Tested in src/test/doc-writer.test.ts.
// The model only ever writes words (title, introduction, sections, terms). Prices, GST and
// dates on the paper come from the form and are never taken from its answer.
import { z } from "zod";
import type { PSection } from "./pipeline";
import type { ProjectFull } from "./projects";
import type { Lead } from "./leads";
import type { DraftLine, Party, ToolId } from "./tools";

export interface Words { title: string; intro: string; sections: PSection[]; terms: string[] }

const words = z.object({
  title: z.string().max(200),
  intro: z.string().max(3000),
  sections: z.array(z.object({ heading: z.string().max(200), items: z.array(z.string().max(1000)).max(20) })).max(10),
  terms: z.array(z.string().max(1000)).max(20),
});

export const written = words.extend({
  note: z.string().max(400).describe("One short sentence to the writer: what you wrote or changed, or what is still missing"),
});
export type Written = z.infer<typeof written>;

export const writeRequest = z.object({
  tool: z.enum(["proposal", "quote", "contract", "sow", "nda", "change", "invoice", "brief", "handover", "retainer"]),
  facts: z.string().max(8000),
  draft: words,
  instruction: z.string().trim().max(500),
});
export type WriteRequest = z.infer<typeof writeRequest>;

/* ---------- AI edits on a selection (the text boxes' popover, RewindField.tsx) ---------- */

/** Tones are one-at-a-time; actions stack on the result. Labels are what the history shows. */
export const rephraseTones = [
  { id: "warmer", label: "Warmer" },
  { id: "formal", label: "Formal" },
  { id: "simpler", label: "Simpler" },
  { id: "confident", label: "Confident" },
] as const;
export const rephraseActions = [
  { id: "shorter", label: "Shorter" },
  { id: "longer", label: "Longer" },
  { id: "rewrite", label: "Rewrite" },
] as const;
export type RephraseMove = (typeof rephraseTones)[number]["id"] | (typeof rephraseActions)[number]["id"];
const moves = [...rephraseTones, ...rephraseActions].map((m) => m.id) as [RephraseMove, ...RephraseMove[]];

/** What each move asks of the model. */
export const moveAsks: Record<RephraseMove, string> = {
  warmer: "Make it warmer and more personal, still professional.",
  formal: "Make it more formal and precise.",
  simpler: "Use simpler, plainer words and shorter sentences.",
  confident: "Make it more confident and direct. No hedging.",
  shorter: "Make it noticeably shorter. Keep the meaning.",
  longer: "Make it a little longer and more specific, using only what the text and context already say.",
  rewrite: "Rewrite it in fresh words with the same meaning and length.",
};

export const rephraseRequest = z.object({
  tool: z.enum(["proposal", "quote", "contract", "sow", "nda", "change", "invoice", "brief", "handover", "retainer", "reminder"]).optional(),
  move: z.enum(moves),
  text: z.string().trim().min(1).max(2000),
  before: z.string().max(2000),
  after: z.string().max(2000),
});
export type RephraseRequest = z.infer<typeof rephraseRequest>;
export const rephrased = z.object({ text: z.string().max(4000).describe("Only the replacement for the SELECTION") });

/** Numbers in `next` that appear in none of `known`: shown as "check these" under the box. */
export const unknownFigures = (next: string, ...known: string[]) => {
  const k = new Set(figures(known.join("\n")));
  return [...new Set(figures(next))].filter((n) => !k.has(n));
};

/** What a good one of each contains, so the writer keeps to what matters for that paper. */
export const briefs: Record<WriteRequest["tool"], string> = {
  proposal: "A proposal that wins the work. Sections: the goal in the client's terms, what they get, how you'll work (short phases), timeline, payment plan. Terms: validity, revisions, payment.",
  quote: "A quotation: short. Sections: what's included, what's not included. Terms: validity, tax, when work is scheduled.",
  contract: "A services contract in plain English. Sections: scope, timeline, payment schedule, revisions and support, client responsibilities. Terms: ownership passes on full payment, confidentiality, termination with notice and payment for work done, liability capped at fees paid, governing law India.",
  sow: "A scope of work. Sections: deliverables, milestones, what the client provides, exclusions, acceptance. Terms: change requests, dates depend on timely feedback.",
  nda: "A mutual NDA in plain English. Sections: what stays private, what it doesn't cover, how it may be used, how long it lasts, returning or deleting material. Terms: governing law India.",
  change: "A change request. Sections: what changes, why, effect on timeline. Terms: work starts on approval, the original agreement otherwise stands.",
  invoice: "An invoice: almost no prose. A one-line introduction at most, no sections unless asked. Terms: how and when to pay, short.",
  brief: "A kickoff brief. Sections: about the project, what we need from you, what happens in week one, kickoff checklist. No legal terms.",
  handover: "A handover note. Sections: what was delivered, where it lives, how support works, next steps. Terms: sign-off and what support covers.",
  retainer: "A monthly retainer agreement. Sections: included each month, how hours work, response times, not included. Terms: billing in advance, minimum term, notice.",
};

const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

export interface FactsInput {
  studio: string; party: Party | null; project: ProjectFull | null; lead: Lead | null;
  lines: DraftLine[]; gst: boolean; due: string; needsSignature: boolean;
}

/** Only what the writer needs. No email, address or GSTIN: those are printed by the paper itself. */
export function docFacts({ studio, party, project: p, lead, lines, gst, due, needsSignature }: FactsInput): string {
  const c = p?.commitments;
  const list = (label: string, items: string[]) => (items.length ? `${label}:\n${items.map((x) => `- ${x}`).join("\n")}` : "");
  return [
    `Studio (the author): ${studio || "not named"}`,
    party ? `Client: ${party.company}; contact: ${party.contact}` : "Client: not chosen yet",
    lead && !p ? `Their enquiry: ${lead.need}` : "",
    p ? `Project: ${p.name}` : "",
    p?.brief ? `Brief: ${p.brief}` : "",
    p?.start ? `Starts: ${p.start}` : "",
    p?.due ? `Delivery: ${p.due}` : "",
    list("Deliverables", p?.deliverables ?? []),
    list("Milestones", p?.milestones.map((m) => `${m.label} ${m.share}%${m.due ? `, due ${m.due}` : ""}`) ?? []),
    list("Client must provide", p?.requirements.map((r) => r.text) ?? []),
    c ? `Revision rounds included: ${c.revisions}` : "",
    c?.extraRevisionRate ? `Extra revision round: ${inr(c.extraRevisionRate)}` : "",
    c?.responseHours ? `Replies within ${c.responseHours} hours` : "",
    c?.supportDays ? `Support after delivery: ${c.supportDays} days` : "",
    p?.paymentTerms ? `Payment terms: ${p.paymentTerms}` : "",
    list("Priced lines (already printed in a table; don't repeat them)", lines.filter((l) => l.label && l.amount > 0).map((l) => `${l.label}: ${inr(l.amount)}`)),
    lines.length ? `GST 18%: ${gst ? "added on top" : "not added"}` : "",
    // Said plainly, or the writer turns it into "Dated 25 Jan" in the text.
    due ? `Valid until / payment due: ${due} (already printed on the paper; don't write this date or "dated …" in the text)` : "",
    needsSignature ? "The client signs this." : "",
  ].filter(Boolean).join("\n").slice(0, 8000);
}

const textOf = (w: Words) => [w.title, w.intro, ...w.sections.flatMap((s) => [s.heading, ...s.items]), ...w.terms].join("\n");
const figures = (s: string) => (s.replace(/(\d),(?=\d)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []);

/** Numbers in the new words that are in neither the facts, the earlier words nor the instruction. */
export function newFigures(next: Words, req: Pick<WriteRequest, "facts" | "draft" | "instruction">): string[] {
  const known = new Set(figures(`${req.facts}\n${textOf(req.draft)}\n${req.instruction}`));
  return [...new Set(figures(textOf(next)))].filter((n) => !known.has(n));
}

/** Trims the model's answer and drops empty rows before it goes into the form. */
export function tidyWords(w: Written): Words {
  const clean = (l: string[]) => l.map((x) => x.replace(/^\s*[-–•]\s*/, "").trim()).filter(Boolean);
  return {
    title: w.title.trim(),
    intro: w.intro.trim(),
    sections: w.sections.map((s) => ({ heading: s.heading.trim(), items: clean(s.items) })).filter((s) => s.heading && s.items.length),
    terms: clean(w.terms),
  };
}

export const isWriterTool = (id: ToolId): id is WriteRequest["tool"] => id !== "receipt" && id !== "reminder";
