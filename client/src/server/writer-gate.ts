import "server-only";
import type { z } from "zod";
import { verifiedUser } from "@/lib/auth-server";
import { limitAll } from "@/server/rate-limit-shared";
import { clientIp, fromOwnSite } from "@/server/request-guard";
import { planEnded, returnLee, takeLee } from "@/server/plan-access";
import { limitMessage } from "@/data/billing";
import { leeConfigured } from "@/server/lee";

// Who may use Lee's writing routes (/api/tools/write, /api/tools/rephrase): signed-in studio
// people only (not client devices, not /demo), on a plan that hasn't ended. They share Lee's
// per-person, per-IP and daily limits (counted in Neon, so every server instance shares them).
// Order matters: the cheap checks (own site, signed in) run before the body is even read, and a
// request that doesn't parse is refused before it counts against the limits.
// Each one uses one of the workspace's Lee answers this month; `giveBack` returns it when the AI fails.
// Returns a ready error response, or the parsed body to go ahead.

const MIN = 60_000,
  DAY = 24 * 60 * 60 * 1000;
const dailyCap = () => Number(process.env["LEE_DAILY_CAP"]) || 400;

export const writerJson = (status: number, body: object) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function writerGate<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<{ stop: Response } | { stop?: undefined; data: z.infer<S>; giveBack: () => Promise<void> }> {
  const stop = (status: number, error: string, extra: object = {}) => ({ stop: writerJson(status, { error, ...extra }) });
  if (!(await fromOwnSite())) return stop(403, "forbidden");
  if (!leeConfigured()) return stop(503, "not_configured");
  const user = await verifiedUser().catch(() => null);
  if (!user) return stop(401, "unauthorized");
  if (await planEnded(user.id)) return stop(403, "plan_ended");
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return stop(400, "bad_request");
  const ip = await clientIp();
  const ok = await limitAll([
    { key: `lee:user:${user.id}:min`, rule: { limit: 10, windowMs: MIN } },
    { key: `lee:user:${user.id}:day`, rule: { limit: 150, windowMs: DAY } },
    { key: `lee:ip:${ip}`, rule: { limit: 30, windowMs: MIN } },
    { key: "lee:all:day", rule: { limit: dailyCap(), windowMs: DAY } },
  ]);
  if (!ok.ok) return stop(429, "tired", { retryAfterMs: ok.retryAfterMs });
  const who = { user: user.id };
  const taken = await takeLee(who);
  if (taken && !taken.ok) return stop(402, "plan_limit", { message: limitMessage("lee", taken.plan) });
  return { data: parsed.data, giveBack: async () => { if (taken) await returnLee(who); } };
}
