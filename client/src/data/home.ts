export type Tint = "mint" | "lime" | "peach" | "rose";
export interface Stat { id: string; label: string; value: number; prefix?: string; note: string; tint: Tint; trend?: number[] }
export interface ActionItem { id: string; kind: string; meta: string; title: string; cta: string }
export interface Notice { id: string; text: string; time: string; tone: "success" | "info" | "neutral" }
export interface Project { id: string; name: string; client: string; progress: number; due: string; revisionsUsed: number; revisionsIncluded: number; stage: string }

export const freelancer = { name: "Arjun", business: "Arjun Studio" };

export const stats: Stat[] = [
  { id: "clients", trend: [3,4,4,5,4,5,6], label: "Active clients", value: 6, note: "2 new this month", tint: "mint" },
  { id: "collected", trend: [12,18,15,24,28,34,42], label: "Collected", value: 42000, prefix: "₹", note: "This month", tint: "lime" },
  { id: "outstanding", trend: [40,55,48,70,62,78,85], label: "Outstanding", value: 85000, prefix: "₹", note: "2 overdue", tint: "peach" },
  { id: "leads", trend: [2,5,3,6,8,7,9], label: "Open leads", value: 9, note: "3 follow-ups this week", tint: "rose" },
];

export const goal = { collected: 85000, target: 120000, invoicedUnpaid: 85000 };

export const actions: ActionItem[] = [
  { id: "a1", kind: "Invoice", meta: "Invoice 014 • Asha Foods • 5 days late", title: "Chase payment of ₹18,000", cta: "Send reminder" },
  { id: "a2", kind: "Revision", meta: "Online store • 2 new requests", title: "Review revision requests", cta: "Open revisions" },
  { id: "a3", kind: "Follow-up", meta: "Lead • Website project • Due today", title: "Follow up with Ravi", cta: "Mark as done" },
];

export const notices: Notice[] = [
  { id: "n1", text: "Asha accepted your proposal", time: "12m ago", tone: "success" },
  { id: "n2", text: "Payment of ₹24,000 received from Meera", time: "1h ago", tone: "success" },
  { id: "n3", text: "Kunal viewed the contract", time: "3h ago", tone: "info" },
  { id: "n4", text: "New lead from LinkedIn", time: "Yesterday", tone: "neutral" },
];

export const projects: Project[] = [
  { id: "p1", name: "Online store", client: "Asha Foods", progress: 60, due: "12 Dec", revisionsUsed: 2, revisionsIncluded: 3, stage: "Backend" },
  { id: "p2", name: "Brand website", client: "Meera Interiors", progress: 85, due: "4 Dec", revisionsUsed: 1, revisionsIncluded: 2, stage: "Launch" },
  { id: "p3", name: "Booking web app", client: "Kunal Fitness", progress: 25, due: "20 Jan", revisionsUsed: 0, revisionsIncluded: 3, stage: "Design" },
];
