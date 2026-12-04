import type { Tint } from "./home";

/** Every section of the workspace portal a member can be given access to. */
export type SectionId = "home" | "leads" | "chats" | "marketing" | "clients" | "projects" | "documents" | "money" | "tools" | "team";
export const sectionList: { id: SectionId; label: string; hint: string }[] = [
  { id: "home", label: "Home", hint: "Their own dashboard (always on)" },
  { id: "projects", label: "Projects", hint: "Assigned projects, scope and files" },
  { id: "chats", label: "Chats", hint: "Client conversations and revisions" },
  { id: "clients", label: "Clients", hint: "Client profiles and contacts" },
  { id: "leads", label: "Leads", hint: "Pipeline and follow-ups" },
  { id: "marketing", label: "Marketing", hint: "Public page, posts and referrals" },
  { id: "documents", label: "Documents", hint: "Proposals, contracts, invoices" },
  { id: "money", label: "Money", hint: "Payments, withdrawals and earnings" },
  { id: "tools", label: "Tools", hint: "Document generators" },
  { id: "team", label: "Team", hint: "Members, roles and access" },
];

export type Role = "owner" | "admin" | "manager" | "designer" | "developer" | "sales" | "finance";
export const roles: Record<Role, { label: string; hint: string; sections: SectionId[]; allProjects: boolean }> = {
  owner: { label: "Owner", hint: "Everything, including billing and the team", sections: sectionList.map((s) => s.id), allProjects: true },
  admin: { label: "Admin", hint: "Everything except deleting the workspace", sections: sectionList.map((s) => s.id), allProjects: true },
  manager: { label: "Project manager", hint: "Runs projects and talks to clients", sections: ["home", "projects", "chats", "clients", "documents", "tools"], allProjects: false },
  designer: { label: "Designer", hint: "Works on assigned projects", sections: ["home", "projects", "chats", "documents"], allProjects: false },
  developer: { label: "Developer", hint: "Works on assigned projects", sections: ["home", "projects", "chats", "documents"], allProjects: false },
  sales: { label: "Sales", hint: "Leads, marketing and new clients", sections: ["home", "leads", "chats", "marketing", "clients", "tools"], allProjects: false },
  finance: { label: "Finance", hint: "Invoices, payments and payouts", sections: ["home", "clients", "money", "documents", "tools"], allProjects: true },
};
export const roleOrder: Role[] = ["admin", "manager", "designer", "developer", "sales", "finance"];

export interface Member {
  id: string; name: string; email: string; role: Role; title: string;
  sections: SectionId[]; projects: string[]; status: "active" | "invited"; tint: Tint; joined: string;
}

export const seedMembers: Member[] = [
  { id: "owner", name: "Arjun Mehta", email: "arjun@arjunstudio.in", role: "owner", title: "Founder", sections: roles.owner.sections, projects: [], status: "active", tint: "mint", joined: "Jan 2025" },
  { id: "m-priya", name: "Priya Nair", email: "priya@arjunstudio.in", role: "manager", title: "Project lead", sections: roles.manager.sections, projects: ["p1", "p2"], status: "active", tint: "lime", joined: "Mar 2025" },
  { id: "m-rohan", name: "Rohan Das", email: "rohan@arjunstudio.in", role: "developer", title: "Full-stack developer", sections: roles.developer.sections, projects: ["p1", "p3"], status: "active", tint: "peach", joined: "May 2025" },
  { id: "m-sana", name: "Sana Iqbal", email: "sana@arjunstudio.in", role: "designer", title: "Product designer", sections: roles.designer.sections, projects: ["p2", "p3"], status: "active", tint: "rose", joined: "Jul 2025" },
  { id: "m-kabir", name: "Kabir Shah", email: "kabir@arjunstudio.in", role: "sales", title: "Growth & sales", sections: roles.sales.sections, projects: [], status: "active", tint: "lime", joined: "Feb 2026" },
  { id: "m-neha", name: "Neha Kulkarni", email: "neha@arjunstudio.in", role: "finance", title: "Accounts", sections: roles.finance.sections, projects: [], status: "invited", tint: "peach", joined: "Invited 2 Dec" },
];
