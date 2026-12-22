import { cookies } from "next/headers";
import { dbConfigured } from "@/db/client";
import { verifiedUser } from "@/lib/auth-server";
import { limitAll } from "@/server/rate-limit-shared";
import { clientIp, fromOwnSite } from "@/server/request-guard";
import { DEVICE_COOKIE, deviceState } from "@/server/client-access";
import { planEnded } from "@/server/plan-access";
import { askLee, isQuotaError, leeConfigured, leeRequest } from "@/server/lee";

// POST /api/lee: one question to Lee. Only for a signed-in person or an approved client device,
// so strangers (and /demo) can't spend the shared DeepSeek balance; they get 401 and the panel
// falls back to its built-in answers. Limits are per caller plus one daily cap for the server.

const MIN = 60_000,
  DAY = 24 * 60 * 60 * 1000;
const dailyCap = () => Number(process.env["LEE_DAILY_CAP"]) || 400;

/** Who is asking: a Supabase account, or a client browser the studio allowed. */
async function caller(): Promise<string | null> {
  const user = await verifiedUser().catch(() => null);
  if (user) return `user:${user.id}`;
  const secret = (await cookies()).get(DEVICE_COOKIE)?.value;
  if (secret && /^[A-Za-z0-9_-]{43}$/.test(secret) && dbConfigured) {
    const s = await deviceState(secret).catch(() => null);
    if (s?.status === "approved") return `device:${secret.slice(0, 12)}`;
  }
  return null;
}

const json = (status: number, body: object) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (!(await fromOwnSite())) return json(403, { error: "forbidden" });
  if (!leeConfigured()) return json(503, { error: "not_configured" });
  const who = await caller();
  if (!who) return json(401, { error: "unauthorized" });
  if (who.startsWith("user:") && (await planEnded(who.slice(5)))) return json(403, { error: "plan_ended" });

  const parsed = leeRequest.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json(400, { error: "bad_request" });

  const ip = await clientIp();
  const ok = await limitAll([
    { key: `lee:${who}:min`, rule: { limit: 10, windowMs: MIN } },
    { key: `lee:${who}:day`, rule: { limit: 150, windowMs: DAY } },
    { key: `lee:ip:${ip}`, rule: { limit: 30, windowMs: MIN } },
    { key: "lee:all:day", rule: { limit: dailyCap(), windowMs: DAY } },
  ]);
  if (!ok.ok)
    return json(429, { error: "tired", retryAfterMs: ok.retryAfterMs });

  try {
    return json(200, { reply: await askLee(parsed.data) });
  } catch (e) {
    if (isQuotaError(e)) return json(429, { error: "tired" });
    console.error(
      "[lee] failed",
      (e as Error)?.name,
      (e as Error)?.message?.slice(0, 200),
    );
    return json(502, { error: "failed" });
  }
}
