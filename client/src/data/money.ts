// Freelancer Money page: payment methods, requests, payments and withdrawals.
export type MethodKind = "card" | "upi" | "bank" | "qr";
export type PayMethod = { id: string; kind: MethodKind; label: string; detail: string; holder: string; isDefault?: boolean };
export type ClientRequest = { id: string; client: string; invoice: string; amount: number; due: string; via: MethodKind; status: "pending" | "overdue" };
export type SentItem = { id: string; client: string; invoice: string; amount: number; date: string; via: MethodKind; status: "received" | "seen" | "sent" };
export type Payment = { id: string; client: string; invoice: string; amount: number; fee: number; date: string; via: MethodKind };
export type Revenue = { total: number; change: number; months: string[]; series: number[] };
export type Funds = { available: number; incoming: number; change: number; series: number[] };
export type Withdrawal = { id: string; amount: number; to: string; date: string; status: "done" | "processing" };

