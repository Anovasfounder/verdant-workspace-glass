import { NextResponse, type NextRequest } from "next/server";
import { serverAuth } from "@/lib/auth-server";
import { afterLogin, googleWorkspaceSetupPath, needsGoogleWorkspaceSetup, sessionFromUser } from "@/lib/identity";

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
      const next = flow === "oauth" ? request.cookies.get("quicklee-auth-next")?.value ?? "" : "";
      if (flow === "recovery") destination = "/reset-password";
      else if (flow === "oauth" && needsGoogleWorkspaceSetup(result.data.user)) destination = googleWorkspaceSetupPath(next);
      else destination = afterLogin(kind, next);
    }
  }

  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: destination, "Cache-Control": "private, no-store" },
  });
  if (flow === "oauth") response.cookies.set("quicklee-auth-next", "", { path: "/auth/callback", maxAge: 0 });
  return response;
}
