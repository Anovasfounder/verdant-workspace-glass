import "server-only";
import { sql } from "drizzle-orm";
import { db, dbConfigured } from "@/db/client";
import { hitAll, type Rule, type Verdict } from "@/lib/rate-limit";

// Limits counted in Neon (app.rate_hit, drizzle/0025_rate_limits.sql), so every Vercel instance
// shares one count. Without a database, or if the call fails, it falls back to the in-memory
// limiter (per instance) rather than letting requests through unlimited.

export async function limitAll(checks: { key: string; rule: Rule }[]): Promise<Verdict> {
  if (dbConfigured) {
    try {
      const body = JSON.stringify(checks.map((c) => ({ k: c.key, l: c.rule.limit, w: c.rule.windowMs })));
      const res = await db().execute<{ wait: string | number }>(sql`select app.rate_hit(${body}::jsonb) as wait`);
      const wait = Number(res.rows[0]?.wait ?? 0);
      return wait > 0 ? { ok: false, retryAfterMs: wait } : { ok: true };
    } catch (e) {
      console.error("[rate-limit] shared store failed, using memory", (e as Error)?.message?.slice(0, 200));
    }
  }
  return hitAll(checks);
}
