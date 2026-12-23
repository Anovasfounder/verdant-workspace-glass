"use server";

import { sql } from "drizzle-orm";
import { z } from "zod";
import { asUser, dbConfigured } from "@/db/client";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { hit } from "@/lib/rate-limit";
import { requireDbActor } from "@/server/auth";
import { planLimitError } from "@/server/plan-access";
import { cancelMeetingLinks, createMeetingLinks, type MeetingLinks } from "@/server/meeting-links";
import { configured, dropConnection, isProvider, listConnections, OAuthError, type Provider } from "@/server/oauth";

export type ConnectionState = {
  /** Which providers this deployment has keys for. */
  configured: Record<Provider, boolean>;
  connected: Partial<Record<Provider, { account: string; at: string }>>;
};

/** Settings and the scheduler: what can be connected, and what this user has connected. */
export async function connectionStateAction(): Promise<ConnectionState | null> {
  if (!dbConfigured) return null;
  try {
    const { userId } = await requireDbActor();
    return { configured: configured(), connected: await listConnections(userId) };
  } catch {
    return null;
  }
}

export async function disconnectAction(provider: unknown): Promise<ActionResult<null>> {
  if (!isProvider(provider)) return fail("invalid", "Unknown app.");
  try {
    const { userId } = await requireDbActor();
    await dropConnection(userId, provider);
    return ok(null);
  } catch {
    return fail("failed", "Couldn't disconnect. Try again.");
  }
}

const meetingInput = z.strictObject({
  mode: z.enum(["meet", "zoom", "call", "office"]),
  title: z.string().trim().min(1).max(200),
  start: z.iso.datetime({ offset: true }),
  minutes: z.int().min(5).max(600),
  notes: z.string().max(2000),
  client: z.strictObject({ name: z.string().max(200), email: z.email().max(320).nullable() }),
  calendar: z.boolean(),
});

const why: Record<OAuthError["kind"], string> = {
  not_configured: "Video meetings aren't set up on this server yet.",
  not_connected: "Connect the app in Settings → Connections first.",
  expired: "The connection has expired. Reconnect it in Settings → Connections.",
  token_failed: "The app didn't accept the sign-in. Reconnect it in Settings → Connections.",
  api_failed: "The meeting app didn't respond. Try again in a moment.",
};

/** Books the meeting on the studio's connected accounts and returns the join link and ids to save. */
export async function createMeetingAction(input: unknown): Promise<ActionResult<MeetingLinks>> {
  if (!dbConfigured) return fail("offline", "Meetings need the database to be connected.");
  const parsed = meetingInput.safeParse(input);
  if (!parsed.success) return fail("invalid", "Check the meeting details and try again.");
  try {
    const { userId } = await requireDbActor();
    if (!hit(`meeting:${userId}`, { limit: 30, windowMs: 10 * 60_000 }).ok) return fail("failed", "You've booked a lot of meetings just now. Wait a few minutes.");
    const [, r] = await asUser(userId, (d) => [d.execute(sql`select app.plan_check('meetings')`), d.execute(sql`select app.my_brand() as brand`)] as const);
    const studio = ((r.rows[0] as { brand: { studio?: string } | null } | undefined)?.brand?.studio) ?? "";
    return ok(await createMeetingLinks(userId, { ...parsed.data, studio }));
  } catch (e) {
    if (e instanceof OAuthError) return fail("failed", why[e.kind]);
    const over = planLimitError(e);
    if (over) return over;
    console.error("[meetings] create failed", (e as Error)?.name);
    return fail("failed", "Couldn't create the meeting. Try again.");
  }
}

const cancelInput = z.strictObject({ googleEventId: z.string().max(200).optional(), zoomId: z.string().max(40).optional() });

/** Removes the meeting from Google Calendar / Zoom. Returns the apps it couldn't remove it from. */
export async function cancelMeetingAction(input: unknown): Promise<ActionResult<string[]>> {
  const parsed = cancelInput.safeParse(input);
  if (!parsed.success) return fail("invalid", "Invalid meeting.");
  try {
    const { userId } = await requireDbActor();
    return ok(await cancelMeetingLinks(userId, parsed.data));
  } catch {
    return fail("failed", "Couldn't reach the meeting apps.");
  }
}
