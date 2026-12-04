// Client portal → Projects sheet. Sample data for Asha Foods' online store with Arjun Studio.
import { currentProject } from "./client";

export type PhaseStatus = "done" | "current" | "next";
export interface Task { id: string; name: string; done: boolean; progress?: number }
/** `headline` is the short bold line on the timeline card; `owner` is who the phase is waiting on right now. */
export interface Phase { id: string; name: string; headline: string; status: PhaseStatus; when: string; summary: string; owner?: "arjun" | "you"; tasks: Task[] }
export interface Deliverable { id: string; name: string; phase: string; date: string; status: "review" | "approved"; tone: [string, string] }

export const project = { ...currentProject, freelancer: "Arjun Studio", lead: "Arjun Mehta", nextCall: "Sat, 12 Dec · 11:00 AM" };

export const phases: Phase[] = [
  { id: "p1", name: "Design", headline: "Look, homepage & product page", status: "done", when: "Oct", summary: "Brand look, homepage and product page designs.", tasks: [
    { id: "t1", name: "Moodboard & colours", done: true }, { id: "t2", name: "Homepage design", done: true }, { id: "t3", name: "Product page design", done: true },
  ] },
  { id: "p2", name: "Frontend", headline: "Pages for phone & desktop", status: "done", when: "Nov", summary: "Pages built for phone and desktop.", tasks: [
    { id: "t4", name: "Homepage build", done: true }, { id: "t5", name: "Product & category pages", done: true }, { id: "t6", name: "Mobile layout", done: true },
  ] },
  { id: "p3", name: "Backend", headline: "Products, cart & payments", status: "current", owner: "arjun", when: "Now", summary: "Products, cart, checkout and payments working end to end.", tasks: [
    { id: "t7", name: "Product catalogue (20 items)", done: true }, { id: "t8", name: "Cart & checkout", done: false, progress: 70 },
    { id: "t9", name: "Payment gateway", done: false, progress: 20 }, { id: "t10", name: "Order emails", done: false },
  ] },
  { id: "p4", name: "Launch", headline: "Go live & 2 weeks support", status: "next", owner: "you", when: "20 Dec", summary: "Go live, test real orders, two weeks of support.", tasks: [
    { id: "t11", name: "Domain & hosting", done: false }, { id: "t12", name: "Test orders", done: false }, { id: "t13", name: "Go live", done: false },
  ] },
];

export const deliverables: Deliverable[] = [
  { id: "d1", name: "Homepage v3", phase: "Frontend", date: "Today", status: "review", tone: ["oklch(0.86 0.1 150)", "oklch(0.55 0.12 155)"] },
  { id: "d2", name: "Product page", phase: "Frontend", date: "22 Nov", status: "approved", tone: ["oklch(0.9 0.08 75)", "oklch(0.68 0.14 55)"] },
  { id: "d3", name: "Mobile checkout", phase: "Frontend", date: "18 Nov", status: "approved", tone: ["oklch(0.88 0.06 240)", "oklch(0.6 0.12 250)"] },
  { id: "d4", name: "Brand assets", phase: "Design", date: "18 Oct", status: "approved", tone: ["oklch(0.9 0.06 300)", "oklch(0.6 0.15 300)"] },
];

/** Share of tasks done in a phase (0–100); half-done tasks count by their progress. */
export function phaseProgress(p: Phase) {
  if (!p.tasks.length) return 0;
  const sum = p.tasks.reduce((a, t) => a + (t.done ? 100 : t.progress ?? 0), 0);
  return Math.round(sum / p.tasks.length);
}
