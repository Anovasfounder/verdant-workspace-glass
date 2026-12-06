// Freelancer → Documents sheet: every proposal, contract, invoice and NDA across clients.

export type FDocKind = "proposal" | "contract" | "invoice" | "nda";
export type FDocStage = "draft" | "sent" | "viewed" | "signed" | "paid";
export interface FDoc { id: string; name: string; client: string; kind: FDocKind; stage: FDocStage; date: string; amount?: number; views?: number; overdue?: boolean }

export const kindLabel: Record<FDocKind, string> = { proposal: "Proposals", contract: "Contracts", invoice: "Invoices", nda: "NDAs" };

/** The steps a document goes through: invoices end in "paid", everything else in "signed". */
export function docSteps(kind: FDocKind): FDocStage[] {
  return kind === "invoice" ? ["draft", "sent", "viewed", "paid"] : ["draft", "sent", "viewed", "signed"];
}

/** Position of the document's stage in its steps (0-based). */
export function stageIndex(d: FDoc) {
  return docSteps(d.kind).indexOf(d.stage);
}

/** Documents still waiting on the client (sent or viewed, not finished). */
export function waitingOnClient(docs: FDoc[]) {
  return docs.filter((d) => d.stage === "sent" || d.stage === "viewed");
}
