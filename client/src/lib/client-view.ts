// The client portal for a device signed in through a shared link: what app.client_view()
// returns (client-safe fields only), turned into the WorkspaceData the client screens render.
import type { Instalment } from "@/data/clientPayments";
import type { Phase } from "@/data/clientProjects";
import type { PayMilestone, Quote } from "@/data/projects";
import { milestoneAmounts, quoteTotals } from "@/data/projects";
import { emptyWorkspace, type MilestoneStep, type WorkspaceData } from "@/data/workspace";
import type { Session } from "./identity";
import { dayMonth } from "./dates";

export interface ClientViewProject {
  id: string; name: string; type: string; status: string; stage: string; progress: number;
  startDate: string | null; dueDate: string | null; createdAt: string;
  deliverables: string[]; revisions: number; revisionsUsed: number; lead: string | null;
  requirements: { text: string; done: boolean }[];
  /** Only with the "payments" permission. */
  quote: Quote | null; milestones: PayMilestone[] | null; paymentTerms: string | null;
}
export interface ClientView {
  studio: string;
  permissions: string[];
  client: { id: string; name: string; company: string; email: string };
  projects: ClientViewProject[];
}

const STAGES = ["Discovery", "Design", "Frontend", "Backend", "Content", "Testing", "Launch"];

/** The project's stages as steps: earlier ones done, the current one marked. */
export function stageSteps(stage: string, status: string): MilestoneStep[] {
  const list = STAGES.includes(stage) ? STAGES : [...STAGES, stage];
  const at = list.indexOf(stage);
  const finished = status === "completed";
  return list.map((name, i) => ({ id: `s${i}`, name, done: finished || i < at, ...(i === at && !finished ? { current: true } : {}) }));
}

/** The session a device portal runs as: a client, with no Supabase account behind it. */
export function deviceSession(v: ClientView): Session {
  return { accountId: `portal-${v.client.id}`, kind: "client", name: v.client.name, email: v.client.email, workspace: v.client.company, userId: null, actingAs: null, clientId: v.client.id };
}

export function toClientWorkspace(v: ClientView, now = new Date()): WorkspaceData {
  const studio = v.studio || "Your studio";
  const p = v.projects.find((x) => x.status !== "completed") ?? v.projects[0] ?? null;
  const summary = p && {
    name: p.name, progress: p.progress,
    start: dayMonth(p.startDate) || dayMonth(p.createdAt), due: dayMonth(p.dueDate),
    revisionsUsed: p.revisionsUsed, revisionsIncluded: p.revisions,
  };
  const steps = p ? stageSteps(p.stage, p.status) : [];
  const phases: Phase[] = steps.map((s) => ({
    id: s.id, name: s.name, headline: s.name, status: s.done ? "done" : s.current ? "current" : "next",
    when: s.current ? `Due ${summary?.due ?? ""}`.trim() : "", summary: "",
    // The project's must-haves are what the current phase is working through.
    tasks: s.current && p ? p.requirements.map((r, i) => ({ id: `r${i}`, name: r.text, done: r.done })) : [],
  }));

  // Money, only when the studio shares payments with this client.
  let plan: Instalment[] = [];
  let contractTotal = 0;
  if (p?.quote && p.milestones) {
    contractTotal = quoteTotals(p.quote).total;
    const amounts = milestoneAmounts(contractTotal, p.milestones.map((m) => m.share));
    plan = p.milestones.map((m, i) => ({ id: m.id, label: m.label, share: m.share, amount: amounts[i] ?? 0, status: m.status, invoice: "", date: m.due }));
  }
  const due = plan.find((i) => i.status === "due");
  const paid = plan.filter((i) => i.status === "paid").reduce((s, i) => s + i.amount, 0);

  return {
    ...emptyWorkspace,
    client: {
      ...emptyWorkspace.client,
      user: { name: v.client.name, company: v.client.company, freelancer: studio, email: v.client.email },
      today: now,
      milestones: steps,
      project: summary,
      amountDue: due ? { amount: due.amount, invoice: due.label, due: due.date, paid } : null,
    },
    clientProjects: {
      project: summary && { ...summary, freelancer: studio, lead: p?.lead ?? studio, nextCall: "" },
      phases,
      deliverables: [],
    },
    // Messages are loaded live by the Messages sheet (usePortalMessages); this names who they're with.
    clientMessages: {
      ...emptyWorkspace.clientMessages,
      with: v.permissions.includes("messages") ? { name: p?.lead || studio, studio, online: false, replies: "Replies here in your portal" } : null,
    },
    clientPayments: {
      ...emptyWorkspace.clientPayments,
      project: p && plan.length ? { name: p.name, contractTotal, freelancer: studio, payee: studio, gstin: "" } : null,
      plan,
    },
  };
}
