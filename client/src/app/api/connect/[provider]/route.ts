import { NextResponse, type NextRequest } from "next/server";
import { requireDbActor } from "@/server/auth";
import { authorizeUrl, challenge, configured, isProvider, randomToken, siteOrigin } from "@/server/oauth";

/**
 * Settings → Connections → Connect (Google or Zoom): sends the signed-in user to the
 * provider's own sign-in page. State and the PKCE verifier ride in a short-lived httpOnly
 * cookie scoped to the callback, so a callback can't be replayed or forged from elsewhere.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const origin = siteOrigin(request.nextUrl.origin);
  const back = (result: string) => NextResponse.redirect(`${origin}/?sheet=settings&connect=${provider}&result=${result}`, 303);
  if (!isProvider(provider)) return back("unknown");
  try { await requireDbActor(); } catch { return NextResponse.redirect(`${origin}/login?next=${encodeURIComponent("/?sheet=settings")}`, 303); }
  if (!configured()[provider]) return back("not_configured");

  const state = randomToken();
  const verifier = randomToken(48);
  const res = NextResponse.redirect(authorizeUrl(provider, origin, state, await challenge(verifier)), 303);
  res.cookies.set(`ql_oauth_${provider}`, `${state}.${verifier}`, {
    httpOnly: true, secure: origin.startsWith("https://"), sameSite: "lax", maxAge: 600, path: `/api/connect/${provider}`,
  });
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
