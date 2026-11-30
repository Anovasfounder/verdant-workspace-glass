import type { SheetDef } from "./Sheet";
import { LeadsPage } from "./Leads";
import { ChatsPage } from "./Chats";
import { ClientsPage } from "./Clients";
import { MoneyPage } from "./Money";
import { ToolsPage } from "./Tools";
import { MarketingPage } from "./Marketing";
import { FreelancerDocumentsPage } from "./FreelancerDocuments";
import { DocumentsPage } from "./ClientDocuments";
import { PaymentsPage } from "./ClientPayments";
import { ProjectsPage } from "./ClientProjects";
import { MessagesPage } from "./ClientMessages";
import { clientUser } from "@/data/client";

// Every section except the two home pages. Opened with useSheet().open(id); the id is the
// `sheet` search param (e.g. /?sheet=leads, /client?sheet=payments).
export const freelancerSheets: SheetDef[] = [
  { id: "leads", title: "Leads", eyebrow: "Sales", render: () => <LeadsPage top={null} /> },
  { id: "chats", title: "Chats", eyebrow: "Conversations", render: () => <ChatsPage top={null} /> },
  { id: "marketing", title: "Marketing", eyebrow: "Growth", render: () => <MarketingPage /> },
  { id: "clients", title: "Clients", eyebrow: "People", render: () => <ClientsPage top={null} /> },
  { id: "documents", title: "Documents", eyebrow: "Paperwork", render: () => <FreelancerDocumentsPage /> },
  { id: "money", title: "Money", eyebrow: "Earnings", render: () => <MoneyPage top={null} /> },
  { id: "tools", title: "Tools", eyebrow: "Generators", render: () => <ToolsPage top={null} /> },
];

export const clientSheets: SheetDef[] = [
  { id: "projects", title: "Projects", eyebrow: clientUser.company, render: () => <ProjectsPage /> },
  { id: "documents", title: "Documents", eyebrow: clientUser.company, render: () => <DocumentsPage top={null} freelancer={clientUser.freelancer} /> },
  { id: "payments", title: "Payments", eyebrow: clientUser.company, render: () => <PaymentsPage /> },
  { id: "messages", title: "Messages", eyebrow: clientUser.company, render: () => <MessagesPage /> },
];

export const sheetSearch = (s: Record<string, unknown>): { sheet?: string } => (typeof s["sheet"] === "string" && s["sheet"] ? { sheet: s["sheet"] } : {});
