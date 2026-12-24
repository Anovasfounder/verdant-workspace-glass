"use server";

// Project files (Supabase Storage). The studio uploads to a project and decides who sees each file;
// a client device downloads what was shared and approves or sends back what was asked.
// Uploads: prepare (a signed PUT link) → the browser PUTs to storage → finish (checks the object, saves
// the row). Every call checks access in the database (app.project_files / app.portal_files).
import { cookies } from "next/headers";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { asUser, db, dbConfigured } from "@/db/client";
import { hit } from "@/lib/rate-limit";
import { FILE_NAME_RE, fileKinds, MAX_FILE_BYTES, previewable, type PortalFile, type ProjectFilesState } from "@/lib/project-files";
import { ActionAuthError, requireDbActor } from "@/server/auth";
import { DEVICE_COOKIE, sha256 } from "@/server/client-access";
import { downloadUrl, filesConfigured, objectInfo, objectKey, removeObjects, uploadUrl } from "@/server/project-storage";
import { planLimit, planLimitError } from "@/server/plan-access";
import { id } from "@/server/schemas";

/** `plan`: refused by the plan's limit, so the screen can offer the plans. */
type Result<T> = { ok: true; data: T } | { ok: false; message: string; plan?: true };
const NOT_SET_UP = "File storage isn't set up on this server yet.";

const upload = z.strictObject({ name: z.string().trim().regex(FILE_NAME_RE), size: z.int().min(1).max(MAX_FILE_BYTES) });
const finish = upload.extend({ id: z.uuid(), kind: z.enum(fileKinds), status: z.enum(["private", "shared", "review"]) });
const command = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("list") }),
  z.strictObject({ op: z.literal("status"), id: z.uuid(), status: z.enum(["private", "shared", "review"]) }),
  z.strictObject({ op: z.literal("remove"), id: z.uuid() }),
  z.strictObject({ op: z.literal("portal"), shared: z.boolean() }),
]);

function message(e: unknown) {
  if (e instanceof ActionAuthError) return "Your session ended. Sign in again.";
  if (e instanceof z.ZodError) return "Check the file name and size (up to 50 MB).";
  if ((e as { code?: unknown })?.code === "42501") return "You don't have access to this.";
  console.error("[project files] failed", (e as { code?: string })?.code ?? (e as Error)?.name);
  return "Couldn't reach file storage. Check your connection and try again.";
}

function refused(e: unknown): { ok: false; message: string; plan?: true } {
  const over = planLimitError(e);
  return over ? { ok: false, message: over.message, plan: true } : { ok: false, message: message(e) };
}

/** Runs app.project_files for the signed-in member. */
async function studio(userId: string, projectId: string, cmd: Record<string, unknown>) {
  const [r] = await asUser(userId, (d) => [d.execute(sql`select app.project_files(${JSON.stringify({ ...cmd, project: projectId })}::jsonb) as v`)]);
  return r.rows[0]?.["v"] as ProjectFilesState & { key?: string; name?: string; mime?: string };
}

/** Deletes from storage whatever this workspace's removed files left behind. */
async function sweep(userId: string) {
  if (!filesConfigured()) return;
  const [r] = await asUser(userId, (d) => [d.execute(sql`select app.take_trash() as keys`)]);
  const keys = (r.rows[0]?.["keys"] as string[] | null) ?? [];
  if (keys.length) await removeObjects(keys);
}

/** The project's files, or a change to them (who sees a file, remove it, show the project in the portal). */
export async function projectFilesAction(projectId: unknown, input: unknown = { op: "list" }): Promise<Result<ProjectFilesState>> {
  if (!dbConfigured) return { ok: false, message: "The database isn't connected yet." };
  try {
    const pid = id.parse(projectId), cmd = command.parse(input);
    const { userId } = await requireDbActor();
    if (cmd.op !== "list" && !hit("files:" + userId, { limit: 60, windowMs: 60_000 }).ok) return { ok: false, message: "Too many changes at once. Try again in a minute." };
    const data = await studio(userId, pid, cmd);
    if (cmd.op === "remove") await sweep(userId).catch(() => null);
    return { ok: true, data };
  } catch (e) {
    return { ok: false, message: message(e) };
  }
}

/** Step 1 of an upload: checks access and returns where the browser sends the file. */
export async function prepareProjectUploadAction(projectId: unknown, input: unknown): Promise<Result<{ id: string; url: string }>> {
  if (!dbConfigured || !filesConfigured()) return { ok: false, message: NOT_SET_UP };
  try {
    const pid = id.parse(projectId), file = upload.parse(input);
    const { userId } = await requireDbActor();
    if (!hit("file-upload:" + userId, { limit: 30, windowMs: 60_000 }).ok) return { ok: false, message: "Too many uploads at once. Try again in a minute." };
    // Both throw: without access to the project, or when the file doesn't fit in the plan's storage.
    await asUser(userId, (d) => [
      d.execute(sql`select app.project_files(${JSON.stringify({ op: "list", project: pid })}::jsonb)`),
      d.execute(sql`select app.storage_check(${file.size}::bigint)`),
    ]);
    const fileId = crypto.randomUUID();
    return { ok: true, data: { id: fileId, url: await uploadUrl(objectKey([userId, pid, fileId, file.name, file.size])) } };
  } catch (e) {
    return refused(e);
  }
}

/** Step 3: the file is in storage; check it is the one announced and save it to the project. */
export async function finishProjectUploadAction(projectId: unknown, input: unknown): Promise<Result<ProjectFilesState>> {
  if (!dbConfigured || !filesConfigured()) return { ok: false, message: NOT_SET_UP };
  try {
    const pid = id.parse(projectId), f = finish.parse(input);
    const { userId } = await requireDbActor();
    const key = objectKey([userId, pid, f.id, f.name, f.size]);
    const info = await objectInfo(key);
    if (!info || info.size !== f.size) {
      if (info) await removeObjects([key]);
      return { ok: false, message: `${f.name} didn't finish uploading. Try again.` };
    }
    const mime = /^[\w.+-]+\/[\w.+-]+$/.test(info.mime) ? info.mime.slice(0, 120) : "";
    try {
      return { ok: true, data: await studio(userId, pid, { op: "add", id: f.id, name: f.name, size: f.size, kind: f.kind, status: f.status, mime, key }) };
    } catch (e) {
      if (planLimit(e)) await removeObjects([key]).catch(() => null); // other uploads filled the plan first
      throw e;
    }
  } catch (e) {
    return refused(e);
  }
}

/** A 5-minute link to download a file (or to show an image inline). */
export async function projectFileLinkAction(projectId: unknown, fileId: unknown, inline = false): Promise<Result<string>> {
  if (!dbConfigured || !filesConfigured()) return { ok: false, message: NOT_SET_UP };
  try {
    const pid = id.parse(projectId), fid = z.uuid().parse(fileId);
    const { userId } = await requireDbActor();
    if (!hit("file-link:" + userId, { limit: 120, windowMs: 60_000 }).ok) return { ok: false, message: "Too many downloads at once. Try again in a minute." };
    const f = await studio(userId, pid, { op: "key", id: fid });
    return { ok: true, data: await downloadUrl(f.key!, f.name!, inline && previewable(f.mime ?? "")) };
  } catch (e) {
    return { ok: false, message: message(e) };
  }
}

/** After a project is deleted: its files went to the trash with it. */
export async function sweepProjectFilesAction() {
  try {
    if (dbConfigured) await sweep((await requireDbActor()).userId);
  } catch { /* nothing to clean up, or no access */ }
}

/* ---------------- the client's side (device link) ---------------- */

async function deviceHash() {
  const key = (await cookies()).get(DEVICE_COOKIE)?.value;
  return key && /^[A-Za-z0-9_-]{43}$/.test(key) ? sha256(key) : null;
}

/** The files the studio shared with this client, or null when they can't be read. */
export async function portalFilesAction(): Promise<PortalFile[] | null> {
  try {
    const hash = await deviceHash();
    if (!dbConfigured || !hash || !hit("portal-files:" + hash, { limit: 40, windowMs: 60_000 }).ok) return null;
    const r = await db().execute(sql`select app.portal_files(${hash}) as v`);
    return (r.rows[0]?.["v"] as PortalFile[] | null) ?? [];
  } catch {
    return null;
  }
}

/** The client approves a file, or asks for changes with a note. Returns their files. */
export async function portalFileAnswerAction(fileId: unknown, op: "approve" | "changes", note = ""): Promise<Result<PortalFile[]>> {
  try {
    const hash = await deviceHash();
    if (!dbConfigured || !hash) return { ok: false, message: "This device isn't signed in to the portal." };
    const fid = z.uuid().parse(fileId), text = z.string().trim().max(3000).parse(note);
    if (op !== "approve" && op !== "changes") throw new z.ZodError([]);
    if (!hit("portal-file-answer:" + hash, { limit: 30, windowMs: 60_000 }).ok) return { ok: false, message: "That's a lot at once. Wait a minute." };
    const r = await db().execute(sql`select app.portal_files(${hash},${op},${fid}::uuid,${text}) as v`);
    return { ok: true, data: (r.rows[0]?.["v"] as PortalFile[] | null) ?? [] };
  } catch (e) {
    if ((e as { code?: unknown })?.code === "42501") return { ok: false, message: "This file isn't waiting for your answer any more." };
    return { ok: false, message: "Couldn't send that. Check your connection and try again." };
  }
}

/** A 5-minute link to a shared file (images can be shown inline). */
export async function portalFileLinkAction(fileId: unknown, inline = false): Promise<Result<string>> {
  try {
    const hash = await deviceHash();
    if (!dbConfigured || !hash) return { ok: false, message: "This device isn't signed in to the portal." };
    if (!filesConfigured()) return { ok: false, message: "Files can't be opened right now. Ask your studio." };
    const fid = z.uuid().parse(fileId);
    if (!hit("portal-file-link:" + hash, { limit: 120, windowMs: 60_000 }).ok) return { ok: false, message: "Too many downloads at once. Wait a minute." };
    const r = await db().execute(sql`select app.portal_files(${hash},'key',${fid}::uuid) as v`);
    const f = r.rows[0]?.["v"] as { key: string; name: string; mime: string };
    return { ok: true, data: await downloadUrl(f.key, f.name, inline && previewable(f.mime)) };
  } catch {
    return { ok: false, message: "This file isn't shared with you any more." };
  }
}

/** What only the server can count for the plan's meters: bytes stored (project files and chat attachments) and Lee's answers this month. */
export async function planUsageAction(): Promise<{ plan: string; storage: number; lee: number } | null> {
  try {
    if (!dbConfigured) return null;
    const { userId } = await requireDbActor();
    const [r] = await asUser(userId, (d) => [d.execute(sql`select app.plan_usage() as v`)]);
    return (r.rows[0]?.["v"] as { plan: string; storage: number; lee: number } | null) ?? null;
  } catch {
    return null;
  }
}
