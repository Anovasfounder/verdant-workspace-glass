import type { Stat } from "./home";
import type { ActionItem, Notice } from "./home";

export const clientUser = { name: "Asha", company: "Asha Foods", freelancer: "Arjun Studio" };

export const clientActions: ActionItem[] = [
  { id: "c1", kind: "Invoice", meta: "Advance invoice • Due in 2 days", title: "Pay ₹24,000 advance", cta: "Pay now" },
  { id: "c2", kind: "Revision", meta: "Contract v2 • Online store", title: "Review & accept contract", cta: "Review" },
  { id: "c3", kind: "Follow-up", meta: "Frontend delivery • Ready for you", title: "Approve the new homepage", cta: "Approve" },
];

export const milestones = [
  { id: "m1", name: "Design", done: true },
  { id: "m2", name: "Frontend", done: true },
  { id: "m3", name: "Backend", done: false, current: true },
  { id: "m4", name: "Launch", done: false },
];

export const currentProject = { name: "Online store", progress: 60, start: "2 Nov", due: "20 Dec", revisionsUsed: 1, revisionsIncluded: 2 };

/** The client sample data is written as of this day ("Due in 2 days" for 2 Dec). */
export const clientToday = new Date(2026, 10, 30);

export const amountDue = { amount: 24000, invoice: "INV-015", due: "2 Dec", paid: 36000 };

export const clientUpdates: Notice[] = [
  { id: "u1", text: "Arjun delivered the new homepage", time: "20m ago", tone: "success" },
  { id: "u2", text: "Contract v2 is ready for review", time: "2h ago", tone: "info" },
  { id: "u3", text: "Your revision #1 was completed", time: "Yesterday", tone: "success" },
  { id: "u4", text: "New message about payment gateway", time: "2 days ago", tone: "neutral" },
];

export const files = [
  { id: "f1", name: "Homepage_v3.fig", meta: "Design · 4.2 MB", tag: "New" },
  { id: "f2", name: "Contract_v2.pdf", meta: "Document · 320 KB", tag: "Review" },
  { id: "f3", name: "Brand_assets.zip", meta: "Files · 18 MB", tag: "" },
];

export const aiSuggestions = ["When will my project be done?", "What do I owe right now?", "How many revisions are left?", "Summarise the contract"];

export const aiAnswers: Record<string, string> = {
  "When will my project be done?": "Your Online store is 60% done. Backend is in progress now and launch is planned for 20 Dec.",
  "What do I owe right now?": "You have one open invoice: INV-015 for ₹24,000, due on 2 Dec. You've already paid ₹36,000.",
  "How many revisions are left?": "You've used 1 of 2 included revisions, so 1 is left. Extra rounds may be charged as per the contract.",
  "Summarise the contract": "Contract v2 covers design, frontend, backend and launch for ₹60,000, with 2 revisions included and a 40% advance.",
};

export const clientStats: Stat[] = [
  { id: "progress", label: "Project progress", value: 60, note: "Backend in progress", tint: "mint", trend: [5,12,20,28,40,52,60] },
  { id: "paid", label: "Paid so far", value: 36000, prefix: "₹", note: "2 of 3 invoices", tint: "lime", trend: [0,0,12,12,24,24,36] },
  { id: "due", label: "Amount due", value: 24000, prefix: "₹", note: "Due 2 Dec", tint: "peach", trend: [10,14,12,18,20,22,24] },
  { id: "reviews", label: "Waiting on you", value: 3, note: "Approvals & reviews", tint: "rose", trend: [1,2,1,3,2,4,3] },
];
