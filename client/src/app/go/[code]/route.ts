import { NextResponse, type NextRequest } from "next/server";
import { REF_COOKIE, REF_DAYS, REF_RE } from "@/data/coupons";
import { dbConfigured } from "@/db/client";
import { limit } from "@/server/rate-limit-shared";
import { countClick } from "@/server/affiliates";

/**
 * An affiliate's referral link, /go/<code>: counts the visit, remembers the code for 30 days
 * (the first link a browser came through wins) and goes on to sign-up. When that person's
 * workspace pays, the affiliate earns their commission (app.purchase_settle).
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toLowerCase();
  const to = new URL("/signup", request.nextUrl.origin);
  const res = NextResponse.redirect(to, 307);
  res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  if (!dbConfigured || !REF_RE.test(code)) return res;
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  try {
    const counted = (await limit(`go:${ip}:${code}`, { limit: 3, windowMs: 60 * 60 * 1000 })).ok;
    // A visit already counted from this network in the last hour isn't counted again.
    const real = counted ? await countClick(code) : REF_RE.test(code);
    if (real && !request.cookies.get(REF_COOKIE)) {
      res.cookies.set(REF_COOKIE, code, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: REF_DAYS * 86_400 });
    }
  } catch (e) {
    console.error("[affiliate] click", (e as Error)?.name);
  }
  return res;
}
