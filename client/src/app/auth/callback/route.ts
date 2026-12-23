import { NextResponse, type NextRequest } from "next/server";
import { endSession, serverAuth } from "@/lib/auth-server";
import { adminDestination, afterLogin, googleWorkspaceSetupPath, isJoinPath, needsGoogleWorkspaceSetup, sessionFromUser } from "@/lib/identity";
import { isFounder } from "@/server/founder";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const flow = params.get("flow");
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  // Where to go next: set by Google sign-in, or by a teammate signing up from an invite.
  const saved = request.cookies.get("quicklee-auth-next")?.value ?? "";
  // Only the admin sign-in saves an /admin destination.
  const admin = flow === "oauth" && adminDestination(saved) === saved;
  const auth = await serverAuth(true, admin ? "admin" : "workspace");
  let destination = admin ? "/admin?notice=failed" : flow === "recovery" ? "/login?reset=1&notice=reset-link" : "/login?notice=invalid-link";
  // A reset link carries its session after the #, which never reaches the server. The browser keeps
  // that part through the redirect, and the page there reads it.
  if (flow === "recovery" && !code && !tokenHash && !params.has("error")) destination = "/reset-password/link";

  if (auth && (flow === "confirm" || flow === "recovery" || flow === "oauth")) {
    const result = tokenHash && flow !== "oauth"
      ? await auth.auth.verifyOtp({ token_hash: tokenHash, type: flow === "recovery" ? "recovery" : "email" })
      : code ? await auth.auth.exchangeCodeForSession(code) : null;

    if (result && !result.error && result.data.user) {
      const kind = sessionFromUser(result.data.user).kind;
      const next = flow === "recovery" ? "" : saved;
      if (admin) {
        if (await isFounder(result.data.user.id)) destination = saved;
        else {
          await endSession("admin");
          destination = "/admin?notice=no-access";
        }
      } else if (flow === "recovery") destination = "/reset-password";
      else if (flow === "oauth" && needsGoogleWorkspaceSetup(result.data.user) && !isJoinPath(next)) destination = googleWorkspaceSetupPath(next);
      else destination = afterLogin(kind, next);
    }
  }

  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: destination, "Cache-Control": "private, no-store" },
  });
  if (flow === "oauth" || flow === "confirm") response.cookies.set("quicklee-auth-next", "", { path: "/auth/callback", maxAge: 0 });
  return response;
}
