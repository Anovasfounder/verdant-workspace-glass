import { NextResponse, type NextRequest } from "next/server";
import { requireDbActor } from "@/server/auth";
import { completeConnection, isProvider, OAuthError, siteOrigin } from "@/server/oauth";

/** Where Google / Zoom send the user back: checks state, stores the tokens, returns to Settings. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const origin = siteOrigin(request.nextUrl.origin);
  const cookieName = `ql_oauth_${provider}`;
  const done = (result: string) => {
    const res = NextResponse.redirect(`${origin}/?sheet=settings&connect=${provider}&result=${result}`, 303);
    res.cookies.set(cookieName, "", { path: `/api/connect/${provider}`, maxAge: 0 });
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  };
  if (!isProvider(provider)) return done("unknown");

  const q = request.nextUrl.searchParams;
  if (q.get("error")) return done("cancelled"); // the user said no on the provider's page
  const [state, verifier] = (request.cookies.get(cookieName)?.value ?? "").split(".");
  const code = q.get("code");
  if (!state || !verifier || !code || q.get("state") !== state) return done("expired");

  let userId: string;
  try { ({ userId } = await requireDbActor()); } catch { return done("signed_out"); }
  try {
    await completeConnection(userId, provider, code, verifier, origin);
    return done("ok");
  } catch (e) {
    console.error("[oauth] connect failed", provider, e instanceof OAuthError ? e.kind : (e as Error)?.name);
    return done(e instanceof OAuthError && e.kind === "not_configured" ? "not_configured" : "failed");
  }
}
