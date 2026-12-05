export type ToolTint = "green" | "sky" | "peach" | "lilac" | "rose" | "lime";
export type ToolGroup = "Sales" | "Legal" | "Money" | "Project";
export interface DocTool { id: string; name: string; desc: string; group: ToolGroup; tint: ToolTint; icon: string; popular?: boolean }
export interface ToolClient { id: string; name: string; company: string; email: string }
export interface ToolProject { id: string; clientId: string; name: string; budget: number; due: string }
export interface DesignOption { id: "minimal" | "studio" | "bold"; name: string; note: string }

export const docTools: DocTool[] = [
  { id: "proposal", name: "Proposal", desc: "Pitch scope, timeline and price so the client can say yes in one click.", group: "Sales", tint: "lilac", icon: "presentation", popular: true },
  { id: "contract", name: "Contract", desc: "Clear terms, revisions and payment rules, ready for e-sign.", group: "Legal", tint: "sky", icon: "signature", popular: true },
  { id: "invoice", name: "Invoice", desc: "GST-ready invoice with UPI and bank details, sent in seconds.", group: "Money", tint: "green", icon: "receipt", popular: true },
  { id: "quote", name: "Quotation", desc: "A quick price estimate before the full proposal.", group: "Sales", tint: "peach", icon: "calculator" },
  { id: "sow", name: "Scope of work", desc: "Every deliverable, milestone and exclusion written down.", group: "Project", tint: "lime", icon: "list" },
  { id: "nda", name: "NDA", desc: "Keep the client's ideas and files private, both ways.", group: "Legal", tint: "rose", icon: "lock" },
  { id: "change", name: "Change request", desc: "Extra work outside scope, with its new price and date.", group: "Project", tint: "peach", icon: "git" },
  { id: "receipt", name: "Payment receipt", desc: "Confirm money received and thank the client.", group: "Money", tint: "lime", icon: "badge" },
  { id: "reminder", name: "Payment reminder", desc: "A polite nudge for an invoice that is due or late.", group: "Money", tint: "rose", icon: "bell" },
  { id: "brief", name: "Onboarding brief", desc: "Questions and checklist to kick off a new project.", group: "Project", tint: "sky", icon: "clipboard" },
  { id: "handover", name: "Handover note", desc: "Final files, logins and sign-off when the work is done.", group: "Project", tint: "green", icon: "package" },
  { id: "retainer", name: "Retainer agreement", desc: "Monthly hours, price and rollover rules.", group: "Legal", tint: "lilac", icon: "repeat" },
];

export const toolClients: ToolClient[] = [
  { id: "c1", name: "Asha Rao", company: "Asha Foods", email: "asha@ashafoods.in" },
  { id: "c2", name: "Meera Iyer", company: "Bloom Studio", email: "meera@bloom.studio" },
  { id: "c3", name: "Kabir Shah", company: "Northwind Tea", email: "kabir@northwind.co" },
  { id: "c4", name: "Ritu Verma", company: "Pixel & Co", email: "ritu@pixelco.in" },
];

export const toolProjects: ToolProject[] = [
  { id: "p1", clientId: "c1", name: "Website redesign", budget: 60000, due: "20 Dec" },
  { id: "p2", clientId: "c1", name: "Menu photography", budget: 18000, due: "8 Jan" },
  { id: "p3", clientId: "c2", name: "Brand identity", budget: 45000, due: "15 Dec" },
  { id: "p4", clientId: "c3", name: "Packaging design", budget: 32000, due: "30 Dec" },
  { id: "p5", clientId: "c4", name: "Social media kit", budget: 22000, due: "12 Jan" },
];

export const designOptions: DesignOption[] = [
  { id: "minimal", name: "Minimal", note: "Quiet, lots of white space" },
  { id: "studio", name: "Studio", note: "Soft colour band, your logo" },
  { id: "bold", name: "Bold", note: "Big title, dark header" },
];

export const recentDocs = [
  { id: "r1", tool: "Invoice", title: "INV-015 · Website redesign", client: "Asha Foods", when: "2h ago", status: "Sent" },
  { id: "r2", tool: "Contract", title: "Contract v2 · Website redesign", client: "Asha Foods", when: "Yesterday", status: "Waiting" },
  { id: "r3", tool: "Proposal", title: "Brand identity proposal", client: "Bloom Studio", when: "3 days ago", status: "Accepted" },
];
