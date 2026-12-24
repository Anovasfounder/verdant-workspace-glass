// Full project records for the workspace (freelancer / agency). Home's `Project` card is derived from these.
import type { Project } from "./home";
import type { Task } from "./clientProjects";
import { projectProgress } from "./project-stages";
import { daysUntil } from "@/lib/dates";

export type ProjectStatus = "planning" | "active" | "review" | "completed" | "on-hold";
export type Priority = "low" | "medium" | "high";
export interface LineItem { id: string; label: string; qty: number; rate: number }
export interface PayMilestone { id: string; label: string; share: number; due: string; status: "paid" | "due" | "upcoming" }
export interface ProjectFile { id: string; name: string; kind: "proposal" | "contract" | "nda" | "brief" | "design" | "other"; size: string }
export interface Commitments { revisions: number; revisionsUsed: number; extraRevisionRate: number; responseHours: number; supportDays: number; channel: string; meetings: string }
export interface Quote { items: LineItem[]; gst: boolean; discount: number }
/** `position` orders the stages (see data/project-stages.ts); older saved stages have none. */
export interface ProjectStageDetails { status: ProjectStatus; progress: number; tasks: Task[]; position?: number | undefined }
export type ProjectStages = Record<string, ProjectStageDetails>;
export const MAX_STAGE_TASKS = 50;

export interface ProjectFull {
  id: string; name: string; clientId: string; client: string; type: string; status: ProjectStatus; stage: string; progress: number; priority: Priority;
  start: string; due: string; brief: string; deliverables: string[]; requirements: { id: string; text: string; done: boolean }[];
  links: { label: string; url: string }[]; tags: string[];
  commitments: Commitments; quote: Quote; milestones: PayMilestone[]; paymentTerms: string;
  files: ProjectFile[]; team: string[]; lead: string | null; createdAt: string;
  /** ISO dates ("2026-12-12") behind `start` / `due`, when known (database projects always have them). */
  startDate?: string | undefined; dueDate?: string | undefined;
  /** Database row version, for safe concurrent edits. Absent in /demo. */
  version?: number | undefined;
  archived?: boolean | undefined;
  stageDetails?: ProjectStages;
}

/** Fields an edit can change after a project is created. */
export type ProjectPatch = Partial<Pick<ProjectFull, "name" | "clientId" | "type" | "status" | "stage" | "progress" | "stageDetails" | "priority" | "brief" | "dueDate" | "archived" | "links" | "milestones" | "commitments">> & { startDate?: string | null };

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

/** One payment marked paid. The next one waits for its date or for the work (see `paymentReady`). */
export function settleMilestone(milestones: PayMilestone[], id: string): PayMilestone[] {
  if (!milestones.some((m) => m.id === id && m.status !== "paid")) return milestones;
  return milestones.map((m) => (m.id === id ? { ...m, status: "paid" as const } : m));
}

/**
 * The payment to ask for now, or -1. It is the first unpaid one, once the studio marked it due,
 * its date has come, or the work has got that far: the payments after the first are spread over
 * the project, and the last one comes up when the work is nearly done (80%).
 */
export function paymentReady(p: Pick<ProjectFull, "milestones">, progress: number, now = new Date()): number {
  const due = p.milestones.findIndex((m) => m.status === "due");
  if (due >= 0) return due;
  const at = p.milestones.findIndex((m) => m.status === "upcoming");
  const m = p.milestones[at];
  if (!m) return -1;
  const days = m.due ? daysUntil(m.due, now) : null;
  if (days !== null) return days <= 0 ? at : -1;
  return progress >= (80 * at) / Math.max(1, p.milestones.length - 1) ? at : -1;
}

/** What to bill for one payment of a project: before GST, so the invoice adds it back. */
export function milestoneBill(p: Pick<ProjectFull, "quote" | "milestones">, id: string) {
  const t = quoteTotals(p.quote);
  const at = p.milestones.findIndex((m) => m.id === id);
  return at < 0 ? 0 : milestoneAmounts(t.taxable, p.milestones.map((m) => m.share))[at] ?? 0;
}

/** Split a total into milestone amounts by share, putting any rounding remainder on the last one. */
export function milestoneAmounts(total: number, shares: number[]) {
  const amounts = shares.map((s) => Math.round((total * s) / 100));
  const diff = total - amounts.reduce((a, b) => a + b, 0);
  if (amounts.length) amounts[amounts.length - 1]! += diff;
  return amounts;
}

export const toCard = (p: ProjectFull): Project => ({ id: p.id, name: p.name, client: p.client, progress: projectProgress(p), due: p.due, revisionsUsed: p.commitments.revisionsUsed, revisionsIncluded: p.commitments.revisions, stage: p.stage });

