import type { Tint } from "./home";
import type { WelcomeKit } from "./welcome";

export type ClientStatus = "active" | "lead" | "past";
export interface ChatMsg { id: string; from: "me" | "them"; text: string; time: string }
export interface ClientUpdate { id: string; text: string; time: string; kind: "payment" | "doc" | "project" | "message" }
export interface ClientProfile {
  id: string; name: string; company: string; email: string; phone: string; city: string;
  status: ClientStatus; tint: Tint; since: string;
  billed: number; outstanding: number;
  project?: { name: string; stage: string; progress: number; due: string };
  contacts: { name: string; role: string }[];
  tags: string[]; notes: string;
  chat: ChatMsg[]; updates: ClientUpdate[];
  /** Extra profile and billing details (set in the Add client form). */
  details?: ClientDetails;
  /** Client portal login set up by the freelancer / agency. */
  portal?: PortalAccess;
}

export interface ClientDetails {
  contactRole: string; whatsapp: string; website: string; industry: string; source: string;
  gstin: string; pan: string; address: { line: string; city: string; state: string; pin: string };
  currency: "INR" | "USD" | "EUR" | "GBP"; paymentTerms: string; preferredChannel: string;
}

export type PortalPermission = "projects" | "documents" | "payments" | "messages" | "approve" | "revisions";
export const portalPermissions: { id: PortalPermission; label: string; hint: string }[] = [
  { id: "projects", label: "See projects", hint: "Progress, milestones and deliveries" },
  { id: "approve", label: "Approve deliveries", hint: "Sign off designs and builds" },
  { id: "revisions", label: "Request revisions", hint: "Counts against included revisions" },
  { id: "documents", label: "Documents", hint: "Proposals, contracts, invoices" },
  { id: "payments", label: "Pay invoices", hint: "UPI, card or bank transfer" },
  { id: "messages", label: "Messages", hint: "Chat with your team" },
];

export interface PortalAccess {
  enabled: boolean; email: string; password: string; mustChange: boolean; twoFactor: boolean;
  permissions: PortalPermission[]; status: "not-invited" | "invited" | "active"; invitedVia?: "email" | "whatsapp" | "link";
  /** The welcome kit the client unwraps on first sign-in (note, signature, wrap). Default note when unset. */
  welcome?: WelcomeKit | undefined;
}

export const clientProfiles: ClientProfile[] = [
  { id: "asha", portal: { enabled: true, email: "asha@ashafoods.in", password: "asha2026", mustChange: false, twoFactor: false, permissions: ["projects", "approve", "revisions", "documents", "payments", "messages"], status: "active", invitedVia: "email" },
    name: "Asha Rao", company: "Asha Foods", email: "asha@ashafoods.in", phone: "+91 98200 11223", city: "Pune", status: "active", tint: "mint", since: "Aug 2026",
    billed: 60000, outstanding: 24000, project: { name: "Online store", stage: "Backend", progress: 60, due: "12 Dec" },
    contacts: [{ name: "Asha Rao", role: "Owner" }, { name: "Vikram", role: "Operations" }], tags: ["E-commerce", "Retainer"],
    notes: "Prefers WhatsApp for quick questions. Pays on time after a reminder.",
    chat: [
      { id: "1", from: "them", text: "Hi Arjun, the homepage looks lovely!", time: "10:12" },
      { id: "2", from: "me", text: "Thanks Asha! Backend starts this week.", time: "10:15" },
      { id: "3", from: "them", text: "Can we add a payment gateway too?", time: "10:20" },
    ],
    updates: [
      { id: "u1", text: "Accepted proposal for Online store", time: "12m ago", kind: "doc" },
      { id: "u2", text: "Invoice 014 is 5 days late", time: "Today", kind: "payment" },
      { id: "u3", text: "Frontend milestone delivered", time: "2 days ago", kind: "project" },
    ] },
  { id: "meera", name: "Meera Shah", company: "Meera Interiors", email: "meera@interiors.co", phone: "+91 99870 44556", city: "Mumbai", status: "active", tint: "lime", since: "Jun 2026",
    billed: 84000, outstanding: 0, project: { name: "Brand website", stage: "Launch", progress: 85, due: "4 Dec" },
    contacts: [{ name: "Meera Shah", role: "Founder" }], tags: ["Website"],
    notes: "Loves minimal design. Wants launch before Christmas.",
    chat: [{ id: "1", from: "them", text: "Payment sent 🙌", time: "Yesterday" }, { id: "2", from: "me", text: "Received, thank you!", time: "Yesterday" }],
    updates: [{ id: "u1", text: "Payment of ₹24,000 received", time: "1h ago", kind: "payment" }, { id: "u2", text: "Approved final design", time: "3 days ago", kind: "project" }] },
  { id: "kunal", name: "Kunal Mehta", company: "Kunal Fitness", email: "kunal@kfit.in", phone: "+91 90040 77889", city: "Bengaluru", status: "active", tint: "peach", since: "Nov 2026",
    billed: 30000, outstanding: 45000, project: { name: "Booking web app", stage: "Design", progress: 25, due: "20 Jan" },
    contacts: [{ name: "Kunal Mehta", role: "Owner" }, { name: "Riya", role: "Marketing" }, { name: "Dev", role: "Trainer" }], tags: ["Web app", "New"],
    notes: "Needs class booking + payments. Reviewing contract.",
    chat: [{ id: "1", from: "me", text: "Contract is ready for you to review.", time: "3h ago" }],
    updates: [{ id: "u1", text: "Viewed the contract", time: "3h ago", kind: "doc" }] },
  { id: "ravi", name: "Ravi Iyer", company: "Iyer & Co", email: "ravi@iyerco.com", phone: "+91 98450 33221", city: "Chennai", status: "lead", tint: "rose", since: "Nov 2026",
    billed: 0, outstanding: 0, contacts: [{ name: "Ravi Iyer", role: "Partner" }], tags: ["Lead", "LinkedIn"],
    notes: "Wants a law-firm website. Follow up today.",
    chat: [{ id: "1", from: "them", text: "Can you share a rough quote?", time: "Yesterday" }],
    updates: [{ id: "u1", text: "New lead from LinkedIn", time: "Yesterday", kind: "message" }] },
];

export const statusLabel: Record<ClientStatus, string> = { active: "Active", lead: "Lead", past: "Past" };
