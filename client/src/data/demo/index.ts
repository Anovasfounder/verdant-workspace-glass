// The /demo design reference: the full portal with sample records, no sign-in needed.
import type { Session } from "@/lib/identity";
import type { WorkspaceData } from "../workspace";
import { notchFeeds } from "./notch";
import * as r from "./records";
import { seedMeetings, toClientMeetings } from "../meetings";

export const demoWorkspace: WorkspaceData = {
  home: { stats: r.stats, actions: r.actions, notices: r.notices, goal: r.goal },
  activity: { freelancer: r.freelancerActivity, client: r.clientActivity, search: r.freelancerSearch },
  todos: [
    { id: "1", text: "Reply to client feedback", done: true },
    { id: "2", text: "Send invoice 015", done: true },
    { id: "3", text: "Export assets for handoff", done: false },
    { id: "4", text: "Follow up with Meera", done: false },
  ],
  notch: notchFeeds,
  threads: r.threadsSeed,
  leads: r.leadsSeed,
  documents: r.fdocsSeed,
  marketing: { page: r.publicPage, posts: r.postsSeed, testimonials: r.testimonials, reviewAsks: r.reviewAsks },
  money: { methods: r.methods, revenue: r.revenue, funds: r.funds, requests: r.requests, sent: r.sent, payments: r.payments, withdrawals: r.withdrawals },
  tools: { clients: r.toolClients, projects: r.toolProjects, recent: r.recentDocs },
  client: {
    user: { ...r.clientUser, email: "asha@ashafoods.in", logo: "/demo/studio-logo.svg" },
    meetings: toClientMeetings(seedMeetings().map((m) => (m.mode === "meet" && m.status === "scheduled" ? { ...m, link: "https://meet.google.com/abc-defg-hij" } : m)), "asha"),
    today: r.clientToday,
    stats: r.clientStats,
    actions: r.clientActions,
    updates: r.clientUpdates,
    milestones: r.milestones,
    project: r.currentProject,
    amountDue: r.amountDue,
    files: r.files,
    ai: { suggestions: r.aiSuggestions, answers: r.aiAnswers },
  },
  clientProjects: { project: r.clientProject, phases: r.phases, deliverables: r.deliverables },
  clientPayments: { project: r.paymentProject, request: r.paymentRequest, plan: r.plan, history: r.history, payee: r.payeeBank },
  clientMessages: { with: r.chatWith, messages: r.cMessages, autoReplies: r.autoReplies, fallbackReply: r.fallbackReply },
  clientDocs: r.clientDocs,
  moments: r.moments,
};

/** Starting values for the editable stores (members, projects, clients) in the demo. */
export const demoSeeds = {
  members: r.seedMembers,
  projects: r.seedProjects,
  clients: r.clientProfiles,
};

const owner = r.seedMembers.find((m) => m.id === "owner")!;

export const demoSessions: Record<"workspace" | "client", Session> = {
  workspace: { accountId: "demo", kind: "agency", name: owner.name, email: owner.email, workspace: "Arjun Studio", userId: "owner", actingAs: null, teamSize: "2-10" },
  client: { accountId: "demo-client", kind: "client", name: "Asha Rao", email: "asha@ashafoods.in", workspace: "Asha Foods", userId: null, actingAs: null, clientId: "asha" },
};
