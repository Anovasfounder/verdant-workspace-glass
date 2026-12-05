// Freelancer → Documents sheet: every proposal, contract, invoice and NDA across clients.

export type FDocKind = "proposal" | "contract" | "invoice" | "nda";
export type FDocStage = "draft" | "sent" | "viewed" | "signed" | "paid";
export interface FDoc { id: string; name: string; client: string; kind: FDocKind; stage: FDocStage; date: string; amount?: number; views?: number; overdue?: boolean }

export const kindLabel: Record<FDocKind, string> = { proposal: "Proposals", contract: "Contracts", invoice: "Invoices", nda: "NDAs" };

export const fdocsSeed: FDoc[] = [
  { id: "f1", name: "Proposal · Menon Realty", client: "Ravi Menon", kind: "proposal", stage: "draft", date: "Today", amount: 65000 },
  { id: "f2", name: "Contract v2 · Online store", client: "Asha Foods", kind: "contract", stage: "viewed", date: "29 Nov", amount: 60000, views: 3 },
  { id: "f3", name: "NDA · Kapoor Labs", client: "Dev Kapoor", kind: "nda", stage: "sent", date: "28 Nov" },
  { id: "f4", name: "Proposal · Nimbus Co.", client: "Nimbus Co.", kind: "proposal", stage: "viewed", date: "26 Nov", amount: 42000, views: 2 },
  { id: "f5", name: "INV-015 · Backend & launch", client: "Asha Foods", kind: "invoice", stage: "sent", date: "25 Nov", amount: 24000 },
  { id: "f6", name: "INV-014 · Website", client: "Kite Labs", kind: "invoice", stage: "viewed", date: "18 Nov", amount: 18500, views: 4, overdue: true },
  { id: "f7", name: "INV-013 · Frontend", client: "Asha Foods", kind: "invoice", stage: "paid", date: "2 Nov", amount: 18000 },
  { id: "f8", name: "Proposal · Online store", client: "Asha Foods", kind: "proposal", stage: "signed", date: "12 Oct", amount: 60000 },
  { id: "f9", name: "Contract · Brand website", client: "Meera Interiors", kind: "contract", stage: "signed", date: "20 Sep", amount: 48000 },
];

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
