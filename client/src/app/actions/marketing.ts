"use server";

// Marketing: the studio's public page link, page views and review links (signed in), and the
// page's enquiry form and review form (public, rate-limited per network and in the database).
import { headers } from "next/headers";
import { after } from "next/server";
import { replyToEnquiry } from "@/server/lee-brain";
import { z } from "zod";
import { dbConfigured } from "@/db/client";
import { fail, ok, type ActionResult } from "@/lib/action-result";
import { limit } from "@/server/rate-limit-shared";
import { ActionAuthError, requireDbActor } from "@/server/auth";
import * as m from "@/server/marketing";
import { TOKEN_RE } from "@/server/client-access";
import { id } from "@/server/schemas";
import { slugRe } from "@/data/marketing";

const reason = (e: unknown) => `${(e as Error)?.message ?? ""}`;

async function run<T>(work: (userId: string) => Promise<T>): Promise<ActionResult<T>> {
  if (!dbConfigured) return fail("offline", "Your public page needs the database to be connected.");
  try {
    const { userId } = await requireDbActor();
    return ok(await work(userId));
  } catch (e) {
    if (e instanceof ActionAuthError) return e.kind === "unauthorized" ? fail("unauthorized", "Your session ended. Sign in again.") : fail("forbidden", "You can't change this.");
    const code = (e as { code?: unknown } | null)?.code;
    if (code === "42501") return fail("forbidden", "You need access to Marketing for this.");
    if (reason(e).includes("bad_slug")) return fail("invalid", "Use 3 to 40 lowercase letters, numbers or dashes.");
    if (reason(e).includes("too_many_requests")) return fail("failed", "That's a lot of links in an hour. Try again a little later.");
    if (reason(e).includes("no_client")) return fail("not_found", "That client isn't in your workspace anymore.");
    console.error("[marketing] failed", typeof code === "string" ? code : (e as Error)?.name);
    return fail("failed", "Couldn't save. Check your connection and try again.");
  }
}

export async function claimPageAction(slug: unknown) {
  if (typeof slug !== "string" || !slugRe.test(slug)) return fail("invalid", "Use 3 to 40 lowercase letters, numbers or dashes.");
  const r = await run((u) => m.claimPage(u, slug));
  if (r.ok && !r.data) return fail("conflict", "Another studio already uses that link. Try a different one.");
  return r;
}
export async function pageStatsAction() {
  return run((u) => m.pageStats(u));
}
export async function createReviewAskAction(clientId: unknown) {
  if (!id.safeParse(clientId).success) return fail("invalid", "Some details aren't valid.");
  return run((u) => m.createReviewAsk(u, clientId as string));
}

/* ---------- public ---------- */

async function network() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}
type Sent = { ok: true } | { ok: false; message: string };
const busy = "Too many tries from this network. Try again in an hour.";

const Enquiry = z.object({
  slug: z.string().regex(slugRe),
  name: z.string().trim().min(2).max(120),
  company: z.string().trim().max(120),
  contact: z.string().trim().min(5).max(200),
  need: z.string().trim().max(1000),
  budget: z.number().int().min(0).max(100_000_000),
  referredBy: z.string().trim().max(120).nullable(),
  /** Honeypot: hidden from people, bots fill it. */
  website: z.string().max(0).optional(),
});

export async function sendEnquiryAction(input: unknown): Promise<Sent> {
  const p = Enquiry.safeParse(input);
  if (!p.success) return { ok: false, message: "Add your name and an email or phone number so they can reply." };
  if (!(await limit(`enquiry:${await network()}`, { limit: 6, windowMs: 60 * 60 * 1000 })).ok) return { ok: false, message: busy };
  if (!dbConfigured) return { ok: false, message: "This page isn't taking enquiries right now." };
  try {
    await m.pageEnquiry(p.data);
    after(() => replyToEnquiry(p.data.slug)); // Lee's instant reply, when the studio has it on
    return { ok: true };
  } catch (e) {
    if (reason(e).includes("too_many_requests")) return { ok: false, message: "This page has had a lot of enquiries just now. Try again in an hour." };
    if (reason(e).includes("no_page")) return { ok: false, message: "This page isn't taking enquiries right now." };
    console.error("[marketing] enquiry failed", (e as { code?: string })?.code ?? (e as Error)?.name);
    return { ok: false, message: "Couldn't send. Check your connection and try again." };
  }
}

const Review = z.object({ token: z.string().regex(TOKEN_RE), rating: z.number().int().min(1).max(5), quote: z.string().trim().min(5).max(600) });

export async function submitReviewAction(input: unknown): Promise<Sent> {
  const p = Review.safeParse(input);
  if (!p.success) return { ok: false, message: "Pick a rating and write a sentence or two." };
  if (!(await limit(`review:${await network()}`, { limit: 10, windowMs: 60 * 60 * 1000 })).ok) return { ok: false, message: busy };
  if (!dbConfigured) return { ok: false, message: "Reviews aren't open right now." };
  try {
    await m.submitReview(p.data.token, p.data.rating, p.data.quote);
    return { ok: true };
  } catch (e) {
    if (reason(e).includes("link_inactive")) return { ok: false, message: "This review link has expired. Ask the studio for a new one." };
    console.error("[marketing] review failed", (e as { code?: string })?.code ?? (e as Error)?.name);
    return { ok: false, message: "Couldn't send. Check your connection and try again." };
  }
}
