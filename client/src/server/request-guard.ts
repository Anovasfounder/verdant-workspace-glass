import "server-only";
import { headers } from "next/headers";
import { API_MAX_BYTES, REQUESTED_BY_HEADER, REQUESTED_BY_VALUE } from "@/lib/api-request";

// Cookie-authenticated JSON routes (/api/lee, /api/tools/*) only answer the site's own pages.
// Session cookies are SameSite=Lax already. On top of that a request must:
// - carry X-Quicklee-Requested-By: web (src/lib/api-request.ts), which no other site can add
//   without a CORS preflight we never grant;
// - be sent as JSON (a plain HTML form can't send that);
// - come from this origin when the browser says where it came from (Origin / Sec-Fetch-Site);
// - declare a body no larger than API_MAX_BYTES.
export async function fromOwnSite(): Promise<boolean> {
  const h = await headers();
  if (h.get(REQUESTED_BY_HEADER) !== REQUESTED_BY_VALUE) return false;
  if (!(h.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return false;
  const length = Number(h.get("content-length") ?? 0);
  if (!Number.isFinite(length) || length > API_MAX_BYTES) return false;
  if (h.get("sec-fetch-site") === "cross-site") return false;
  const origin = h.get("origin");
  if (!origin) return true;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  try {
    return !!host && new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** The caller's IP as Vercel reports it. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
