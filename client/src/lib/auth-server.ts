import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { authClient } from "./supabase";
import { googleWorkspaceSetupPath, isFounder, needsGoogleWorkspaceSetup, portalDestination, sessionFromUser, type PortalSearch } from "./identity";

export async function serverAuth(writable = false) {
  const jar = await cookies();
  return authClient({
    getAll: () => jar.getAll(),
    setAll: (updates) => {
      if (writable) {
        for (const { name, value, options } of updates) jar.set(name, value, options);
      }
    },
  });
}

export async function verifiedUser() {
  const auth = await serverAuth();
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

/**
 * The founder console. Signed out → sign in; signed in but not a founder → a plain 404, so the
 * page's existence isn't revealed. In local development any signed-in workspace account may
 * open it unless QUICKLEE_FOUNDER_EMAILS is set.
 */
export async function requireFounderSession(search: PortalSearch) {
  const user = await verifiedUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(portalDestination("/admin", search))}`);
  const allow = process.env["QUICKLEE_FOUNDER_EMAILS"] ?? "";
  const devOpen = process.env.NODE_ENV === "development" && !allow.trim() && !user.app_metadata["quicklee_client_id"];
  if (!devOpen && !isFounder(user, allow)) notFound();
  return sessionFromUser(user);
}

export async function authCallbackUrl(flow: "confirm" | "recovery" | "oauth") {
  const origin = process.env["QUICKLEE_SITE_URL"] || (await headers()).get("origin");
  if (!origin) return null;
  const url = new URL("/auth/callback", origin);
  url.searchParams.set("flow", flow);
  return url;
}
