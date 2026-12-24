"use server";

// Data server actions for the portal (projects, clients, team). Each one:
//   1. verifies the Supabase session (requireDbActor),
//   2. validates its input with zod (strict: unknown keys are rejected),
//   3. runs one transaction as that user, where RLS limits it to their workspace and role,
//   4. returns { ok, data } or a safe error message (never SQL or stack traces).
import type { z } from "zod";
import { dbConfigured } from "@/db/client";
import { fail, ok, type ActionError, type ActionResult } from "@/lib/action-result";
import { ActionAuthError, requireDbActor } from "@/server/auth";
import * as data from "@/server/data";
import { planLimitError } from "@/server/plan-access";
import { sweepProjectFilesAction } from "./project-files";
import { clientCreate, clientPatch, id, memberCreate, memberUpdate, newClientInput, projectCreate, projectPatch, projectTeam } from "@/server/schemas";

/** Postgres error codes worth telling apart; everything else is a generic failure. */
type Failure = { ok: false; error: ActionError; message: string; latest?: unknown };
function fromError(e: unknown): Failure {
  if (e instanceof ActionAuthError) return e.kind === "unauthorized" ? fail("unauthorized", "Your session ended. Sign in again.") : fail("forbidden", "You can't change this.");
  if (e instanceof data.Forbidden) return fail("forbidden", "You don't have permission to change this.");
  if (e instanceof data.NotFound) return fail("not_found", "This was deleted or isn't shared with you.");
  if (e instanceof data.Conflict) return { ...fail("conflict", "Someone else changed this. Showing the latest version."), latest: e.current };
  const over = planLimitError(e);
  if (over) return over;
  const code = (e as { code?: unknown } | null)?.code;
  if (code === "42501") return fail("forbidden", "You don't have permission to change this.");
  if (code === "23503") return fail("invalid", "Check the linked client, projects and team members before saving.");
  if (code === "23505") return fail("conflict", "This already exists.");
  if (code === "23514" || code === "22P02" || code === "22007") return fail("invalid", "Some details aren't valid.");
  console.error("[data action] failed", typeof code === "string" ? code : (e as Error)?.name);
  return fail("failed", "Couldn't save. Check your connection and try again.");
}

async function run<T>(work: (userId: string) => Promise<T>): Promise<ActionResult<T>> {
  if (!dbConfigured) return fail("offline", "The database isn't connected yet.");
  try {
    const { userId } = await requireDbActor();
    return ok(await work(userId));
  } catch (e) {
    return fromError(e) as ActionResult<T>;
  }
}

function parse<S extends z.ZodType>(schema: S, value: unknown): z.infer<S> | null {
  const r = schema.safeParse(value);
  return r.success ? r.data : null;
}
const invalid = fail("invalid", "Some details aren't valid.");

/* ---------------- projects ---------------- */

export async function createProjectAction(input: unknown, newClient: unknown) {
  const p = parse(projectCreate, input);
  const nc = newClient == null ? null : parse(newClientInput, newClient);
  if (!p || (newClient != null && !nc) || (nc && nc.id !== p.clientId)) return invalid;
  return run((u) => data.createProject(u, p, nc));
}

export async function updateProjectAction(projectId: unknown, patch: unknown, version?: unknown) {
  const pid = parse(id, projectId), ch = parse(projectPatch, patch);
  const v = version === undefined ? undefined : typeof version === "number" && Number.isInteger(version) && version > 0 ? version : null;
  if (!pid || !ch || v === null) return invalid;
  return run((u) => data.updateProject(u, pid, ch, v));
}

export async function setRequirementAction(projectId: unknown, requirementId: unknown, done: unknown) {
  const pid = parse(id, projectId), rid = parse(id, requirementId);
  if (!pid || !rid || typeof done !== "boolean") return invalid;
  return run((u) => data.setRequirement(u, pid, rid, done));
}

export async function setProjectTeamAction(projectId: unknown, team: unknown) {
  const pid = parse(id, projectId), t = parse(projectTeam, team);
  if (!pid || !t) return invalid;
  return run((u) => data.setProjectTeam(u, pid, t));
}

export async function deleteProjectAction(projectId: unknown) {
  const pid = parse(id, projectId);
  if (!pid) return invalid;
  const result = await run((u) => data.deleteProject(u, pid));
  // The project's files went to the storage trash with it; delete them from storage too.
  if (result.ok) await sweepProjectFilesAction();
  return result;
}

/* ---------------- clients ---------------- */

export async function deleteClientAction(input:unknown) {
  const cid=parse(id,input);
  if(!cid) return invalid;
  return run(u=>data.deleteClient(u,cid));
}

export async function createClientAction(input: unknown) {
  const c = parse(clientCreate, input);
  if (!c) return invalid;
  return run((u) => data.createClient(u, c));
}

export async function updateClientAction(clientId: unknown, patch: unknown) {
  const cid = parse(id, clientId), ch = parse(clientPatch, patch);
  if (!cid || !ch) return invalid;
  return run((u) => data.updateClient(u, cid, ch));
}

/* ---------------- team ---------------- */

export async function createMemberAction(input: unknown) {
  const m = parse(memberCreate, input);
  if (!m) return invalid;
  return run((u) => data.createMember(u, m));
}

export async function updateMemberAction(memberId: unknown, input: unknown) {
  const mid = parse(id, memberId), m = parse(memberUpdate, input);
  if (!mid || !m || mid === "owner") return invalid;
  return run((u) => data.updateMember(u, mid, m));
}

export async function deleteMemberAction(memberId: unknown) {
  const mid = parse(id, memberId);
  if (!mid || mid === "owner") return invalid;
  return run((u) => data.deleteMember(u, mid));
}
