"use server";

// The client's side of a shared portal link. No Supabase account: the browser asks for
// access, the freelancer allows it, and from then on an httpOnly cookie holds the device's
// secret (the database keeps only its hash). Everything here goes through the app.*
// functions, which check the device on every call.
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { dbConfigured } from "@/db/client";
import { deviceLabel, placeFrom } from "@/lib/device-label";
import { hit } from "@/lib/rate-limit";
import { DEVICE_COOKIE, deviceState, requestDevice, TOKEN_RE, type DeviceStatus } from "@/server/client-access";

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
  if (!hit(`device-request:${ip}`, { limit: 10, windowMs: 60 * 60 * 1000 }).ok) return { ok: false, message: "Too many requests from this network. Try again in an hour." };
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
