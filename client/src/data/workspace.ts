// Everything the portals show, in one shape. Components read it with useWorkspaceData().
//
// The real dashboard (/ and /client) gets `emptyWorkspace`. The design reference at /demo
// gets the sample records in ./demo. To connect the backend, build a WorkspaceData from it
// and pass it to <WorkspaceDataContext.Provider> around the portal (see components/portal/Gate).
// Members, projects and clients are not here: they live in the editable stores in lib/session.
import { createContext, useContext } from "react";
import type { Activity, SearchItem } from "./activity";
import type { Thread } from "./chats";
import type { CMsg } from "./clientMessages";
import type { ClientPayment, Instalment, PaymentRequest } from "./clientPayments";
import type { Deliverable, Phase, Task } from "./clientProjects";
import type { ClientDoc } from "./documents";
import type { FDoc } from "./freelancerDocs";
import type { ActionItem, Notice, Stat } from "./home";
import type { Lead } from "./leads";
import type { MonthActual, PublicPage, ReviewAsk, Testimonial, Workboard } from "./marketing";
import type { ClientRequest, Funds, PayMethod, Payment, Revenue, SentItem, Withdrawal } from "./money";
import type { Moment } from "./welcome";
import type { ClientMeeting } from "./meetings";

export type NotchItem = { top: string; main: string };
export interface Todo { id: string; text: string; done: boolean }

export interface ClientProjectSummary { name: string; progress: number; start: string; due: string; revisionsUsed: number; revisionsIncluded: number }
export interface MilestoneStep { id: string; name: string; done: boolean; current?: boolean }
export interface SharedFile { id: string; name: string; meta: string; tag: string }

export interface WorkspaceData {
  /** Freelancer / agency home. */
  home: { stats: Stat[]; actions: ActionItem[]; notices: Notice[]; goal: { collected: number; target: number; invoicedUnpaid: number } };
  activity: { freelancer: Activity[]; client: Activity[]; search: SearchItem[] };
  /** The quick dock's to-do list before the person adds their own (saved in the browser after that). */
  todos: Todo[];
  /** Rotating lines in the top notch, by path ("/", "/leads", "/client/payments"…). */
  notch: Record<string, NotchItem[]>;
  threads: Thread[];
  leads: Lead[];
  documents: FDoc[];
  marketing: { page: PublicPage; board: Workboard; actuals: Record<string, MonthActual>; testimonials: Testimonial[]; reviewAsks: ReviewAsk[] };
  money: { methods: PayMethod[]; revenue: Revenue; funds: Funds; requests: ClientRequest[]; sent: SentItem[]; payments: Payment[]; withdrawals: Withdrawal[] };

  /** Client portal. */
  client: {
    /** Who is signed in, their company and the studio they work with. */
    user: { name: string; company: string; freelancer: string; email: string; /** The studio's logo (Settings → Branding), a data: URL. */ logo?: string | null };
    /** Meetings the studio booked with this client (upcoming and past). */
    meetings: ClientMeeting[];
    /** The client portal's "today" (sample data is written as of a fixed day). */
    today: Date;
    stats: Stat[];
    actions: ActionItem[];
    updates: Notice[];
    milestones: MilestoneStep[];
    project: ClientProjectSummary | null;
    amountDue: { amount: number; invoice: string; due: string; paid: number } | null;
    files: SharedFile[];
    /** Questions the assistant suggests, and its answers to them. */
    ai: { suggestions: string[]; answers: Record<string, string> };
  };
  clientProjects: { project: (ClientProjectSummary & { freelancer: string; lead: string; nextCall: string }) | null; phases: Phase[]; deliverables: Deliverable[]; requirements?: Task[]; /** Every project shared with this client, when there is more than one. */ all?: { id: string; name: string; done: boolean }[]; openId?: string };
  clientPayments: {
    project: { name: string; contractTotal: number; freelancer: string; payee: string; gstin: string } | null;
    request: PaymentRequest | null;
    plan: Instalment[];
    history: ClientPayment[];
    payee: { name: string; bank: string; account: string; ifsc: string; upi: string } | null;
  };
  clientMessages: { with: { name: string; studio: string; online: boolean; replies: string } | null; messages: CMsg[]; autoReplies: Record<string, string>; fallbackReply: string | null };
  clientDocs: ClientDoc[];
  moments: Moment[];
}

export const emptyWorkspace: WorkspaceData = {
  home: { stats: [], actions: [], notices: [], goal: { collected: 0, target: 0, invoicedUnpaid: 0 } },
  activity: { freelancer: [], client: [], search: [] },
  todos: [],
  notch: {},
  threads: [],
  leads: [],
  documents: [],
  marketing: {
    page: { url: "", name: "", owner: "", city: "", tagline: "", services: [], rating: 0, reviews: 0, views: 0, enquiries: 0, viewsTrend: [] },
    board: { posts: [] }, actuals: {}, testimonials: [], reviewAsks: [],
  },
  money: {
    methods: [],
    revenue: { total: 0, change: 0, months: [], series: [] },
    funds: { available: 0, incoming: 0, change: 0, series: [] },
    requests: [], sent: [], payments: [], withdrawals: [],
  },
  client: {
    user: { name: "", company: "", freelancer: "", email: "" },
    meetings: [],
    today: new Date(),
    stats: [], actions: [], updates: [], milestones: [],
    project: null, amountDue: null, files: [],
    ai: { suggestions: [], answers: {} },
  },
  clientProjects: { project: null, phases: [], deliverables: [] },
  clientPayments: { project: null, request: null, plan: [], history: [], payee: null },
  clientMessages: { with: null, messages: [], autoReplies: {}, fallbackReply: null },
  clientDocs: [],
  moments: [],
};

export const WorkspaceDataContext = createContext<WorkspaceData>(emptyWorkspace);
export const useWorkspaceData = () => useContext(WorkspaceDataContext);
