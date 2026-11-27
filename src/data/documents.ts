export type DocKind = "proposal" | "contract" | "invoice" | "file";
export type DocStatus = "waiting" | "accepted" | "paid" | "shared" | "declined";
export interface ClientDoc { id: string; name: string; kind: DocKind; version?: number; status: DocStatus; date: string; size: string; amount?: number; summary: string }

export const clientDocs: ClientDoc[] = [
  { id: "d1", name: "Contract · Online store", kind: "contract", version: 2, status: "waiting", date: "26 Nov", size: "182 KB", summary: "Scope, timeline (start 20 Oct, launch 20 Dec), 2 included revisions, payment in 3 parts and ownership of the final files." },
  { id: "d2", name: "Advance invoice INV-015", kind: "invoice", status: "waiting", date: "25 Nov", size: "64 KB", amount: 24000, summary: "Third and final part for the online store. Includes 18% GST. Due 29 Nov." },
  { id: "d3", name: "Proposal · Online store", kind: "proposal", version: 1, status: "accepted", date: "12 Oct", size: "240 KB", amount: 60000, summary: "Design, frontend, backend and launch for a 20-product store with payments." },
  { id: "d4", name: "Invoice INV-013", kind: "invoice", status: "paid", date: "2 Nov", size: "61 KB", amount: 18000, summary: "Second part, paid 4 Nov by UPI." },
  { id: "d5", name: "Invoice INV-011", kind: "invoice", status: "paid", date: "14 Oct", size: "58 KB", amount: 18000, summary: "First part, paid 15 Oct." },
  { id: "d6", name: "Brand guidelines.pdf", kind: "file", status: "shared", date: "18 Oct", size: "4.2 MB", summary: "Logo, colours and fonts for Asha Foods." },
  { id: "d7", name: "Homepage designs.fig", kind: "file", status: "shared", date: "8 Nov", size: "18 MB", summary: "Final homepage and product page designs." },
  { id: "d8", name: "Product photos.zip", kind: "file", status: "shared", date: "10 Nov", size: "1.2 GB", summary: "20 edited product photos for the store." },
];
