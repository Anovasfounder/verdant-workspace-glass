// Client-portal payments: what the client owes, their payment plan and what they've paid.
// Sample data for Asha Foods paying Arjun Studio. Shapes are portable for the later database.
import { amountDue } from "./client";

export type PayVia = "upi" | "card" | "netbanking" | "bank";
export type InstalmentStatus = "paid" | "due" | "upcoming";

export type PaymentRequest = {
  id: string;
  invoice: string;
  title: string;
  milestone: string;
  amount: number; // total incl. GST
  gstRate: number; // e.g. 0.18
  issued: string;
  due: string;
  note: string;
  lines: { label: string; amount: number }[]; // pre-GST work lines
};

export type Instalment = { id: string; label: string; share: number; amount: number; status: InstalmentStatus; invoice: string; date: string };

export type ClientPayment = { id: string; invoice: string; title: string; amount: number; via: PayVia; viaDetail: string; date: string; ref: string; receipt: string };

export const project = { name: "Online store", contractTotal: 60000, freelancer: "Arjun Studio", payee: "Arjun Mehta", gstin: "27ABCPM1234F1Z5" };

export const paymentRequest: PaymentRequest = {
  id: "pr-015",
  invoice: amountDue.invoice,
  title: "Backend & launch",
  milestone: "Part 3 of 3",
  amount: amountDue.amount,
  gstRate: 0.18,
  issued: "25 Nov",
  due: amountDue.due,
  note: "Hi Asha, this is the last part for the online store. It covers the backend, payment gateway setup and launch on 20 Dec. Thanks for being so quick with approvals!",
  lines: [
    { label: "Backend & product catalogue", amount: 12339 },
    { label: "Payment gateway setup", amount: 5000 },
    { label: "Launch & 2 weeks support", amount: 3000 },
  ],
};

export const plan: Instalment[] = [
  { id: "i1", label: "Design", share: 30, amount: 18000, status: "paid", invoice: "INV-011", date: "15 Oct" },
  { id: "i2", label: "Frontend", share: 30, amount: 18000, status: "paid", invoice: "INV-013", date: "4 Nov" },
  { id: "i3", label: "Backend & launch", share: 40, amount: amountDue.amount, status: "due", invoice: amountDue.invoice, date: amountDue.due },
];

export const history: ClientPayment[] = [
  { id: "h2", invoice: "INV-013", title: "Frontend", amount: 18000, via: "upi", viaDetail: "asha@okicici", date: "4 Nov", ref: "UPI 431809265517", receipt: "RCPT-0013" },
  { id: "h1", invoice: "INV-011", title: "Design", amount: 18000, via: "netbanking", viaDetail: "HDFC Bank", date: "15 Oct", ref: "NB 88210457", receipt: "RCPT-0011" },
];

export const payOptions: { id: PayVia; label: string; hint: string }[] = [
  { id: "upi", label: "UPI", hint: "GPay, PhonePe, Paytm or any UPI app" },
  { id: "card", label: "Card", hint: "Debit or credit card" },
  { id: "netbanking", label: "Net banking", hint: "All major Indian banks" },
  { id: "bank", label: "Bank transfer", hint: "NEFT / IMPS to Arjun Studio" },
];

export const payeeBank = { name: "Arjun Studio", bank: "ICICI Bank", account: "0012 3456 3390", ifsc: "ICIC0001234", upi: "arjun@okhdfc" };

/** Splits a GST-inclusive total into base + GST, rounded to rupees so the parts add up exactly. */
export function gstSplit(total: number, rate: number) {
  const base = Math.round(total / (1 + rate));
  return { base, gst: total - base };
}

/** Totals for the payment plan: paid, still due and the share paid (0–100). */
export function planSummary(items: Instalment[]) {
  const total = items.reduce((a, i) => a + i.amount, 0);
  const paid = items.filter((i) => i.status === "paid").reduce((a, i) => a + i.amount, 0);
  return { total, paid, due: total - paid, pct: total ? Math.round((paid / total) * 100) : 0 };
}

/** Marks an instalment paid (by invoice) and returns a new plan. */
export function markPaid(items: Instalment[], invoice: string, date: string): Instalment[] {
  return items.map((i) => (i.invoice === invoice ? { ...i, status: "paid", date } : i));
}
