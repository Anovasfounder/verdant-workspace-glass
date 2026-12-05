// Sample money data for the freelancer Money page. Portable shapes for later merging.
export type MethodKind = "card" | "upi" | "bank" | "qr";
export type PayMethod = { id: string; kind: MethodKind; label: string; detail: string; holder: string; isDefault?: boolean };
export type ClientRequest = { id: string; client: string; invoice: string; amount: number; due: string; via: MethodKind; status: "pending" | "overdue" };
export type SentItem = { id: string; client: string; invoice: string; amount: number; date: string; via: MethodKind; status: "received" | "seen" | "sent" };
export type Payment = { id: string; client: string; invoice: string; amount: number; fee: number; date: string; via: MethodKind };
export type Withdrawal = { id: string; amount: number; to: string; date: string; status: "done" | "processing" };

export const methods: PayMethod[] = [
  { id: "m1", kind: "card", label: "HDFC Millennia", detail: "4821", holder: "Arjun Mehta", isDefault: true },
  { id: "m2", kind: "upi", label: "UPI", detail: "arjun@okhdfc", holder: "Arjun Mehta" },
  { id: "m3", kind: "bank", label: "ICICI Bank", detail: "•••• 3390 · ICIC0001234", holder: "Arjun Studio" },
  { id: "m4", kind: "qr", label: "Scan & pay", detail: "PhonePe QR", holder: "Arjun Studio" },
];

export const revenue = { total: 312400, change: 18.4, months: ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"], series: [32000, 41000, 38500, 52000, 61000, 87900] };
export const funds = { available: 128750, incoming: 24000, change: 4520, series: [40000, 52000, 47000, 69000, 88000, 128750] };

export const requests: ClientRequest[] = [
  { id: "r1", client: "Asha Foods", invoice: "INV-015", amount: 24000, due: "2 Dec", via: "upi", status: "pending" },
  { id: "r2", client: "Kite Labs", invoice: "INV-014", amount: 18500, due: "23 Nov", via: "bank", status: "overdue" },
  { id: "r3", client: "Nimbus Co.", invoice: "INV-016", amount: 42000, due: "8 Dec", via: "qr", status: "pending" },
];
export const sent: SentItem[] = [
  { id: "s1", client: "Asha Foods", invoice: "INV-013", amount: 36000, date: "14 Nov", via: "upi", status: "received" },
  { id: "s2", client: "Kite Labs", invoice: "INV-012", amount: 22000, date: "9 Nov", via: "bank", status: "received" },
  { id: "s3", client: "Nimbus Co.", invoice: "INV-016", amount: 42000, date: "26 Nov", via: "qr", status: "seen" },
  { id: "s4", client: "Pebble Studio", invoice: "INV-017", amount: 9800, date: "27 Nov", via: "card", status: "sent" },
];
export const payments: Payment[] = [
  { id: "p1", client: "Asha Foods", invoice: "INV-013", amount: 36000, fee: 720, date: "14 Nov", via: "upi" },
  { id: "p2", client: "Kite Labs", invoice: "INV-012", amount: 22000, fee: 440, date: "9 Nov", via: "card" },
  { id: "p3", client: "Nimbus Co.", invoice: "INV-010", amount: 54000, fee: 1080, date: "2 Nov", via: "bank" },
  { id: "p4", client: "Pebble Studio", invoice: "INV-009", amount: 16750, fee: 335, date: "28 Oct", via: "upi" },
];
export const withdrawals: Withdrawal[] = [
  { id: "w1", amount: 40000, to: "ICICI •••• 3390", date: "16 Nov", status: "done" },
  { id: "w2", amount: 25000, to: "arjun@okhdfc", date: "3 Nov", status: "done" },
  { id: "w3", amount: 15000, to: "ICICI •••• 3390", date: "Today", status: "processing" },
];
