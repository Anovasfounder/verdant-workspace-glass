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
  await auth?.auth.getClaims();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/", "/client", "/reset-password", "/signup/workspace", "/portal", "/c/:path*", "/join/:path*"],
};
