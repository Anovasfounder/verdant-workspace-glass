import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";

const url = process.env["NEXT_PUBLIC_SUPABASE_URL"];
const publishableKey = process.env["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"];

export function authClient(cookies: CookieMethodsServer) {
  if (!url || !publishableKey) return null;
  return createServerClient(
    url,
    publishableKey,
    {
      cookies,
      cookieOptions: {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      },
    },
  );
}
