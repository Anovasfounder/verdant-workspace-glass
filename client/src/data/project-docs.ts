// The paperwork a new project needs, drafted from what the New project steps already asked:
// a proposal, a contract and one invoice per payment in the split. They stay drafts until the studio
// reviews and sends them from the project's Documents tab.
import { addDays, type DocDraft, type PDoc } from "./pipeline";
import { daysUntil } from "@/lib/dates";
import { stageNames } from "./project-stages";
import { milestoneBill, quoteTotals, type ProjectFull } from "./projects";

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

/** The project's documents: tagged with it, or part of the deal it started from. */
export function projectDocs(docs: PDoc[], p: Pick<ProjectFull, "id">, proposalId?: string) {
  return docs.filter((d) => d.stage !== "void" && (d.projectId === p.id || (!!proposalId && (d.id === proposalId || d.parentId === proposalId))));
}

/** Drafts for a project set up from scratch. `contact` is the person the papers are addressed to. */
export function starterDocs(p: ProjectFull, contact: string, now: string): DocDraft[] {
  const base = { ...(p.clientId ? { clientId: p.clientId } : {}), client: p.client, contact, projectId: p.id, gstRate: p.quote.gst ? 0.18 : 0 };
  const t = quoteTotals(p.quote);
  // Quote lines, with the discount taken off the last line so the papers add up to the quote.
  const lines = p.quote.items.filter((i) => i.qty * i.rate > 0).map((i) => ({ label: i.qty > 1 ? `${i.label} × ${i.qty}` : i.label, amount: i.qty * i.rate }));
  if (t.discount && lines.length) { const last = lines[lines.length - 1]!; last.amount = Math.max(0, last.amount - t.discount); last.label += " (after discount)"; }
  const c = p.commitments;
  const split = p.milestones.map((m) => `${m.share}% ${m.label.toLowerCase()}`).join(", ");
  const revisions = `${c.revisions} revision round${c.revisions === 1 ? "" : "s"} included${c.extraRevisionRate ? `; each extra round is ${inr(c.extraRevisionRate)}` : ""}.`;
  const out: DocDraft[] = [];
  if (lines.length) {
    out.push({
      ...base, kind: "proposal", title: p.name, lines, due: addDays(now, 14),
      ...(p.brief ? { intro: p.brief } : {}),
      sections: [
        { heading: "What you get", items: p.deliverables },
        { heading: "How we'll work", items: stageNames(p) },
      ],
      terms: ["Valid for 14 days.", revisions, ...(split ? [`Payments: ${split}.`] : [])],
    });
    out.push({
      ...base, kind: "contract", title: p.name, lines,
      terms: [
        "Work starts once the first payment is in.",
        revisions,
        `Replies within ${c.responseHours} hours on ${c.channel}.`,
        ...(c.supportDays ? [`${c.supportDays} days of support after handover.`] : []),
        ...(split ? [`Payments: ${split}.`] : []),
        "You own the final files once paid in full.",
        "Either side can end the contract with 7 days' notice; finished work is billed.",
      ],
    });
  }
  out.push(...paymentInvoices(p, [], contact, now).drafts);
  return out;
}

/**
 * The proposal and contract `starterDocs` would make that the project doesn't have yet (any paper of
 * that kind tied to it counts, a cancelled one included, so nothing cancelled comes back). Invoices
 * are left to `paymentInvoices`. Used to finish a project setup whose drafts never saved.
 */
export function missingStarterPapers(p: ProjectFull, docs: PDoc[], contact: string, now: string): DocDraft[] {
  const has = (kind: string) => docs.some((d) => d.projectId === p.id && d.kind === kind);
  return starterDocs(p, contact, now).filter((d) => (d.kind === "proposal" || d.kind === "contract") && !has(d.kind));
}

/**
 * One draft invoice for each project payment that has none yet, following the milestone split.
 * A payment counts as handled once any invoice is tied to it, a cancelled one included, so an
 * invoice the studio cancelled is never made again. An older invoice for the same client and
 * project with the same amount (a signed deal's advance) is tied to the payment instead.
 */
export function paymentInvoices(p: ProjectFull, docs: PDoc[], contact: string, now: string) {
  const amounts = p.milestones.map((m) => milestoneBill(p, m.id));
  const tied = (id: string) => docs.some((d) => d.kind === "invoice" && d.projectId === p.id && d.milestoneId === id);
  const links: { id: string; milestoneId: string }[] = [];
  const drafts: DocDraft[] = [];
  const firstOpen = p.milestones.findIndex((m) => m.status !== "paid");
  p.milestones.forEach((m, i) => {
    const amount = amounts[i] ?? 0;
    if (m.status === "paid" || amount <= 0 || tied(m.id)) return;
    const loose = docs.find((d) => d.kind === "invoice" && d.stage !== "void" && !d.milestoneId && !links.some((l) => l.id === d.id)
      && (d.projectId === p.id || (!d.projectId && (d.clientId ? d.clientId === p.clientId : d.client === p.client) && d.title.includes(p.name)))
      && d.lines.reduce((s, l) => s + l.amount, 0) === amount);
    if (loose) { links.push({ id: loose.id, milestoneId: m.id }); return; }
    // Its own date if it has one (a week from now if that has passed); the first payment a week out.
    const days = m.due ? daysUntil(m.due, new Date(now)) : null;
    const due = days !== null ? addDays(now, Math.max(days, 7)) : i === firstOpen ? addDays(now, 7) : undefined;
    drafts.push({
      ...(p.clientId ? { clientId: p.clientId } : {}), client: p.client, contact, projectId: p.id, milestoneId: m.id, gstRate: p.quote.gst ? 0.18 : 0,
      kind: "invoice", title: `${m.label} · ${p.name}`, lines: [{ label: `${m.label} (${m.share}%) for ${p.name}`, amount }], ...(due ? { due } : {}),
    });
  });
  return { drafts, links };
}

