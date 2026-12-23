import { cookies } from "next/headers";
import { dbConfigured } from "@/db/client";
import { verifiedUser } from "@/lib/auth-server";
import { limitAll } from "@/server/rate-limit-shared";
import { clientIp, fromOwnSite } from "@/server/request-guard";
import { DEVICE_COOKIE, deviceState, sha256 } from "@/server/client-access";
import { planEnded, returnLee, takeLee } from "@/server/plan-access";
import { limitMessage } from "@/data/billing";
import { askLee, isQuotaError, leeConfigured, leeRequest } from "@/server/lee";

// POST /api/lee: one question to Lee. Only for a signed-in person or an approved client device,
// so strangers (and /demo) can't spend the shared AI quota; they get 401 and the panel
// falls back to its built-in answers. Limits are per caller, per workspace and month by plan, and one
// daily cap for the server.

const MIN = 60_000,
  DAY = 24 * 60 * 60 * 1000;
const dailyCap = () => Number(process.env["LEE_DAILY_CAP"]) || 400;

/** Who is asking: a Supabase account, or a client browser the studio allowed. */
async function caller(): Promise<{ key: string; who: { user: string } | { device: string } } | null> {
  const user = await verifiedUser().catch(() => null);
  if (user) return { key: `user:${user.id}`, who: { user: user.id } };
  const secret = (await cookies()).get(DEVICE_COOKIE)?.value;
  if (secret && /^[A-Za-z0-9_-]{43}$/.test(secret) && dbConfigured) {
    const s = await deviceState(secret).catch(() => null);
    if (s?.status === "approved") return { key: `device:${secret.slice(0, 12)}`, who: { device: await sha256(secret) } };
  }
  return null;
}

const json = (status: number, body: object) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (!(await fromOwnSite())) return json(403, { error: "forbidden" });
  if (!leeConfigured()) return json(503, { error: "not_configured" });
  const from = await caller();
  if (!from) return json(401, { error: "unauthorized" });
  const { key, who } = from;
  if ("user" in who && (await planEnded(who.user))) return json(403, { error: "plan_ended" });

  const parsed = leeRequest.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json(400, { error: "bad_request" });

  const ip = await clientIp();
  const ok = await limitAll([
    { key: `lee:${key}:min`, rule: { limit: 10, windowMs: MIN } },
    // A client's questions come out of the studio's month, so one client can't use it all up in a day.
    { key: `lee:${key}:day`, rule: { limit: "user" in who ? 150 : 20, windowMs: DAY } },
    { key: `lee:ip:${ip}`, rule: { limit: 30, windowMs: MIN } },
    { key: "lee:all:day", rule: { limit: dailyCap(), windowMs: DAY } },
  ]);
  if (!ok.ok)
    return json(429, { error: "tired", retryAfterMs: ok.retryAfterMs });

  // One of the workspace's answers this month. Only the studio hears about its plan.
  const taken = await takeLee(who);
  if (taken && !taken.ok) return json(402, { error: "plan_limit", ...("user" in who ? { message: limitMessage("lee", taken.plan) } : {}) });

  try {
    // Which model answered goes back with the reply, so 👍/👎 can say which one it was.
    let model = "";
    const reply = await askLee(parsed.data, (id) => (model = id));
    return json(200, { reply, model, mode: parsed.data.model });
  } catch (e) {
    if (taken) await returnLee(who);
    if (isQuotaError(e)) return json(429, { error: "tired" });
    console.error(
      "[lee] failed",
      (e as Error)?.name,
      (e as Error)?.message?.slice(0, 200),
    );
    return json(502, { error: "failed" });
  }
}
