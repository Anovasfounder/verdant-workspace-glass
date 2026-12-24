"use server";

// The freelancer's side of client access: the client's portal link and the devices that
// asked to use it. Same pattern as ./data.ts: session check → input check → one
// transaction under RLS (owners, admins, managers and sales only) → safe result.
import { dbConfigured } from "@/db/client";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { ActionAuthError, requireDbActor } from "@/server/auth";
import * as access from "@/server/client-access";
import { Forbidden } from "@/server/data";
import { planLimitError } from "@/server/plan-access";
import { id } from "@/server/schemas";

async function run<T>(work: (userId: string) => Promise<T>): Promise<ActionResult<T>> {
  if (!dbConfigured) return fail("offline", "Client links need the database to be connected.");
  try {
    const { userId } = await requireDbActor();
    return ok(await work(userId));
  } catch (e) {
    if (e instanceof ActionAuthError) return e.kind === "unauthorized" ? fail("unauthorized", "Your session ended. Sign in again.") : fail("forbidden", "You can't change this.");
    if (e instanceof Forbidden) return fail("forbidden", "That request was already answered or has timed out.");
    const over = planLimitError(e);
    if (over) return over;
    const code = (e as { code?: unknown } | null)?.code;
    if (code === "42501") return fail("forbidden", "You don't have permission to manage client access.");
    console.error("[client access] failed", typeof code === "string" ? code : (e as Error)?.name);
    return fail("failed", "Couldn't save. Check your connection and try again.");
  }
}
const bad = fail("invalid", "Some details aren't valid.");
const valid = (v: unknown): v is string => id.safeParse(v).success;

export async function getClientAccessAction(clientId: unknown) {
  if (!valid(clientId)) return bad;
  return run((u) => access.getClientAccess(u, clientId));
}
export async function createClientLinkAction(clientId: unknown) {
  if (!valid(clientId)) return bad;
  return run((u) => access.createClientLink(u, clientId));
}
export async function revokeClientLinkAction(clientId: unknown) {
  if (!valid(clientId)) return bad;
  return run((u) => access.revokeClientLink(u, clientId));
}
export async function decideDeviceAction(deviceId: unknown, allow: unknown) {
  if (!valid(deviceId) || typeof allow !== "boolean") return bad;
  return run((u) => access.decideDevice(u, deviceId, allow));
}
export async function revokeDeviceAction(deviceId: unknown) {
  if (!valid(deviceId)) return bad;
  return run((u) => access.revokeDevice(u, deviceId));
}
export async function pendingRequestsAction() {
  return run((u) => access.pendingRequests(u));
}

export async function documentLinkAction(docId: unknown, clientId: unknown) {
  if (!valid(docId) || !valid(clientId)) return bad;
  return run((u) => access.documentLink(u, docId, clientId));
}
