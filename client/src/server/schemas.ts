// Input validation for every server action. Anything from the browser is untrusted: objects
// are strict (unknown keys are rejected), strings and lists have upper bounds, ids have one
// safe shape. No "server-only" import, so the tests can load it.
import { z } from "zod";
import { roleOrder, sectionList } from "@/data/team";

export const id = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, "Invalid id");
const str = (max: number) => z.string().trim().max(max);
const required = (max: number) => z.string().trim().min(1).max(max);
const isoDay = z.iso.date();
const email = z.union([z.literal(""), z.email().max(320)]);
const money = z.number().finite().min(0).max(1e10);
const tint = z.enum(["mint", "lime", "peach", "rose"]);
const list = <T extends z.ZodType>(item: T, max: number) => z.array(item).max(max);

/* ---------------- projects ---------------- */

export const projectStatus = z.enum(["planning", "active", "review", "completed", "on-hold"]);
export const priority = z.enum(["low", "medium", "high"]);

const commitments = z.strictObject({
  revisions: z.number().int().min(0).max(100),
  revisionsUsed: z.number().int().min(0).max(100),
  extraRevisionRate: money,
  responseHours: z.number().int().min(0).max(24 * 30),
  supportDays: z.number().int().min(0).max(3650),
  channel: str(60),
  meetings: str(60),
});

const quote = z.strictObject({
  items: list(z.strictObject({ id, label: str(160), qty: z.number().finite().min(0).max(1e5), rate: money }), 60),
  gst: z.boolean(),
  discount: money,
});

const milestone = z.strictObject({ id, label: str(120), share: z.number().int().min(0).max(100), due: str(20), status: z.enum(["paid", "due", "upcoming"]) });
const file = z.strictObject({ id, name: required(200), kind: z.enum(["proposal", "contract", "nda", "brief", "design", "other"]), size: str(40) });
const link = z.strictObject({ label: str(80), url: required(600).refine((u) => !/^\s*(javascript|data|vbscript):/i.test(u), "Unsafe link") });

export const newClientInput = z.strictObject({ id, name: required(120), company: required(160), email, phone: str(40), type: str(40) });

export const projectCreate = z.strictObject({
  id,
  clientId: id,
  name: required(120),
  type: required(40),
  status: projectStatus,
  priority,
  startDate: isoDay.nullable(),
  dueDate: isoDay,
  brief: str(4000),
  deliverables: list(required(200), 50),
  requirements: list(z.strictObject({ id, text: required(300) }), 100),
  links: list(link, 30),
  tags: list(required(40), 20),
  commitments,
  quote,
  milestones: list(milestone, 20).refine((ms) => !ms.length || ms.reduce((s, m) => s + m.share, 0) === 100, "Milestones must add up to 100%"),
  paymentTerms: str(40),
  files: list(file, 50),
  team: list(id, 50),
  lead: id.nullable(),
}).refine((p) => !p.startDate || p.startDate <= p.dueDate, { message: "Due date is before the start date", path: ["dueDate"] })
  .refine((p) => !p.lead || p.team.includes(p.lead), { message: "The lead must be on the team", path: ["lead"] });

export const projectPatch = z.strictObject({
  name: required(120),
  clientId: id,
  type: required(40),
  status: projectStatus,
  stage: required(40),
  progress: z.number().int().min(0).max(100),
  priority,
  brief: str(4000),
  startDate: isoDay.nullable(),
  dueDate: isoDay,
  archived: z.boolean(),
}).partial().refine((p) => Object.keys(p).length > 0, "Nothing to change");

export const projectTeam = z.strictObject({ team: list(id, 50), lead: id.nullable() })
  .refine((t) => !t.lead || t.team.includes(t.lead), { message: "The lead must be on the team", path: ["lead"] });

/* ---------------- clients ---------------- */

const details = z.strictObject({
  contactRole: str(80), whatsapp: str(40), website: str(300), industry: str(80), source: str(80),
  gstin: str(15), pan: str(10),
  address: z.strictObject({ line: str(300), city: str(80), state: str(80), pin: str(10) }),
  currency: z.enum(["INR", "USD", "EUR", "GBP"]), paymentTerms: str(40), preferredChannel: str(60),
});

const portal = z.strictObject({
  enabled: z.boolean(),
  email,
  permissions: list(z.enum(["projects", "documents", "payments", "messages", "approve", "revisions"]), 6),
  welcome: z.strictObject({ note: str(4000), signedBy: str(120), wrap: z.enum(["lilac", "peach", "lime", "sky", "rose"]) }).optional(),
});

const chatMsg = z.strictObject({ id: z.string().min(1).max(64), from: z.enum(["me", "them"]), text: required(4000), time: str(40) });

const clientFields = {
  name: required(120), company: required(160), email, phone: str(40), city: str(80),
  status: z.enum(["active", "lead", "past"]), tint, since: str(20),
  billed: money, outstanding: money,
  contacts: list(z.strictObject({ name: str(120), role: str(80) }), 20),
  tags: list(required(40), 20),
  notes: str(4000),
  chat: list(chatMsg, 500),
  details: details.optional(),
  portal: portal.optional(),
};

export const clientCreate = z.strictObject({ id, ...clientFields });
export const clientPatch = z.strictObject(clientFields).partial().refine((p) => Object.keys(p).length > 0, "Nothing to change");

/* ---------------- members ---------------- */

const sectionIds = sectionList.map((s) => s.id) as [string, ...string[]];
const teamRoles = roleOrder as [string, ...string[]]; // every role but owner

const memberFields = {
  name: required(120),
  email: z.email().max(320),
  role: z.enum(teamRoles),
  title: str(80),
  sections: list(z.enum(sectionIds), sectionIds.length),
  status: z.enum(["active", "invited"]),
  tint,
};

export const memberCreate = z.strictObject({ id, ...memberFields, projects: list(id, 200) });
export const memberUpdate = z.strictObject({ ...memberFields, projects: list(id, 200) });

