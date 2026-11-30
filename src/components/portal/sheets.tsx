import { lazy, Suspense, type ComponentType, type ReactNode } from "react";
import { SheetSkeleton, type SheetDef } from "./Sheet";
import { clientUser } from "@/data/client";

// Every section except the two home pages. Opened with useSheet().open(id); the id is the
// `sheet` search param (e.g. /?sheet=leads, /client?sheet=payments).
// Each sheet is its own code chunk (keeps the home pages light) and is fetched while the
// browser is idle, so opening one is still instant.

/** Lazy component from a named export, plus a preload() that starts fetching its chunk. */
function lazyNamed<P extends object>(load: () => Promise<Record<string, unknown>>, name: string) {
  let p: Promise<Record<string, unknown>> | null = null;
  const preload = () => (p ??= load());
  const C = lazy(() => preload().then((m) => ({ default: m[name] as ComponentType<P> })));
  return { C, preload };
}
const wrap = (node: ReactNode) => <Suspense fallback={<SheetSkeleton />}>{node}</Suspense>;

const Leads = lazyNamed<{ top: ReactNode }>(() => import("./Leads"), "LeadsPage");
const Chats = lazyNamed<{ top: ReactNode }>(() => import("./Chats"), "ChatsPage");
const Marketing = lazyNamed(() => import("./Marketing"), "MarketingPage");
const Clients = lazyNamed<{ top: ReactNode }>(() => import("./Clients"), "ClientsPage");
const FDocs = lazyNamed(() => import("./FreelancerDocuments"), "FreelancerDocumentsPage");
const Money = lazyNamed<{ top: ReactNode }>(() => import("./Money"), "MoneyPage");
const Tools = lazyNamed<{ top: ReactNode }>(() => import("./Tools"), "ToolsPage");
const Projects = lazyNamed(() => import("./ClientProjects"), "ProjectsPage");
const CDocs = lazyNamed<{ top: ReactNode; freelancer: string }>(() => import("./ClientDocuments"), "DocumentsPage");
const Payments = lazyNamed(() => import("./ClientPayments"), "PaymentsPage");
const Messages = lazyNamed(() => import("./ClientMessages"), "MessagesPage");

export const freelancerSheets: SheetDef[] = [
  { id: "leads", title: "Leads", eyebrow: "Sales", preload: Leads.preload, render: () => wrap(<Leads.C top={null} />) },
  { id: "chats", title: "Chats", eyebrow: "Conversations", preload: Chats.preload, render: () => wrap(<Chats.C top={null} />) },
  { id: "marketing", title: "Marketing", eyebrow: "Growth", preload: Marketing.preload, render: () => wrap(<Marketing.C />) },
  { id: "clients", title: "Clients", eyebrow: "People", preload: Clients.preload, render: () => wrap(<Clients.C top={null} />) },
  { id: "documents", title: "Documents", eyebrow: "Paperwork", preload: FDocs.preload, render: () => wrap(<FDocs.C />) },
  { id: "money", title: "Money", eyebrow: "Earnings", preload: Money.preload, render: () => wrap(<Money.C top={null} />) },
  { id: "tools", title: "Tools", eyebrow: "Generators", preload: Tools.preload, render: () => wrap(<Tools.C top={null} />) },
];

export const clientSheets: SheetDef[] = [
  { id: "projects", title: "Projects", eyebrow: clientUser.company, preload: Projects.preload, render: () => wrap(<Projects.C />) },
  { id: "documents", title: "Documents", eyebrow: clientUser.company, preload: CDocs.preload, render: () => wrap(<CDocs.C top={null} freelancer={clientUser.freelancer} />) },
  { id: "payments", title: "Payments", eyebrow: clientUser.company, preload: Payments.preload, render: () => wrap(<Payments.C />) },
  { id: "messages", title: "Messages", eyebrow: clientUser.company, preload: Messages.preload, render: () => wrap(<Messages.C />) },
];

export const sheetSearch = (s: Record<string, unknown>): { sheet?: string } => (typeof s["sheet"] === "string" && s["sheet"] ? { sheet: s["sheet"] } : {});
