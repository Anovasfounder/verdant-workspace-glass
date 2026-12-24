// The paperwork a new project needs, drafted from what the New project steps already asked:
// a proposal, a contract and the first payment's invoice. They stay drafts until the studio
// reviews and sends them from the project's Documents tab.
import { addDays, type DocDraft, type PDoc } from "./pipeline";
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
  const first = p.milestones.find((m) => m.status !== "paid");
  const amount = first ? milestoneBill(p, first.id) : 0;
  if (first && amount > 0) out.push({ ...base, kind: "invoice", title: `${first.label} · ${p.name}`, lines: [{ label: `${first.label} (${first.share}%) for ${p.name}`, amount }], due: addDays(now, 7), milestoneId: first.id });
  return out;
}
