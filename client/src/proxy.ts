import { NextResponse, type NextRequest } from "next/server";
import { authClient } from "@/lib/supabase";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const auth = authClient({
    getAll: () => request.cookies.getAll(),
    setAll: (updates, headers) => {
      for (const { name, value } of updates) request.cookies.set(name, value);
      const previous = response;
      response = NextResponse.next({ request });
      for (const cookie of previous.cookies.getAll()) response.cookies.set(cookie);
      for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      for (const { name, value, options } of updates) response.cookies.set(name, value, options);
    },
  });
  const claims = (await auth?.auth.getClaims())?.data?.claims;
  // Signed-out visitors get the landing page at `/`. Links into the workspace (/?sheet=…) still go to sign-in.
  const { pathname, searchParams } = request.nextUrl;
  const reading = request.method === "GET" || request.method === "HEAD";
  if (pathname === "/" && reading && !searchParams.has("sheet") && (!claims || claims.is_anonymous)) {
    const url = request.nextUrl.clone();
    url.pathname = "/home";
    const landing = NextResponse.rewrite(url, { request });
    for (const cookie of response.cookies.getAll()) landing.cookies.set(cookie);
    response = landing;
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/", "/client", "/reset-password", "/signup/workspace", "/portal", "/c/:path*", "/join/:path*"],
};
