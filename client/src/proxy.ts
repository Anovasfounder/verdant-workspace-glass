import { NextResponse, type NextRequest } from "next/server";
import { authClient } from "@/lib/supabase";
import { contentSecurityPolicy, newNonce } from "@/lib/csp";

// Runs on every page (not API routes or static files). Two jobs:
// 1. Security: a new script nonce and the Content-Security-Policy for this response (src/lib/csp.ts).
//    Next.js reads the nonce from the request's CSP header and puts it on its own scripts;
//    layout.tsx reads `x-nonce` for the theme boot script.
//    Cross-origin isolation (Spectre): COOP same-origin + COEP require-corp on every page except
//    the signed-in workspace (PAYMENT_PAGES), where Plan & billing opens Razorpay. Razorpay serves
//    checkout.js and its payment iframe without CORP/CORS/COEP headers, so under COEP the browser
//    refuses both, and its UPI / netbanking windows need their opener (same-origin-allow-popups).
// 2. Auth (only on AUTH_PATHS and /admin): refresh the Supabase session cookie, and show signed-out visitors
//    the landing page at `/`.

const PAYMENT_PAGES = /^\/(client|admin)?$/;
// The founder console has its own session (src/lib/supabase.ts), refreshed the same way.
const ADMIN_PATH = /^\/admin$/;
const AUTH_PATHS = /^\/(client|reset-password|signup\/workspace|portal|c(\/.*)?|join(\/.*)?|gift(\/.*)?)?$/;

export async function proxy(request: NextRequest) {
  const nonce = newNonce();
  const csp = contentSecurityPolicy(nonce);
  const forward = () => {
    const headers = new Headers(request.headers);
    headers.set("x-nonce", nonce);
    headers.set("Content-Security-Policy", csp);
    return { headers };
  };

  let response = NextResponse.next({ request: forward() });
  let landing = false;
  const { pathname, searchParams } = request.nextUrl;

  const admin = ADMIN_PATH.test(pathname);
  if (admin || AUTH_PATHS.test(pathname)) {
    const auth = authClient({
      getAll: () => request.cookies.getAll(),
      setAll: (updates, headers) => {
        for (const { name, value } of updates) request.cookies.set(name, value);
        const previous = response;
        response = NextResponse.next({ request: forward() });
        for (const cookie of previous.cookies.getAll()) response.cookies.set(cookie);
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
        for (const { name, value, options } of updates) response.cookies.set(name, value, options);
      },
    }, admin ? "admin" : "workspace");
    const claims = (await auth?.auth.getClaims())?.data?.claims;
    // Signed-out visitors get the landing page at `/`. Links into the workspace (/?sheet=…) still go to sign-in.
    const reading = request.method === "GET" || request.method === "HEAD";
    if (pathname === "/" && reading && !searchParams.has("sheet") && (!claims || claims.is_anonymous)) {
      const url = request.nextUrl.clone();
      url.pathname = "/home";
      const rewrite = NextResponse.rewrite(url, { request: forward() });
      for (const cookie of response.cookies.getAll()) rewrite.cookies.set(cookie);
      response = rewrite;
      landing = true;
    }
  }

  response.headers.set("Content-Security-Policy", csp);
  if (PAYMENT_PAGES.test(pathname) && !landing) {
    response.headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  } else {
    response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
    response.headers.set("Cross-Origin-Embedder-Policy", "require-corp");
  }
  // Each page carries its own nonce, so no shared cache may keep and replay it.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    // Every page: not API routes, Next's build files, or files in public/ (anything with a dot).
    "/((?!api/|_next/static|_next/image|_vercel|.*\\.[a-zA-Z0-9]+$).*)",
  ],
};
