import "server-only";
import { sql } from "drizzle-orm";
import { asUser, db } from "@/db/client";
import { newSecret, sha256 } from "./client-access";

// Marketing outside the dashboard (drizzle/0018_marketing_page.sql): the public studio page,
// its enquiry form, and review links. Visitors only call SECURITY DEFINER functions.

export interface PublicReview { name: string; company: string; rating: number; quote: string }
export interface PublicPageView {
  studio: string; logo: string | null; tagline: string; city: string; services: string[];
  available: boolean; referral: number | null; reviews: PublicReview[];
}
export interface PageStats { slug: string | null; views: number[] }
export interface ReviewAskInfo { studio: string; logo: string | null; name: string; company: string; rating: number | null; quote: string | null }

const first = <T>(rows: unknown[]) => (rows[0] as Record<string, T> | undefined);

/* ---------- studio (signed in) ---------- */

export async function claimPage(userId: string, slug: string) {
  const [r] = await asUser(userId, (d) => [d.execute(sql`select app.claim_page(${slug}) as ok`)] as const);
  return first<boolean>(r.rows)?.["ok"] === true;
}

export async function pageStats(userId: string): Promise<PageStats> {
  const [r] = await asUser(userId, (d) => [d.execute(sql`select app.page_stats() as s`)] as const);
  const s = first<PageStats | null>(r.rows)?.["s"];
  return { slug: s?.slug ?? null, views: s?.views ?? [0, 0, 0, 0, 0, 0, 0] };
}

/** A fresh review link for one client; returns the token (only its hash is stored). */
export async function createReviewAsk(userId: string, clientId: string) {
  const token = newSecret();
  const hash = await sha256(token);
  await asUser(userId, (d) => [d.execute(sql`select app.create_review_ask(${hash}, ${clientId})`)] as const);
  return token;
}

/* ---------- visitors ---------- */

export async function publicPage(slug: string, count: boolean): Promise<PublicPageView | null> {
  const r = await db().execute(sql`select app.public_page(${slug}, ${count}) as p`);
  return first<PublicPageView | null>(r.rows)?.["p"] ?? null;
}

export async function pageEnquiry(e: { slug: string; name: string; company: string; contact: string; need: string; budget: number; referredBy: string | null }) {
  await db().execute(sql`select app.page_enquiry(${e.slug}, ${e.name}, ${e.company}, ${e.contact}, ${e.need}, ${e.budget}, ${e.referredBy})`);
}

export async function reviewAskInfo(token: string): Promise<ReviewAskInfo | null> {
  const r = await db().execute(sql`select app.review_ask_info(${await sha256(token)}) as i`);
  return first<ReviewAskInfo | null>(r.rows)?.["i"] ?? null;
}

export async function submitReview(token: string, rating: number, quote: string) {
  await db().execute(sql`select app.submit_review(${await sha256(token)}, ${rating}, ${quote})`);
}
