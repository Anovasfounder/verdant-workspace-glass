// Client-portal payments: what the client owes, their payment plan and what they've paid.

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

export const payOptions: { id: PayVia; label: string; hint: string }[] = [
  { id: "upi", label: "UPI", hint: "GPay, PhonePe, Paytm or any UPI app" },
  { id: "card", label: "Card", hint: "Debit or credit card" },
  { id: "netbanking", label: "Net banking", hint: "All major Indian banks" },
  { id: "bank", label: "Bank transfer", hint: "NEFT / IMPS to the studio's account" },
];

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
