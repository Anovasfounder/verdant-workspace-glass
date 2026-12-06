import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { authClient } from "./supabase";
import { googleWorkspaceSetupPath, needsGoogleWorkspaceSetup, portalDestination, sessionFromUser, type PortalSearch } from "./identity";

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

export async function authCallbackUrl(flow: "confirm" | "recovery" | "oauth") {
  const origin = process.env["QUICKLEE_SITE_URL"] || (await headers()).get("origin");
  if (!origin) return null;
  const url = new URL("/auth/callback", origin);
  url.searchParams.set("flow", flow);
  return url;
}
