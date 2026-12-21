import "server-only";
import { verifiedUser } from "@/lib/auth-server";
import { limitAll } from "@/server/rate-limit-shared";
import { clientIp, fromOwnSite } from "@/server/request-guard";
import { planEnded } from "@/server/plan-access";
import { leeConfigured } from "@/server/lee";

// Who may use Lee's writing routes (/api/tools/write, /api/tools/rephrase): signed-in studio
// people only (not client devices, not /demo), on a plan that hasn't ended. They share Lee's
// per-person, per-IP and daily limits. Returns a ready error response, or null to go ahead.
// `valid`: whether the request parsed; a bad one is refused before it counts against the limits.

const MIN = 60_000,
  DAY = 24 * 60 * 60 * 1000;
const dailyCap = () => Number(process.env["LEE_DAILY_CAP"]) || 400;

export const writerJson = (status: number, body: object) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function writerGate(valid: boolean): Promise<Response | null> {
  if (!(await fromOwnSite())) return writerJson(403, { error: "forbidden" });
  if (!leeConfigured()) return writerJson(503, { error: "not_configured" });
  const user = await verifiedUser().catch(() => null);
  if (!user) return writerJson(401, { error: "unauthorized" });
  if (await planEnded(user.id)) return writerJson(403, { error: "plan_ended" });
  if (!valid) return writerJson(400, { error: "bad_request" });
  const ip = await clientIp();
  const ok = await limitAll([
    { key: `lee:user:${user.id}:min`, rule: { limit: 10, windowMs: MIN } },
    { key: `lee:user:${user.id}:day`, rule: { limit: 150, windowMs: DAY } },
    { key: `lee:ip:${ip}`, rule: { limit: 30, windowMs: MIN } },
    { key: "lee:all:day", rule: { limit: dailyCap(), windowMs: DAY } },
  ]);
  return ok.ok ? null : writerJson(429, { error: "tired", retryAfterMs: ok.retryAfterMs });
}
