import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";

const url = process.env["NEXT_PUBLIC_SUPABASE_URL"];
const publishableKey = process.env["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"];

/**
 * Two sign-ins live side by side in one browser: the workspace (Supabase's default cookie) and the
 * founder console (/admin). Each has its own cookie, so signing in or out of one leaves the other alone.
 */
export type AuthArea = "workspace" | "admin";
const ADMIN_COOKIE = "ql-admin-auth";

/** Is this one of the area's session cookies? Long sessions are split into name.0, name.1, … */
export const isSessionCookie = (area: AuthArea, name: string) =>
  (area === "admin" ? /^ql-admin-auth(\.\d+)?$/ : /^sb-.+-auth-token(\.\d+)?$/).test(name);

export function authClient(cookies: CookieMethodsServer, area: AuthArea = "workspace") {
  if (!url || !publishableKey) return null;
  return createServerClient(
    url,
    publishableKey,
    {
      cookies,
      cookieOptions: {
        ...(area === "admin" ? { name: ADMIN_COOKIE } : {}),
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      },
    },
  );
}
