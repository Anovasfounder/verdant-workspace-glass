import { lazy, Suspense, type ComponentType, type ReactNode } from "react";
import type { SheetDef } from "./Sheet";
import { Skeleton } from "./Skeleton";
import type { SectionId } from "@/data/team";
import { SectionGuard } from "./Workspace";

// Every section except the two home pages. Opened with useSheet().open(id); the id is the
// `sheet` search param (e.g. /?sheet=leads, /client?sheet=payments).
// Each sheet is its own code chunk (keeps the home pages light) and is fetched while the
// browser is idle, so opening one is still instant.

/** Lazy component from a named export, plus a preload() that starts fetching its chunk. */
function lazyNamed<P extends object>(load: () => Promise<Record<string, unknown>>, name: string) {
  let p: Promise<Record<string, unknown>> | null = null;
  // Use the preloaded component directly. Suspending on a fresh .then() for
  // an already-loaded module otherwise shows a skeleton on the first click.
  let loaded: ComponentType<P> | undefined;
  const preload = () => (p ??= load().then((mod) => {
    loaded = mod[name] as ComponentType<P>;
    return mod;
  }, (error: unknown) => {
    p = null;
    throw error;
  }));
  const cold = lazy(() => preload().then((mod) => ({ default: mod[name] as ComponentType<P> })));
  return { get C() { return loaded ?? cold; }, preload };
}
const wrap = (id: string, node: ReactNode) => <Suspense fallback={<Skeleton id={id} />}>{node}</Suspense>;
/** Workspace sections check the viewer's role first (agency members see only what they're given). */
const guard = (id: SectionId, skeleton: string, node: ReactNode) => <SectionGuard id={id}>{wrap(skeleton, node)}</SectionGuard>;

const Leads = lazyNamed<{ top: ReactNode }>(() => import("./Leads"), "LeadsPage");
const Chats = lazyNamed<{ top: ReactNode }>(() => import("./Chats"), "ChatsPage");
const Marketing = lazyNamed(() => import("./Marketing"), "MarketingPage");
const Clients = lazyNamed<{ top: ReactNode }>(() => import("./Clients"), "ClientsPage");
const FDocs = lazyNamed(() => import("./FreelancerDocuments"), "FreelancerDocumentsPage");
const Money = lazyNamed<{ top: ReactNode }>(() => import("./Money"), "MoneyPage");
const Tools = lazyNamed<{ top: ReactNode }>(() => import("./Tools"), "ToolsPage");
const Projects = lazyNamed(() => import("./ClientProjects"), "ProjectsPage");
const WorkProjects = lazyNamed(() => import("./ProjectsBoard"), "ProjectsPage");
const Team = lazyNamed(() => import("./Team"), "TeamPage");
const Settings = lazyNamed(() => import("./Settings"), "SettingsPage");
const Profile = lazyNamed(() => import("./Profile"), "ProfilePage");
const CDocs = lazyNamed<{ top: ReactNode; freelancer: string }>(() => import("./ClientDocuments"), "DocumentsPage");
const Payments = lazyNamed(() => import("./ClientPayments"), "PaymentsPage");
const Messages = lazyNamed(() => import("./ClientMessages"), "MessagesPage");
const Updates = lazyNamed(() => import("./Updates"), "UpdatesPage");
const CMeetings = lazyNamed(() => import("./ClientMeetings"), "MeetingsPage");

export const freelancerSheets: SheetDef[] = [
  { id: "projects", title: "Projects", eyebrow: "Work", skeleton: "work-projects", preload: WorkProjects.preload, render: () => guard("projects", "work-projects", <WorkProjects.C />) },
  { id: "leads", title: "Leads", eyebrow: "Sales", preload: Leads.preload, render: () => guard("leads", "leads", <Leads.C top={null} />) },
  { id: "chats", title: "Chats", eyebrow: "Conversations", preload: Chats.preload, render: () => guard("chats", "chats", <Chats.C top={null} />) },
  { id: "marketing", title: "Marketing", eyebrow: "Growth", preload: Marketing.preload, render: () => guard("marketing", "marketing", <Marketing.C />) },
  { id: "clients", title: "Clients", eyebrow: "People", preload: Clients.preload, render: () => guard("clients", "clients", <Clients.C top={null} />) },
  { id: "documents", title: "Documents", eyebrow: "Paperwork", preload: FDocs.preload, render: () => guard("documents", "documents", <FDocs.C />) },
  { id: "money", title: "Money", eyebrow: "Earnings", preload: Money.preload, render: () => guard("money", "money", <Money.C top={null} />) },
  { id: "tools", title: "Tools", eyebrow: "Generators", preload: Tools.preload, render: () => guard("tools", "tools", <Tools.C top={null} />) },
  { id: "team", title: "Team", eyebrow: "Agency", skeleton: "team", preload: Team.preload, render: () => guard("team", "team", <Team.C />) },
  // Account settings: opened from the profile menu, not the dock. Everyone signed in can open it.
  { id: "settings", title: "Settings", eyebrow: "Account", skeleton: "settings", preload: Settings.preload, render: () => wrap("settings", <Settings.C />) },
  // The user's living avatar and names (profile menu → My profile). Workspace users only; clients have no profile sheet.
  // The updates log: opened from the profile menu and the Home card. Everyone signed in can open it.
  { id: "updates", title: "What's new", eyebrow: "Quicklee", preload: Updates.preload, render: () => wrap("updates", <Updates.C />) },
  { id: "profile", title: "My profile", eyebrow: "Account", skeleton: "profile", preload: Profile.preload, render: () => wrap("profile", <Profile.C />) },
];

/** The client portal's sheets; the eyebrow is the client's company. */
export const clientSheets = (user: { company: string; freelancer: string }): SheetDef[] => [
  { id: "projects", title: "Projects", eyebrow: user.company || "Client portal", preload: Projects.preload, render: () => wrap("projects", <Projects.C />) },
  { id: "documents", title: "Documents", eyebrow: user.company || "Client portal", skeleton: "client-documents", preload: CDocs.preload, render: () => wrap("client-documents", <CDocs.C top={null} freelancer={user.freelancer} />) },
  { id: "payments", title: "Payments", eyebrow: user.company || "Client portal", preload: Payments.preload, render: () => wrap("payments", <Payments.C />) },
  { id: "messages", title: "Messages", eyebrow: user.company || "Client portal", preload: Messages.preload, render: () => wrap("messages", <Messages.C />) },
  { id: "meetings", title: "Meetings", eyebrow: user.company || "Client portal", skeleton: "meetings", preload: CMeetings.preload, render: () => wrap("meetings", <CMeetings.C />) },
];

export const sheetSearch = (s: Record<string, unknown>): { sheet?: string } => (typeof s["sheet"] === "string" && s["sheet"] ? { sheet: s["sheet"] } : {});
