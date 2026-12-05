// Full project records for the workspace (freelancer / agency). Home's `Project` card is derived from these.
import type { Project } from "./home";

export type ProjectStatus = "planning" | "active" | "review" | "completed" | "on-hold";
export type Priority = "low" | "medium" | "high";
export interface LineItem { id: string; label: string; qty: number; rate: number }
export interface PayMilestone { id: string; label: string; share: number; due: string; status: "paid" | "due" | "upcoming" }
export interface ProjectFile { id: string; name: string; kind: "proposal" | "contract" | "nda" | "brief" | "design" | "other"; size: string }
export interface Commitments { revisions: number; revisionsUsed: number; extraRevisionRate: number; responseHours: number; supportDays: number; channel: string; meetings: string }
export interface Quote { items: LineItem[]; gst: boolean; discount: number }

export interface ProjectFull {
  id: string; name: string; clientId: string; client: string; type: string; status: ProjectStatus; stage: string; progress: number; priority: Priority;
  start: string; due: string; brief: string; deliverables: string[]; requirements: { id: string; text: string; done: boolean }[];
  links: { label: string; url: string }[]; tags: string[];
  commitments: Commitments; quote: Quote; milestones: PayMilestone[]; paymentTerms: string;
  files: ProjectFile[]; team: string[]; lead: string | null; createdAt: string;
}

export const projectTypes = ["Website", "Web app", "Mobile app", "E-commerce", "Branding", "UI/UX design", "Marketing", "Other"];
export const statusLabel: Record<ProjectStatus, string> = { planning: "Planning", active: "In progress", review: "In review", completed: "Completed", "on-hold": "On hold" };

/** Quote maths (INR): subtotal of lines, flat discount, then 18% GST when on. */
export function quoteTotals(q: Quote) {
  const subtotal = q.items.reduce((s, i) => s + Math.max(0, i.qty) * Math.max(0, i.rate), 0);
  const discount = Math.min(Math.max(0, q.discount), subtotal);
  const taxable = subtotal - discount;
  const gst = q.gst ? Math.round(taxable * 0.18) : 0;
  return { subtotal, discount, taxable, gst, total: taxable + gst };
}

/** Split a total into milestone amounts by share, putting any rounding remainder on the last one. */
export function milestoneAmounts(total: number, shares: number[]) {
  const amounts = shares.map((s) => Math.round((total * s) / 100));
  const diff = total - amounts.reduce((a, b) => a + b, 0);
  if (amounts.length) amounts[amounts.length - 1]! += diff;
  return amounts;
}

export const toCard = (p: ProjectFull): Project => ({ id: p.id, name: p.name, client: p.client, progress: p.progress, due: p.due, revisionsUsed: p.commitments.revisionsUsed, revisionsIncluded: p.commitments.revisions, stage: p.stage });

const commit = (revisions: number, used: number): Commitments => ({ revisions, revisionsUsed: used, extraRevisionRate: 2500, responseHours: 24, supportDays: 14, channel: "WhatsApp + email", meetings: "Weekly call" });

export const seedProjects: ProjectFull[] = [
  { id: "p1", name: "Online store", clientId: "asha", client: "Asha Foods", type: "E-commerce", status: "active", stage: "Backend", progress: 60, priority: "high",
    start: "2 Nov", due: "12 Dec", brief: "A fast online store for Asha Foods' packaged snacks with UPI and card checkout, order tracking and a simple admin.",
    deliverables: ["Homepage & product pages", "Cart and checkout", "Payment gateway", "Order admin", "Launch & 2 weeks support"],
    requirements: [{ id: "r1", text: "Razorpay checkout (UPI, cards)", done: true }, { id: "r2", text: "GST invoices on every order", done: false }, { id: "r3", text: "Works well on low-end Android", done: true }],
    links: [{ label: "Figma", url: "figma.com/file/asha-store" }], tags: ["E-commerce", "Retainer"],
    commitments: commit(3, 2), quote: { items: [{ id: "q1", label: "Design", qty: 1, rate: 15254 }, { id: "q2", label: "Frontend", qty: 1, rate: 15254 }, { id: "q3", label: "Backend & launch", qty: 1, rate: 20339 }], gst: true, discount: 0 },
    milestones: [{ id: "ms1", label: "Design", share: 30, due: "15 Oct", status: "paid" }, { id: "ms2", label: "Frontend", share: 30, due: "4 Nov", status: "paid" }, { id: "ms3", label: "Backend & launch", share: 40, due: "2 Dec", status: "due" }],
    paymentTerms: "Net 7", files: [{ id: "f1", name: "Proposal v1.pdf", kind: "proposal", size: "240 KB" }, { id: "f2", name: "Contract_v2.pdf", kind: "contract", size: "320 KB" }],
    team: ["m-priya", "m-rohan"], lead: "m-priya", createdAt: "2 Nov" },
  { id: "p2", name: "Brand website", clientId: "meera", client: "Meera Interiors", type: "Website", status: "review", stage: "Launch", progress: 85, priority: "medium",
    start: "10 Oct", due: "4 Dec", brief: "A calm, image-led website for an interior studio with a project gallery and enquiry form.",
    deliverables: ["Brand refresh", "5-page website", "Project gallery CMS", "Enquiry form"],
    requirements: [{ id: "r1", text: "Gallery editable by the client", done: true }, { id: "r2", text: "Launch before Christmas", done: false }],
    links: [], tags: ["Website"], commitments: commit(2, 1), quote: { items: [{ id: "q1", label: "Website design & build", qty: 1, rate: 71186 }], gst: true, discount: 0 },
    milestones: [{ id: "ms1", label: "Advance", share: 50, due: "10 Oct", status: "paid" }, { id: "ms2", label: "On launch", share: 50, due: "4 Dec", status: "paid" }],
    paymentTerms: "Net 7", files: [{ id: "f1", name: "Brand brief.pdf", kind: "brief", size: "1.2 MB" }], team: ["m-priya", "m-sana"], lead: "m-priya", createdAt: "10 Oct" },
  { id: "p3", name: "Booking web app", clientId: "kunal", client: "Kunal Fitness", type: "Web app", status: "active", stage: "Design", progress: 25, priority: "medium",
    start: "20 Nov", due: "20 Jan", brief: "Class booking with memberships, trainer schedules and online payments for a gym chain.",
    deliverables: ["UX flows", "UI design", "Booking app", "Admin dashboard"],
    requirements: [{ id: "r1", text: "Members book and cancel classes", done: false }, { id: "r2", text: "Monthly memberships via UPI autopay", done: false }],
    links: [{ label: "Reference", url: "classpass.com" }], tags: ["Web app", "New"], commitments: commit(3, 0), quote: { items: [{ id: "q1", label: "Design", qty: 1, rate: 25000 }, { id: "q2", label: "Build", qty: 1, rate: 38559 }], gst: true, discount: 0 },
    milestones: [{ id: "ms1", label: "Advance", share: 40, due: "20 Nov", status: "paid" }, { id: "ms2", label: "Design sign-off", share: 30, due: "15 Dec", status: "upcoming" }, { id: "ms3", label: "Launch", share: 30, due: "20 Jan", status: "upcoming" }],
    paymentTerms: "Net 15", files: [{ id: "f1", name: "Contract_draft.pdf", kind: "contract", size: "280 KB" }], team: ["m-rohan", "m-sana"], lead: "m-rohan", createdAt: "20 Nov" },
];
