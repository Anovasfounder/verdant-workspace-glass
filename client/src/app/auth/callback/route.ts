import { NextResponse, type NextRequest } from "next/server";
import { serverAuth } from "@/lib/auth-server";
import { afterLogin, googleWorkspaceSetupPath, isJoinPath, needsGoogleWorkspaceSetup, sessionFromUser } from "@/lib/identity";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const flow = params.get("flow");
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const auth = await serverAuth(true);
  let destination = "/login?notice=invalid-link";

  if (auth && (flow === "confirm" || flow === "recovery" || flow === "oauth")) {
    const result = tokenHash && flow !== "oauth"
      ? await auth.auth.verifyOtp({ token_hash: tokenHash, type: flow === "recovery" ? "recovery" : "email" })
      : code ? await auth.auth.exchangeCodeForSession(code) : null;

    if (result && !result.error && result.data.user) {
      const kind = sessionFromUser(result.data.user).kind;
      // Where to go next: set by Google sign-in, or by a teammate signing up from an invite.
      const next = flow === "recovery" ? "" : request.cookies.get("quicklee-auth-next")?.value ?? "";
      if (flow === "recovery") destination = "/reset-password";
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
