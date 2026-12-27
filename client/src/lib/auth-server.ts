import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { authClient, isSessionCookie, type AuthArea } from "./supabase";
import { readyFactors, secondStep, TWO_FACTOR_FLAG, type SecondStep } from "./two-factor";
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

/**
 * The signed-in account, checked with Supabase, and what it still has to do to finish signing in
 * (src/lib/two-factor.ts): "code" while 2FA is on and this session hasn't given the code.
 * `required` (the founder console) asks accounts without 2FA to set it up.
 */
export async function signedIn(area: AuthArea = "workspace", required = false) {
  const auth = await serverAuth(false, area);
  const { data } = (await auth?.auth.getUser()) ?? { data: null };
  const user = data?.user && !data.user.is_anonymous ? data.user : null;
  if (!auth || !user) return null;
  const claims = (await auth.auth.getClaims())?.data?.claims;
  const step: SecondStep = secondStep({
    aal: claims?.aal,
    flagged: user.app_metadata?.[TWO_FACTOR_FLAG] === true,
    factors: readyFactors(user.factors).length,
    required,
  });
  return { user, step };
}

/** The signed-in account, once it has finished signing in (2FA code given where it's on). */
export async function verifiedUser(area: AuthArea = "workspace") {
  const s = await signedIn(area);
  return s?.step === "done" ? s.user : null;
}

export async function requirePortalSession(path: "/" | "/client", search: PortalSearch) {
  const s = await signedIn();
  const next = portalDestination(path, search);
  if (!s || s.step !== "done") redirect(`/login?next=${encodeURIComponent(next)}`);
  const user = s.user;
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
