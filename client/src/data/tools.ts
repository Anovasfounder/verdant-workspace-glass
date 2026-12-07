export type ToolTint = "green" | "sky" | "peach" | "lilac" | "rose" | "lime";
export type ToolGroup = "Sales" | "Legal" | "Money" | "Project";
export interface DocTool { id: string; name: string; desc: string; group: ToolGroup; tint: ToolTint; icon: string; popular?: boolean; keywords?: string }
export interface ToolClient { id: string; name: string; company: string; email: string }
export interface ToolProject { id: string; clientId: string; name: string; budget: number; due: string }
export interface RecentDoc { id: string; tool: string; title: string; client: string; when: string; status: string }
export interface DesignOption { id: "minimal" | "studio" | "bold"; name: string; note: string }

export const docTools: DocTool[] = [
  { id: "proposal", keywords: "pitch offer deck scope price", name: "Proposal", desc: "Pitch scope, timeline and price so the client can say yes in one click.", group: "Sales", tint: "lilac", icon: "presentation", popular: true },
  { id: "contract", keywords: "agreement terms esign sign legal", name: "Contract", desc: "Clear terms, revisions and payment rules, ready for e-sign.", group: "Legal", tint: "sky", icon: "signature", popular: true },
  { id: "invoice", keywords: "bill gst upi payment charge", name: "Invoice", desc: "GST-ready invoice with UPI and bank details, sent in seconds.", group: "Money", tint: "green", icon: "receipt", popular: true },
  { id: "quote", keywords: "estimate price quotation", name: "Quotation", desc: "A quick price estimate before the full proposal.", group: "Sales", tint: "peach", icon: "calculator" },
  { id: "sow", keywords: "scope deliverables milestones", name: "Scope of work", desc: "Every deliverable, milestone and exclusion written down.", group: "Project", tint: "lime", icon: "list" },
  { id: "nda", keywords: "confidential secret privacy", name: "NDA", desc: "Keep the client's ideas and files private, both ways.", group: "Legal", tint: "rose", icon: "lock" },
  { id: "change", keywords: "extra scope variation", name: "Change request", desc: "Extra work outside scope, with its new price and date.", group: "Project", tint: "peach", icon: "git" },
  { id: "receipt", keywords: "paid thanks payment", name: "Payment receipt", desc: "Confirm money received and thank the client.", group: "Money", tint: "lime", icon: "badge" },
  { id: "reminder", keywords: "due late overdue nudge", name: "Payment reminder", desc: "A polite nudge for an invoice that is due or late.", group: "Money", tint: "rose", icon: "bell" },
  { id: "brief", keywords: "kickoff onboarding questionnaire", name: "Onboarding brief", desc: "Questions and checklist to kick off a new project.", group: "Project", tint: "sky", icon: "clipboard" },
  { id: "handover", keywords: "delivery files final logins", name: "Handover note", desc: "Final files, logins and sign-off when the work is done.", group: "Project", tint: "green", icon: "package" },
  { id: "retainer", keywords: "monthly hours subscription", name: "Retainer agreement", desc: "Monthly hours, price and rollover rules.", group: "Legal", tint: "lilac", icon: "repeat" },
];

export const designOptions: DesignOption[] = [
  { id: "minimal", name: "Minimal", note: "Quiet, lots of white space" },
  { id: "studio", name: "Studio", note: "Soft colour band, your logo" },
  { id: "bold", name: "Bold", note: "Big title, dark header" },
];

