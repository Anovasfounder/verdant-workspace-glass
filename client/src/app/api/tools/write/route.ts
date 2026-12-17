import { headers } from "next/headers";
import { writeRequest } from "@/data/doc-writer";
import { verifiedUser } from "@/lib/auth-server";
import { hitAll } from "@/lib/rate-limit";
import { planEnded } from "@/server/plan-access";
import { writeDocument } from "@/server/doc-writer";
import { isQuotaError, leeConfigured } from "@/server/lee";

// POST /api/tools/write: Lee writes or revises a document's words. Signed-in studio people only
// (not client devices, not /demo). Shares Lee's per-person and daily limits.

export const maxDuration = 60;

const MIN = 60_000,
  DAY = 24 * 60 * 60 * 1000;
const dailyCap = () => Number(process.env["LEE_DAILY_CAP"]) || 400;
const json = (status: number, body: object) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (!leeConfigured()) return json(503, { error: "not_configured" });
  const user = await verifiedUser().catch(() => null);
  if (!user) return json(401, { error: "unauthorized" });
  if (await planEnded(user.id)) return json(403, { error: "plan_ended" });

  const parsed = writeRequest.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json(400, { error: "bad_request" });

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const ok = hitAll([
    { key: `lee:user:${user.id}:min`, rule: { limit: 10, windowMs: MIN } },
    { key: `lee:user:${user.id}:day`, rule: { limit: 150, windowMs: DAY } },
    { key: `lee:ip:${ip}`, rule: { limit: 30, windowMs: MIN } },
    { key: "lee:all:day", rule: { limit: dailyCap(), windowMs: DAY } },
  ]);
  if (!ok.ok) return json(429, { error: "tired", retryAfterMs: ok.retryAfterMs });

  try {
    return json(200, { written: await writeDocument(parsed.data) });
  } catch (e) {
    if (isQuotaError(e)) return json(429, { error: "tired" });
    console.error("[doc-writer] failed", (e as Error)?.name, (e as Error)?.message?.slice(0, 200));
    return json(502, { error: "failed" });
  }
}
