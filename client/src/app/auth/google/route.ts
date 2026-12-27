import { NextResponse, type NextRequest } from "next/server";
import { endSession, serverAuth } from "@/lib/auth-server";
import { afterLogin, googleWorkspaceSetupPath, isJoinPath, needsGoogleWorkspaceSetup, sessionFromUser } from "@/lib/identity";
import { isFounder } from "@/server/founder";
import { readyFactors } from "@/lib/two-factor";
import { GOOGLE_COOKIE, GOOGLE_PATH, googleIdToken, readTicket, sameState } from "@/server/google-signin";

// Google sends people back here (Quicklee's own Google sign-in, src/server/google-signin.ts). The
// ticket cookie set when they left holds the state, nonce and PKCE verifier; Supabase checks the
// ID token and its nonce, then sets the session cookie for the workspace or the admin sign-in.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const ticket = readTicket(request.cookies.get(GOOGLE_COOKIE)?.value);
  const admin = ticket?.area === "admin";
  let destination = admin ? "/admin?notice=failed" : "/login?notice=invalid-link";

  const code = params.get("code");
  const state = params.get("state");
  if (ticket && code && state && sameState(state, ticket.state)) {
    const back = new URL(GOOGLE_PATH, process.env["QUICKLEE_SITE_URL"] || request.nextUrl.origin).href;
    const idToken = await googleIdToken(code, ticket, back);
    const auth = idToken ? await serverAuth(true, ticket.area) : null;
    if (auth && idToken) {
      const { data, error } = await auth.auth.signInWithIdToken({ provider: "google", token: idToken, nonce: ticket.nonce });
      if (error || !data.user) console.warn("[auth] google id token refused", { code: error?.code, status: error?.status });
      else if (admin) {
        if (await isFounder(data.user.id)) destination = ticket.next;
        else {
          await endSession("admin");
          destination = "/admin?notice=no-access";
        }
      } else if (needsGoogleWorkspaceSetup(data.user) && !isJoinPath(ticket.next)) destination = googleWorkspaceSetupPath(ticket.next);
      else if (readyFactors(data.user.factors).length) destination = `/login?next=${encodeURIComponent(afterLogin(sessionFromUser(data.user).kind, ticket.next))}`; // 2FA code next
      else destination = afterLogin(sessionFromUser(data.user).kind, ticket.next);
    }
  }

  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: destination, "Cache-Control": "private, no-store" },
  });
  response.cookies.set(GOOGLE_COOKIE, "", { path: GOOGLE_PATH, maxAge: 0 });
  return response;
}
