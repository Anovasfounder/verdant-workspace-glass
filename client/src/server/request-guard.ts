import "server-only";
import { headers } from "next/headers";

// Cookie-authenticated JSON routes (/api/lee, /api/tools/*) only answer the site's own pages.
// Session cookies are SameSite=Lax already; this also refuses a cross-site POST that carries an
// Origin from elsewhere, or a body that isn't sent as JSON (a plain HTML form can't send that).
export async function fromOwnSite(): Promise<boolean> {
  const h = await headers();
  if (!(h.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return false;
  const origin = h.get("origin");
  if (!origin) return h.get("sec-fetch-site") !== "cross-site";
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
