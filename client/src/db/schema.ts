// Neon Postgres schema (Drizzle). Supabase handles sign-in; this holds the workspace data.
// Every row carries workspace_id, and every child points at its parent through
// (workspace_id, id), so a row can never reference another workspace's data.
// Row-level security, roles and the app.* helper functions live in drizzle/0001_security.sql.
import { sql } from "drizzle-orm";
import { boolean, check, date, foreignKey, index, integer, jsonb, numeric, pgEnum, pgTable, primaryKey, smallint, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { ClientDetails, PortalAccess } from "@/data/clients";
import type { Commitments, PayMilestone, ProjectFile, ProjectStages, Quote } from "@/data/projects";

export const roleEnum = pgEnum("member_role", ["owner", "admin", "manager", "designer", "developer", "sales", "finance"]);
export const memberStatusEnum = pgEnum("member_status", ["active", "invited"]);
export const tintEnum = pgEnum("tint", ["mint", "lime", "peach", "rose"]);
export const clientStatusEnum = pgEnum("client_status", ["active", "lead", "past"]);
export const updateKindEnum = pgEnum("client_update_kind", ["payment", "doc", "project", "message"]);
export const projectStatusEnum = pgEnum("project_status", ["planning", "active", "review", "completed", "on-hold"]);
export const priorityEnum = pgEnum("priority", ["low", "medium", "high"]);
export const deviceStatusEnum = pgEnum("client_device_status", ["pending", "approved", "denied", "revoked"]);
export const messageSenderEnum = pgEnum("message_sender", ["studio", "client"]);
export const messageKindEnum = pgEnum("message_kind", ["text", "revision", "update"]);
export const revisionStatusEnum = pgEnum("revision_status", ["open", "done"]);

const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updated = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

/** One per freelancer or agency account; the Supabase user who signed up owns it. */
export const workspaces = pgTable("workspaces", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerUserId: uuid("owner_user_id").notNull().unique(),
  /** The studio name clients see in their portal (kept in step with the owner's profile). */
  studio: text("studio").notNull().default(""),
  /** Branding (Settings → Branding). Once set, the name is what clients see as the studio (drizzle/0016). */
  brandName: text("brand_name").notNull().default(""),
  /** The logo as a small data: URL (png, jpeg or webp, at most ~300 KB). */
  brandLogo: text("brand_logo"),
  createdAt: created(),
});

export const members = pgTable("members", {
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  id: text("id").notNull(),
  /** The Supabase user who signs in as this member (the owner today; teammates later). */
  userId: uuid("user_id"),
  name: text("name").notNull(),
  email: text("email").notNull(),
  role: roleEnum("role").notNull(),
  title: text("title").notNull(),
  sections: text("sections").array().notNull().default(sql`'{}'::text[]`),
  status: memberStatusEnum("status").notNull().default("invited"),
  tint: tintEnum("tint").notNull().default("mint"),
  joinedAt: date("joined_at"),
  createdAt: created(),
}, (t) => [
  primaryKey({ columns: [t.workspaceId, t.id] }),
  uniqueIndex("members_user_id_key").on(t.userId),
]);

export const clients = pgTable("clients", {
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  id: text("id").notNull(),
  name: text("name").notNull(),
  company: text("company").notNull(),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  city: text("city").notNull().default(""),
  status: clientStatusEnum("status").notNull().default("active"),
  tint: tintEnum("tint").notNull().default("mint"),
  since: text("since").notNull().default(""),
  billed: numeric("billed", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  outstanding: numeric("outstanding", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  contacts: jsonb("contacts").$type<{ name: string; role: string }[]>().notNull().default([]),
  tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
  notes: text("notes").notNull().default(""),
  details: jsonb("details").$type<ClientDetails>(),
  portal: jsonb("portal").$type<PortalAccess>(),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [
  primaryKey({ columns: [t.workspaceId, t.id] }),
  index("clients_workspace_status_idx").on(t.workspaceId, t.status),
]);

export const clientUpdates = pgTable("client_updates", {
  workspaceId: uuid("workspace_id").notNull(),
  id: text("id").notNull(),
  clientId: text("client_id").notNull(),
  text: text("text").notNull(),
  kind: updateKindEnum("kind").notNull(),
  createdAt: created(),
}, (t) => [
  primaryKey({ columns: [t.workspaceId, t.id] }),
  foreignKey({ columns: [t.workspaceId, t.clientId], foreignColumns: [clients.workspaceId, clients.id] }).onDelete("cascade"),
  index("client_updates_client_idx").on(t.workspaceId, t.clientId, t.createdAt),
]);

export const projects = pgTable("projects", {
  workspaceId: uuid("workspace_id").notNull(),
  id: text("id").notNull(),
  clientId: text("client_id").notNull(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  status: projectStatusEnum("status").notNull().default("planning"),
  stage: text("stage").notNull().default("Discovery"),
  progress: smallint("progress").notNull().default(0),
  stageDetails: jsonb("stage_details").$type<ProjectStages>().notNull().default({}),
  priority: priorityEnum("priority").notNull().default("medium"),
  startDate: date("start_date"),
  dueDate: date("due_date"),
  brief: text("brief").notNull().default(""),
  deliverables: text("deliverables").array().notNull().default(sql`'{}'::text[]`),
  links: jsonb("links").$type<{ label: string; url: string }[]>().notNull().default([]),
  tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
  commitments: jsonb("commitments").$type<Commitments>().notNull(),
  quote: jsonb("quote").$type<Quote>().notNull(),
  milestones: jsonb("milestones").$type<PayMilestone[]>().notNull().default([]),
  paymentTerms: text("payment_terms").notNull().default(""),
  /** File details only; the files themselves will live in object storage. */
  files: jsonb("files").$type<ProjectFile[]>().notNull().default([]),
  leadMemberId: text("lead_member_id"),
  createdBy: uuid("created_by"),
  version: integer("version").notNull().default(1),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [
  primaryKey({ columns: [t.workspaceId, t.id] }),
  foreignKey({ columns: [t.workspaceId, t.clientId], foreignColumns: [clients.workspaceId, clients.id] }).onDelete("restrict"),
  foreignKey({ columns: [t.workspaceId, t.leadMemberId], foreignColumns: [members.workspaceId, members.id] }),
  check("projects_progress_range", sql`${t.progress} between 0 and 100`),
  index("projects_workspace_status_idx").on(t.workspaceId, t.status, t.updatedAt.desc()),
  index("projects_client_idx").on(t.workspaceId, t.clientId),
  index("projects_lead_idx").on(t.workspaceId, t.leadMemberId),
]);

export const projectRequirements = pgTable("project_requirements", {
  workspaceId: uuid("workspace_id").notNull(),
  id: text("id").notNull(),
  projectId: text("project_id").notNull(),
  text: text("text").notNull(),
  done: boolean("done").notNull().default(false),
  position: smallint("position").notNull().default(0),
}, (t) => [
  primaryKey({ columns: [t.workspaceId, t.id] }),
  foreignKey({ columns: [t.workspaceId, t.projectId], foreignColumns: [projects.workspaceId, projects.id] }).onDelete("cascade"),
  index("project_requirements_project_idx").on(t.workspaceId, t.projectId, t.position),
]);

/** Who works on which project: the only copy (replaces project.team and member.projects). */
export const projectMembers = pgTable("project_members", {
  workspaceId: uuid("workspace_id").notNull(),
  projectId: text("project_id").notNull(),
  memberId: text("member_id").notNull(),
}, (t) => [
  primaryKey({ columns: [t.workspaceId, t.projectId, t.memberId] }),
  foreignKey({ columns: [t.workspaceId, t.projectId], foreignColumns: [projects.workspaceId, projects.id] }).onDelete("cascade"),
  foreignKey({ columns: [t.workspaceId, t.memberId], foreignColumns: [members.workspaceId, members.id] }).onDelete("cascade"),
  index("project_members_member_idx").on(t.workspaceId, t.memberId),
]);

/**
 * The conversation between the studio and one client (Chats, Clients → Chat, and the client
 * portal's Messages). Studio members write under RLS; clients only through the
 * app.client_* functions in drizzle/0013_messages_security.sql.
 */
export const messages = pgTable("messages", {
  workspaceId: uuid("workspace_id").notNull(),
  id: text("id").notNull(),
  clientId: text("client_id").notNull(),
  sender: messageSenderEnum("sender").notNull(),
  /** The teammate who wrote it (studio messages). Not a foreign key: messages outlive members. */
  memberId: text("member_id"),
  /** The writer's name when it was sent, so the thread still reads right after they leave. */
  author: text("author").notNull().default(""),
  kind: messageKindEnum("kind").notNull().default("text"),
  body: text("body").notNull(),
  /** Revisions: which round, and whether the studio has done it. */
  round: smallint("round"),
  status: revisionStatusEnum("status"),
  createdAt: created(),
  /** When the other side first saw it. */
  readAt: timestamp("read_at", { withTimezone: true }),
}, (t) => [
  primaryKey({ columns: [t.workspaceId, t.id] }),
  foreignKey({ columns: [t.workspaceId, t.clientId], foreignColumns: [clients.workspaceId, clients.id] }).onDelete("cascade"),
  index("messages_thread_idx").on(t.workspaceId, t.clientId, t.createdAt),
  check("messages_body_length", sql`char_length(${t.body}) between 1 and 24000`),
  check("messages_revision_fields", sql`(${t.kind} = 'revision') = (${t.round} is not null and ${t.status} is not null)`),
]);

/**
 * The portal link a freelancer shares with a client (one active link per client). The link
 * alone grants nothing: opening it asks the freelancer to approve that device.
 */
export const clientLinks = pgTable("client_links", {
  workspaceId: uuid("workspace_id").notNull(),
  id: text("id").notNull(),
  clientId: text("client_id").notNull(),
  /** Shown to the freelancer so they can copy the link again; lookups use token_hash. */
  token: text("token").notNull(),
  tokenHash: text("token_hash").notNull(),
  createdBy: uuid("created_by"),
  createdAt: created(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
}, (t) => [
  primaryKey({ columns: [t.workspaceId, t.id] }),
  foreignKey({ columns: [t.workspaceId, t.clientId], foreignColumns: [clients.workspaceId, clients.id] }).onDelete("cascade"),
  uniqueIndex("client_links_token_hash_key").on(t.tokenHash),
  index("client_links_client_idx").on(t.workspaceId, t.clientId),
]);

/** A browser that opened a client link: pending until the freelancer allows or denies it. */
export const clientDevices = pgTable("client_devices", {
  workspaceId: uuid("workspace_id").notNull(),
  id: text("id").notNull(),
  clientId: text("client_id").notNull(),
  linkId: text("link_id").notNull(),
  status: deviceStatusEnum("status").notNull().default("pending"),
  /** Shown on both screens while pending, so the freelancer can check who is asking. */
  pairCode: text("pair_code"),
  /** SHA-256 of the device's cookie secret. */
  sessionHash: text("session_hash").notNull(),
  label: text("label").notNull().default(""),
  place: text("place").notNull().default(""),
  createdAt: created(),
  decidedBy: uuid("decided_by"),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  /** Pending: 15 minutes to be approved. Approved: 90 days, renewed on each visit. */
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (t) => [
  primaryKey({ columns: [t.workspaceId, t.id] }),
  foreignKey({ columns: [t.workspaceId, t.linkId], foreignColumns: [clientLinks.workspaceId, clientLinks.id] }).onDelete("cascade"),
  uniqueIndex("client_devices_session_hash_key").on(t.sessionHash),
  index("client_devices_client_idx").on(t.workspaceId, t.clientId, t.status),
  index("client_devices_link_created_idx").on(t.linkId, t.createdAt),
]);

/**
 * An invite link for a teammate (/join/<token>). The member row exists first (added in Team);
 * accepting the invite attaches the signed-in Supabase account to it (members.user_id), which
 * only works when that account's verified email matches the member's email. One open invite
 * per member; making a new one revokes the old. Accepting goes through app.accept_invite
 * (drizzle/0007_team_invites_security.sql), never a direct write.
 */
export const memberInvites = pgTable("member_invites", {
  workspaceId: uuid("workspace_id").notNull(),
  id: text("id").notNull(),
  memberId: text("member_id").notNull(),
  /** Shown to owners and admins so they can copy the link again; lookups use token_hash. */
  token: text("token").notNull(),
  tokenHash: text("token_hash").notNull(),
  createdBy: uuid("created_by"),
  createdAt: created(),
  /** Open for 7 days. */
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  acceptedBy: uuid("accepted_by"),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
}, (t) => [
  primaryKey({ columns: [t.workspaceId, t.id] }),
  foreignKey({ columns: [t.workspaceId, t.memberId], foreignColumns: [members.workspaceId, members.id] }).onDelete("cascade"),
  uniqueIndex("member_invites_token_hash_key").on(t.tokenHash),
  index("member_invites_member_idx").on(t.workspaceId, t.memberId),
]);

/**
 * Pre-launch waitlist (/waitlist). Not workspace data: the app never reads or writes this
 * table directly. Visitors join through app.join_waitlist (drizzle/0005_waitlist_security.sql),
 * which also returns their place in line; RLS is on with no policies, so app_user sees nothing.
 */
export const waitlist = pgTable("waitlist", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  kind: text("kind").notNull().default("freelancer"),
  /** This person's own invite code, shared as /waitlist?ref=<code>. */
  code: text("code").notNull(),
  /** The code of whoever invited them, if any. */
  referredBy: text("referred_by"),
  createdAt: created(),
}, (t) => [
  uniqueIndex("waitlist_email_key").on(sql`lower(${t.email})`),
  uniqueIndex("waitlist_code_key").on(t.code),
  check("waitlist_kind_check", sql`${t.kind} in ('freelancer', 'agency')`),
]);
