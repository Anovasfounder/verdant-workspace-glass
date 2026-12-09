// Sample paper trail for /demo: the same story the rest of the demo tells (Asha Foods' online
// store, Menon Realty's proposal, Kite Labs' late invoice), as linked records.
// Dates are anchored to the start of today so the server and browser render the same thing.
import type { PDoc, PEvent, PKind, PPayment, Pipeline } from "../pipeline";
import { leadsSeed } from "./records";

const DAY = 86_400_000;
const today = Math.floor(Date.now() / DAY) * DAY;
const at = (days: number, hour = 11) => new Date(today + days * DAY + hour * 3_600_000).toISOString();

let n = 0;
const ln = (label: string, amount: number) => ({ id: `dl-${++n}`, label, amount });
const ev = (days: number, who: PEvent["who"], text: string, hour?: number): PEvent => ({ at: at(days, hour), who, text });

const terms: Record<PKind, string[]> = {
  proposal: ["Valid for 14 days.", "Includes 2 rounds of revisions per phase.", "50% advance to start, 50% on delivery."],
  contract: ["Work starts once the advance is paid.", "2 revision rounds included; extra rounds billed at ₹2,500 each.", "You own the final files once paid in full.", "Either side can end the contract with 7 days' notice; finished work is billed."],
  nda: ["Both sides keep each other's business information private.", "Lasts 2 years from signing.", "Doesn't cover information that's already public."],
  invoice: ["Pay by UPI (arjun@okhdfc) or bank transfer to ICICI 0012 3456 3390.", "Please quote the invoice number with your payment."],
  receipt: ["Thank you. This receipt confirms your payment."],
};

const doc = (d: Omit<PDoc, "terms" | "gstRate"> & { gstRate?: number }): PDoc => ({ gstRate: 0.18, terms: terms[d.kind], ...d });

const docs: PDoc[] = [
  doc({ id: "pd-pro-8", kind: "proposal", number: "PRO-008", title: "Website + property listings", client: "Menon Realty", contact: "Ravi Menon", leadId: "l1", stage: "draft", needsSignature: true,
    lines: [ln("Discovery & content plan", 13000), ln("Design", 22750), ln("Build with listings search", 22750), ln("Launch", 6500)], created: at(0, 9), due: at(14), views: 0,
    history: [ev(0, "lee", "Drafted by Lee from the enquiry", 9)] }),
  doc({ id: "pd-pro-7", kind: "proposal", number: "PRO-007", title: "Online jewellery store", client: "Rao Jewels", contact: "Nisha Rao", leadId: "l4", stage: "viewed", needsSignature: true,
    lines: [ln("Discovery & product setup", 8100), ln("Store design", 16200), ln("Build, payments & shipping", 21600), ln("Launch & training", 8100)], created: at(-6), due: at(8), views: 3,
    history: [ev(-6, "lee", "Drafted by Lee"), ev(-6, "you", "Sent by email", 12), ev(-5, "client", "Opened by client", 19), ev(-3, "client", "Opened by client", 10), ev(-1, "client", "Opened by client", 21)] }),
  doc({ id: "pd-con-4", kind: "contract", number: "CON-004", title: "Online store · version 2", client: "Asha Foods", contact: "Asha Rao", parentId: "pd-pro-5", stage: "viewed", needsSignature: true,
    lines: [ln("Design", 15000), ln("Frontend", 15000), ln("Backend & payments", 15000), ln("Launch & handover", 5847)], created: at(-10), views: 3,
    history: [ev(-10, "you", "Created"), ev(-10, "you", "Sent by email", 15), ev(-9, "client", "Opened by client"), ev(-8, "client", "Asked for changes: “Add the delivery-partner integration”"), ev(-7, "you", "Revised and resent by email"), ev(-2, "client", "Opened by client")] }),
  doc({ id: "pd-nda-2", kind: "nda", number: "NDA-002", title: "Mutual NDA", client: "Kapoor Labs", contact: "Dev Kapoor", leadId: "l3", stage: "sent", needsSignature: true, gstRate: 0,
    lines: [], created: at(-1), views: 0, history: [ev(-1, "you", "Created"), ev(-1, "you", "Sent by email", 16)] }),
  doc({ id: "pd-inv-15", kind: "invoice", number: "INV-015", title: "Backend & launch", client: "Asha Foods", contact: "Asha Rao", parentId: "pd-pro-5", stage: "sent", needsSignature: false,
    lines: [ln("Backend & payments", 15339), ln("Launch & handover", 5000)], created: at(-3), due: at(2), views: 0,
    history: [ev(-3, "you", "Created"), ev(-3, "you", "Sent by email", 14)] }),
  doc({ id: "pd-inv-14", kind: "invoice", number: "INV-014", title: "Website · final part", client: "Kite Labs", contact: "Kabir Sethi", stage: "viewed", needsSignature: false,
    lines: [ln("Website build", 12678), ln("Hosting setup (1 year)", 3000)], created: at(-21), due: at(-6), views: 4,
    history: [ev(-21, "you", "Created"), ev(-21, "you", "Sent by email", 13), ev(-20, "client", "Opened by client"), ev(-12, "client", "Opened by client"), ev(-6, "you", "Reminder sent on WhatsApp"), ev(-4, "client", "Opened by client"), ev(-2, "client", "Opened by client")] }),
  doc({ id: "pd-inv-13", kind: "invoice", number: "INV-013", title: "Frontend", client: "Asha Foods", contact: "Asha Rao", parentId: "pd-pro-5", stage: "paid", needsSignature: false,
    lines: [ln("Frontend build", 15254)], created: at(-12), due: at(-5), views: 1, paidAt: at(-6), paidVia: "upi",
    history: [ev(-12, "you", "Created"), ev(-12, "you", "Sent by email", 12), ev(-10, "client", "Opened by client"), ev(-6, "client", "Paid by UPI")] }),
  doc({ id: "pd-rct-13", kind: "receipt", number: "RCT-013", title: "Payment for INV-013", client: "Asha Foods", contact: "Asha Rao", parentId: "pd-inv-13", stage: "paid", needsSignature: false,
    lines: [ln("Frontend build", 15254)], created: at(-6), views: 0, paidAt: at(-6), paidVia: "upi", history: [ev(-6, "lee", "Issued automatically for INV-013")] }),
  doc({ id: "pd-inv-11", kind: "invoice", number: "INV-011", title: "Advance · Online store", client: "Asha Foods", contact: "Asha Rao", parentId: "pd-pro-5", stage: "paid", needsSignature: false,
    lines: [ln("30% advance for Online store", 15254)], created: at(-50), due: at(-43), views: 1, paidAt: at(-49), paidVia: "bank",
    history: [ev(-50, "lee", "Drafted by Lee"), ev(-50, "you", "Sent by email", 15), ev(-49, "client", "Paid by Bank transfer")] }),
  doc({ id: "pd-pro-5", kind: "proposal", number: "PRO-005", title: "Online store", client: "Asha Foods", contact: "Asha Rao", stage: "signed", needsSignature: true,
    lines: [ln("Design", 15000), ln("Frontend", 15000), ln("Backend & payments", 15000), ln("Launch & handover", 5847)], created: at(-55), views: 2, signedBy: "Asha Rao", signedAt: at(-51),
    history: [ev(-55, "you", "Created"), ev(-55, "you", "Sent by email", 15), ev(-53, "client", "Opened by client"), ev(-51, "client", "Signed by Asha Rao")] }),
  doc({ id: "pd-con-3", kind: "contract", number: "CON-003", title: "Brand website", client: "Meera Interiors", contact: "Meera Iyer", stage: "signed", needsSignature: true,
    lines: [ln("Brand website", 40678)], created: at(-80), views: 1, signedBy: "Meera Iyer", signedAt: at(-78),
    history: [ev(-80, "you", "Sent by email"), ev(-79, "client", "Opened by client"), ev(-78, "client", "Signed by Meera Iyer")] }),
];

const payments: PPayment[] = [
  { id: "pay-pd-inv-13", docId: "pd-inv-13", number: "INV-013", client: "Asha Foods", amount: 18000, via: "upi", at: at(-6) },
  { id: "pay-pd-inv-11", docId: "pd-inv-11", number: "INV-011", client: "Asha Foods", amount: 18000, via: "bank", at: at(-49) },
];

export const demoPipeline: Pipeline = {
  leads: leadsSeed,
  docs,
  payments,
  counters: { proposal: 8, contract: 4, nda: 2, invoice: 15, receipt: 13 },
};
