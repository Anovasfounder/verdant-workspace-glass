import type { ActivityIcon, ActivityThumb } from "./activity";
import { shortDate, totalOf, type PDoc } from "./pipeline";
import type { PortalFile } from "@/lib/project-files";

/*
 * What the studio did for this client, for the portal's "Latest updates" and bell. Worked out
 * from what the portal already holds: the history of their documents and the files shared with
 * them. The client's own steps (opened, signed, paid) aren't news to them, so they stay out.
 */
export interface ClientHappening { id: string; at: string; text: string; icon: ActivityIcon; thumb: ActivityThumb; sheet: "documents" | "payments" | "projects"; good?: boolean }

const word: Record<PDoc["kind"], string> = { proposal: "proposal", contract: "contract", nda: "NDA", invoice: "invoice", receipt: "receipt" };
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function clientHappenings(docs: PDoc[], files: PortalFile[], max = 20): ClientHappening[] {
  const out: ClientHappening[] = [];
  for (const d of docs) {
    if (d.stage === "draft" || d.stage === "void") continue;
    const sheet = d.kind === "invoice" || d.kind === "receipt" ? "payments" as const : "documents" as const;
    if (d.kind === "receipt") {
      out.push({ id: `rct-${d.id}`, at: d.paidAt ?? d.created, text: `Payment of ${inr(totalOf(d))} received. Receipt ${d.number}`, icon: "paid", thumb: "receipt", sheet, good: true });
      continue;
    }
    d.history.forEach((e, n) => {
      const base = { id: `doc-${d.id}-${n}`, at: e.at, thumb: d.kind === "invoice" ? "receipt" as const : "doc" as const, sheet };
      if (e.text.startsWith("Revised and resent")) out.push({ ...base, text: `New version of ${d.title}`, icon: "revision" });
      else if (e.text.startsWith("Sent by") || e.text === "Shared in the client portal") out.push({ ...base, text: d.kind === "invoice" ? `Invoice ${d.number} for ${inr(totalOf(d))}${d.due ? `, due ${shortDate(d.due)}` : ""}` : `New ${word[d.kind]}: ${d.title}`, icon: d.kind === "invoice" ? "paid" : "upload" });
      else if (e.text === "Payment not received yet") out.push({ ...base, text: `Your payment for ${d.number} hasn't arrived yet`, icon: "paid" });
    });
  }
  for (const f of files) out.push({ id: `file-${f.id}`, at: f.createdAt, text: f.status === "review" ? `${f.name} is ready for you to approve` : `New file: ${f.name}`, icon: "upload", thumb: "photos", sheet: "projects" });
  return out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, max);
}
