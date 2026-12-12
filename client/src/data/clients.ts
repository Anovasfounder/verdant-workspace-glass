import type { Tint } from "./home";
import type { WelcomeKit } from "./welcome";

export type ClientStatus = "active" | "lead" | "past";
export interface ChatMsg { id: string; from: "me" | "them"; text: string; time: string }
export interface ClientUpdate { id: string; text: string; time: string; kind: "payment" | "doc" | "project" | "message"; /** ISO time, when known (always for saved accounts). */ at?: string }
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
  enabled: boolean; email: string;
  permissions: PortalPermission[];
  /** The welcome kit the client unwraps on first sign-in (note, signature, wrap). Default note when unset. */
  welcome?: WelcomeKit | undefined;
}

export const statusLabel: Record<ClientStatus, string> = { active: "Active", lead: "Lead", past: "Past" };
