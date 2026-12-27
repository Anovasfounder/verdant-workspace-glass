"use server";

// The client's side of a shared portal link. No Supabase account: the browser asks for
// access, the freelancer allows it, and from then on an httpOnly cookie holds the device's
// secret (the database keeps only its hash). Everything here goes through the app.*
// functions, which check the device on every call.
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { dbConfigured } from "@/db/client";
import { deviceLabel, placeFrom } from "@/lib/device-label";
import { limit } from "@/server/rate-limit-shared";
import { DEVICE_COOKIE, deviceMeetings, deviceState, requestDevice, TOKEN_RE, type DeviceStatus } from "@/server/client-access";
import { MAX_MESSAGE, type Message } from "@/lib/messages";
import { deviceMarkRead, deviceMessages, deviceSend } from "@/server/messages";

const SECRET_RE = /^[A-Za-z0-9_-]{43}$/;
const NINETY_DAYS = 90 * 24 * 60 * 60;

async function deviceSecret() {
  const v = (await cookies()).get(DEVICE_COOKIE)?.value;
  return v && SECRET_RE.test(v) ? v : null;
}

/** Asks the studio to let this browser in. Returns the code to show while waiting. */
export async function requestAccessAction(token: unknown): Promise<{ ok: true; code: string } | { ok: false; message: string }> {
  if (!dbConfigured || typeof token !== "string" || !TOKEN_RE.test(token)) return { ok: false, message: "This link isn't valid." };
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  if (!(await limit(`device-request:${ip}`, { limit: 10, windowMs: 60 * 60 * 1000 })).ok) return { ok: false, message: "Too many requests from this network. Try again in an hour." };
  try {
    const { secret, code } = await requestDevice(token, deviceLabel(h.get("user-agent") ?? ""), placeFrom(h.get("x-vercel-ip-city"), h.get("x-vercel-ip-country")));
    (await cookies()).set(DEVICE_COOKIE, secret, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: NINETY_DAYS });
    return { ok: true, code };
  } catch (e) {
    const msg = (e as Error)?.message ?? "";
    if (msg.includes("too_many_requests")) return { ok: false, message: "This link has had a lot of requests. Ask the studio for a new one." };
    if (msg.includes("link_inactive")) return { ok: false, message: "This link isn't active any more. Ask the studio for a new one." };
    console.error("[device] request failed", (e as { code?: string })?.code ?? (e as Error)?.name);
    return { ok: false, message: "Couldn't send the request. Check your connection and try again." };
  }
}

/** Where this browser's request stands. Polled by the waiting screen. */
export async function deviceStatusAction(): Promise<{ status: DeviceStatus; code: string | null }> {
  const secret = await deviceSecret();
  if (!secret || !dbConfigured) return { status: "unknown", code: null };
  try {
    const s = await deviceState(secret);
    return { status: s.status, code: s.code };
  } catch {
    return { status: "pending", code: null }; // a network blip: keep waiting
  }
}

/** Signs this browser out of the client portal. */
export async function leavePortalAction() {
  (await cookies()).delete(DEVICE_COOKIE);
  redirect("/portal");
}

/* ---------------- messages (the client's side) ---------------- */

type PortalResult<T> = { ok: true; data: T } | { ok: false; message: string; ended?: boolean };

/** Runs a messages call for this browser. The database checks the device and its permissions. */
async function portal<T>(work: (secret: string) => Promise<T>): Promise<PortalResult<T>> {
  const secret = await deviceSecret();
  if (!secret || !dbConfigured) return { ok: false, message: "This device isn't signed in to the portal.", ended: true };
  try {
    return { ok: true, data: await work(secret) };
  } catch (e) {
    const msg = (e as Error)?.message ?? "";
    if (msg.includes("not_allowed")) return { ok: false, message: "Messages aren't turned on for your portal. Ask your studio.", ended: true };
    if (msg.includes("too_many_messages")) return { ok: false, message: "You've sent a lot of messages just now. Wait a few minutes." };
    if (msg.includes("invalid_message")) return { ok: false, message: "That message couldn't be sent. Check it and try again." };
    console.error("[portal messages] failed", (e as { code?: string })?.code ?? (e as Error)?.name);
    return { ok: false, message: "Couldn't reach your studio. Check your connection and try again." };
  }
}

export async function portalMessagesAction(): Promise<PortalResult<Message[]>> {
  return portal((s) => deviceMessages(s));
}

/** Check for a studio delivery without opening the thread or marking it read. */
export async function portalDeliveryAction() {
  return portal(async (secret) => {
    const last = (await deviceMessages(secret)).reverse().find((m) => m.sender === "studio");
    return last ? { id: last.id, at: last.createdAt } : null;
  });
}

export async function portalSendAction(input: unknown): Promise<PortalResult<Message>> {
  const m = input as { id?: unknown; kind?: unknown; body?: unknown } | null;
  const body = typeof m?.body === "string" ? m.body.trim() : "";
  if (typeof m?.id !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(m.id) || (m.kind !== "text" && m.kind !== "revision") || !body || body.length > MAX_MESSAGE) {
    return { ok: false, message: "That message couldn't be sent. Check it and try again." };
  }
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  if (!(await limit(`portal-message:${ip}`, { limit: 60, windowMs: 10 * 60 * 1000 })).ok) return { ok: false, message: "You've sent a lot of messages just now. Wait a few minutes." };
  const kind = m.kind, id = m.id;
  return portal((s) => deviceSend(s, { id, kind, body }));
}

export async function portalReadAction(): Promise<PortalResult<null>> {
  return portal((s) => deviceMarkRead(s));
}

/* ---------------- meetings (the client's side) ---------------- */

/** The meetings the studio booked with this client, as they are now. Null when it can't be read. */
export async function portalMeetingsAction(): Promise<import("@/data/meetings").ClientMeeting[] | null> {
  const secret = await deviceSecret();
  if (!secret || !dbConfigured) return null;
  try {
    return await deviceMeetings(secret);
  } catch {
    return null;
  }
}
