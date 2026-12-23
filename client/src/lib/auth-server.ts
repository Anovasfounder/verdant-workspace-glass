import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { authClient, isSessionCookie, type AuthArea } from "./supabase";
import { googleWorkspaceSetupPath, needsGoogleWorkspaceSetup, portalDestination, sessionFromUser, type PortalSearch } from "./identity";

export async function serverAuth(writable = false, area: AuthArea = "workspace") {
  const jar = await cookies();
  return authClient({
    getAll: () => jar.getAll(),
    setAll: (updates) => {
      if (writable) {
        for (const { name, value, options } of updates) jar.set(name, value, options);
      }
    },
  }, area);
}

/**
 * Signs this browser out of one area. Never fails: a session that already ended, or Supabase being
 * unreachable, must not keep someone signed in here, so the cookies go whatever Supabase answers.
 */
export async function endSession(area: AuthArea) {
  try {
    await (await serverAuth(true, area))?.auth.signOut({ scope: "local" });
  } catch (e) {
    console.warn("[auth] sign out", (e as Error)?.message?.slice(0, 200));
  }
  const jar = await cookies();
  for (const { name } of jar.getAll()) if (isSessionCookie(area, name)) jar.delete(name);
}

export async function verifiedUser(area: AuthArea = "workspace") {
  const auth = await serverAuth(false, area);
  const { data } = (await auth?.auth.getUser()) ?? { data: null };
  return data?.user && !data.user.is_anonymous ? data.user : null;
}

export async function requirePortalSession(path: "/" | "/client", search: PortalSearch) {
  const user = await verifiedUser();
  const next = portalDestination(path, search);
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (needsGoogleWorkspaceSetup(user)) redirect(googleWorkspaceSetupPath(next));
  const session = sessionFromUser(user);
  if (path === "/" && session.kind === "client") redirect("/client");
  return session;
}

/** Where Google sends people back to in Quicklee's own Google sign-in (src/server/google-signin.ts). */
export async function googleReturnUrl() {
  const origin = process.env["QUICKLEE_SITE_URL"] || (await headers()).get("origin");
  return origin ? new URL("/auth/google", origin).href : null;
}

export async function authCallbackUrl(flow: "confirm" | "recovery" | "oauth") {
  const origin = process.env["QUICKLEE_SITE_URL"] || (await headers()).get("origin");
  if (!origin) return null;
  const url = new URL("/auth/callback", origin);
  url.searchParams.set("flow", flow);
  return url;
}
