// Settings → Lee: what Lee may prepare for this workspace. Kept as an "off" list in the business
// record (drizzle/0028_business.sql: everyone reads it, only the owner and admins change it), so a
// skill added later starts on. Used by the settings screen, prepareAction (cards for a skill that is
// off are dropped) and the server (the prompt leaves them out and a stray one is stripped).

export const LEE_SKILLS = ["messages", "meetings", "clients", "projects", "leads", "documents", "todos", "later", "today", "emails"] as const;
export type LeeSkill = (typeof LEE_SKILLS)[number];

export const leeSkillInfo: Record<LeeSkill, { label: string; body: string }> = {
  messages: { label: "Message clients", body: "Write a chat message to a client for you to check and send." },
  meetings: { label: "Book, move and cancel meetings", body: "The client gets the invite, the new time or the cancellation." },
  clients: { label: "Update client details", body: "Email, phone, city, and notes added under the old ones." },
  projects: { label: "Update projects", body: "Status, progress, due date and priority, or archive one." },
  leads: { label: "Add and update leads", body: "New leads, their stage, how hot they are and the next step." },
  documents: { label: "Start draft documents", body: "Invoices, proposals and contracts as drafts. Nothing is sent." },
  todos: { label: "Add to-dos", body: "Tasks in your to-do list." },
  today: { label: "Plan my day", body: "Every hour Lee checks money owed, papers with no reply, leads, projects and meetings, and lists what needs you." },
  emails: { label: "Email clients and run Autopilot", body: "Email a client now, change Autopilot, and send or stop the emails Lee has waiting. Owner and admins only." },
  later: { label: "Follow up later", body: "Check something on a date you pick, then ask you before doing it." },
};

/** Which skill an action needs. Names are the action types Lee proposes (server and browser). */
export function skillOf(type: string, target?: string): LeeSkill | null {
  switch (type) {
    case "message": return "messages";
    case "meeting": case "reschedule": case "cancel_meeting": return "meetings";
    case "client_update": return "clients";
    case "project_update": return "projects";
    case "lead": case "lead_update": return "leads";
    case "document": return "documents";
    case "todo": return "todos";
    case "later": return "later";
    case "email": case "autopilot": case "outbox": return "emails";
    case "edit": return target === "client" ? "clients" : target === "project" ? "projects" : target === "lead" ? "leads" : null;
    default: return null;
  }
}

/** Only real skill names, each once (the saved list may come from an older or tampered record). */
export const cleanOff = (off: readonly string[] | undefined): LeeSkill[] =>
  LEE_SKILLS.filter((s) => off?.includes(s));

/** False when the owner turned this action's skill off. Unknown types are left to prepareAction. */
export function skillAllowed(off: readonly string[] | undefined, type: string, target?: string): boolean {
  const s = skillOf(type, target);
  return !s || !off?.includes(s);
}

/** The off list after one switch is flipped. */
export const toggleSkill = (off: readonly string[] | undefined, skill: LeeSkill, on: boolean): LeeSkill[] =>
  cleanOff(on ? (off ?? []).filter((s) => s !== skill) : [...(off ?? []), skill]);
