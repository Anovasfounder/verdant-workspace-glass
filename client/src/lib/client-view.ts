// The client portal for a device signed in through a shared link: what app.client_view()
// returns (client-safe fields only), turned into the WorkspaceData the client screens render.
import type { Instalment } from "@/data/clientPayments";
import type { Phase } from "@/data/clientProjects";
import { milestoneAmounts, quoteTotals, statusLabel, type PayMilestone, type ProjectStageDetails, type ProjectStages, type ProjectStatus, type Quote } from "@/data/projects";
import { projectProgress, stageDetailsFor, stageNames, stageProgress } from "@/data/project-stages";
import { emptyWorkspace, type MilestoneStep, type WorkspaceData } from "@/data/workspace";
import type { Session } from "./identity";
import { dayMonth } from "./dates";
import { clientAction, shortDate, totalOf, waitingOnClient, type PDoc } from "@/data/pipeline";

export interface ClientViewProject {
  id: string; name: string; type: string; status: ProjectStatus; stage: string; progress: number;
  stageDetails?: ProjectStages;
  startDate: string | null; dueDate: string | null; createdAt: string;
  deliverables: string[]; revisions: number; revisionsUsed: number; lead: string | null;
  requirements: { text: string; done: boolean }[];
  /** Only with the "payments" permission. */
  quote: Quote | null; milestones: PayMilestone[] | null; paymentTerms: string | null;
}
export interface ClientView {
  documents?: import("@/data/pipeline").PDoc[];
  /** How to pay the studio (UPI, bank, QR), only with "payments". */
  methods?: import("@/data/money").PayMethod[];
  /** The studio's branding (app.portal_brand): the name wins over `studio`, plus the logo. */
  brand?: { name: string; logo: string | null } | null;
  /** Meetings booked with this client (app.portal_meetings). */
  meetings?: import("@/data/meetings").ClientMeeting[];
  studio: string;
  permissions: string[];
  client: { id: string; name: string; company: string; email: string };
  projects: ClientViewProject[];
}

/** The project's stages as steps: earlier ones done, the current one marked. */
export function stageSteps(stage: string, status: ProjectStatus, stageDetails?: ProjectStages): MilestoneStep[] {
  const project = { stage, status, progress: 0, ...(stageDetails && { stageDetails }) };
  return stageNames(project).map((name) => ({
    id: name, name, done: stageDone(stageDetailsFor(project, name)),
    ...(name === stage && status !== "completed" ? { current: true } : {}),
  }));
}

/** A stage is done when it is marked completed or all of its work is at 100%. */
const stageDone = (details: ProjectStageDetails) => details.status === "completed" || stageProgress(details) >= 100;

/**
 * Folds the studio's live documents into the portal: what's waiting on the client, the invoice
 * they can pay and what Lee can answer about.
 */
export function withDocs(w: WorkspaceData, docs: PDoc[]): WorkspaceData {
  const open = docs.filter((d) => d.stage !== "draft" && d.stage !== "void");
  const invoice = open.filter((d) => clientAction(d) === "pay").sort((a, b) => (a.due ?? "9").localeCompare(b.due ?? "9"))[0];
  const paid = open.filter((d) => d.kind === "invoice" && d.stage === "paid").reduce((s, d) => s + totalOf(d), 0);
  return {
    ...w,
    client: {
      ...w.client,
      actions: waitingOnClient(open, w.client.user.freelancer),
      amountDue: invoice
        ? { amount: totalOf(invoice), invoice: invoice.number, due: invoice.due ? shortDate(invoice.due) : "", paid }
        : open.some((d) => d.kind === "invoice") ? null : w.client.amountDue,
    },
    clientDocs: open.map((d) => ({
      id: d.id, name: d.title,
      kind: d.kind === "proposal" ? "proposal" as const : d.kind === "invoice" || d.kind === "receipt" ? "invoice" as const : "contract" as const,
      status: d.stage === "paid" ? "paid" as const : d.stage === "signed" ? "accepted" as const : d.stage === "declined" ? "declined" as const : ["sign", "pay"].includes(clientAction(d)) ? "waiting" as const : "shared" as const,
      date: shortDate(d.created), size: "", amount: totalOf(d),
      summary: `${d.number}: ${d.lines.map((l) => l.label).join(", ") || d.title}`,
    })),
  };
}

/** The session a device portal runs as: a client, with no Supabase account behind it. */
export function deviceSession(v: ClientView): Session {
  return { accountId: `portal-${v.client.id}`, kind: "client", name: v.client.name, email: v.client.email, workspace: v.client.company, userId: null, actingAs: null, clientId: v.client.id };
}

/** `picked`: the project the client chose to look at; without one, the project being worked on. */
export function toClientWorkspace(v: ClientView, now = new Date(), picked = ""): WorkspaceData {
  const studio = v.brand?.name || v.studio || "Your studio";
  const meetings = v.meetings ?? [];
  const nextMeeting = meetings.filter((m) => m.status === "scheduled" && new Date(m.start).getTime() + m.minutes * 60_000 > now.getTime())
    .sort((a, b) => a.start.localeCompare(b.start))[0];
  const p = v.projects.find((x) => x.id === picked) ?? v.projects.find((x) => x.status !== "completed") ?? v.projects[0] ?? null;
  const summary = p && {
    name: p.name, progress: projectProgress(p),
    start: dayMonth(p.startDate) || dayMonth(p.createdAt), due: dayMonth(p.dueDate),
    revisionsUsed: p.revisionsUsed, revisionsIncluded: p.revisions,
  };
  const steps = p ? stageSteps(p.stage, p.status, p.stageDetails) : [];
  const requirements = p?.requirements.map((r, i) => ({ id: `r${i}`, name: r.text, done: r.done })) ?? [];
  const phases: Phase[] = p ? steps.map((s) => {
    const details = stageDetailsFor(p, s.name);
    const progress = s.done ? 100 : stageProgress(details);
    // Started: the current stage, or any stage with work on it (a status past planning, or some progress).
    const started = !s.done && (!!s.current || progress > 0 || details.status !== "planning");
    const stageLabel = s.done ? statusLabel.completed
      : details.status === "planning" ? (progress > 0 ? statusLabel.active : s.current ? statusLabel.planning : "Up next")
      : statusLabel[details.status];
    return {
      id: s.id, name: s.name, headline: s.name, status: s.done ? "done" : started ? "current" : "next",
      current: !!s.current, stageLabel,
      when: s.current && summary?.due ? `Project due ${summary.due}` : "", summary: "",
      progress,
      tasks: p.stageDetails ? details.tasks : s.current ? requirements : [],
    };
  }) : [];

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
      user: { name: v.client.name, company: v.client.company, freelancer: studio, email: v.client.email, logo: v.brand?.logo ?? null },
      meetings,
      today: now,
      milestones: steps,
      project: summary,
      amountDue: due ? { amount: due.amount, invoice: due.label, due: due.date, paid } : null,
    },
    clientProjects: {
      project: summary && { ...summary, freelancer: studio, lead: p?.lead ?? studio, nextCall: nextMeeting ? new Date(nextMeeting.start).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "" },
      phases,
      ...(p?.stageDetails && { requirements }),
      deliverables: [],
      ...(p && v.projects.length > 1 ? { all: v.projects.map(({ id, name, status }) => ({ id, name, done: status === "completed" })), openId: p.id } : {}),
    },
    // Messages are loaded live by the Messages sheet (useLiveChat); this names who they're with.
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
