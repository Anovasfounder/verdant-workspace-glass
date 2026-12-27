import "server-only";
import { sql } from "drizzle-orm";
import { asUser, dbConfigured } from "@/db/client";
import { signedIn } from "@/lib/auth-server";
import type {
  Billing,
  Overview,
  Service,
  SystemDb,
  SystemInfo,
  Ticket,
} from "@/data/admin";
import { autopayOn, razorpay } from "./razorpay";
import { modelsFor } from "./lee";

/**
 * Founder access is decided by the database (app.founders, drizzle/0022_founder.sql), and every
 * founder function checks it again. False when signed out, not listed, or on any error.
 */
export async function isFounder(userId: string): Promise<boolean> {
  if (!dbConfigured) return false;
  try {
    const [r] = await asUser(userId, (d) => [
      d.execute(sql`select app.is_founder() as ok`),
    ]);
    return r.rows[0]?.["ok"] === true;
  } catch {
    return false;
  }
}

export async function founderData(
  userId: string,
): Promise<{ overview: Overview; tickets: Ticket[] }> {
  const [o, t] = await asUser(userId, (d) => [
    d.execute(sql`select app.founder_overview() as data`),
    d.execute(sql`select app.founder_tickets() as data`),
  ]);
  return {
    overview: o.rows[0]!["data"] as Overview,
    tickets: t.rows[0]!["data"] as Ticket[],
  };
}

const env = (k: string) => process.env[k]?.trim() || "";

/** Quicklee's plan purchases and payments for the keys in use (test keys → test rows). Null if 0026 isn't applied yet. */
export async function founderBilling(userId: string): Promise<Billing | null> {
  const keys = razorpay();
  const test = keys?.test ?? false;
  try {
    const [r] = await asUser(userId, (d) => [
      d.execute(sql`select app.founder_billing(${test}) as data`),
    ]);
    const data = r.rows[0]!["data"] as Pick<Billing, "purchases" | "payments">;
    return { ...data, test, configured: !!keys };
  } catch (e) {
    console.error("[founder] billing", (e as Error)?.message?.slice(0, 200));
    return null;
  }
}

/** Which outside services this server has keys for: names and yes/no only, never the values. */
function services(): Service[] {
  const keys = razorpay();
  const has = (...k: string[]) => k.every((x) => !!env(x));
  return [
    {
      id: "neon",
      label: "Database (Neon)",
      ok: has("DATABASE_URL"),
      note: has("DATABASE_URL")
        ? "Connected as app_user"
        : "DATABASE_URL is missing: data stays in the browser",
    },
    {
      id: "supabase",
      label: "Sign-in (Supabase)",
      ok: has(
        "NEXT_PUBLIC_SUPABASE_URL",
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      ),
      note: "Accounts and email codes",
    },
    {
      id: "storage",
      label: "File storage",
      ok: has("SUPABASE_SECRET_KEY") || has("SUPABASE_SERVICE_ROLE_KEY"),
      note: "Project files and chat attachments",
    },
    {
      id: "razorpay",
      label: "Razorpay",
      ok: !!keys,
      note: !keys
        ? "No keys: plans can't be bought"
        : keys.test
          ? `Test keys${env("RAZORPAY_TEST_OPEN") === "1" ? ", open to every account" : ", founders only"}`
          : `Live keys${autopayOn() ? ", autopay on" : ""}`,
    },
    {
      id: "webhook",
      label: "Razorpay webhook",
      ok: has("RAZORPAY_WEBHOOK_SECRET"),
      note: has("RAZORPAY_WEBHOOK_SECRET")
        ? "Payments sync even if the tab closes"
        : "No secret: only checkout syncs payments",
    },
    {
      id: "gemini",
      label: "Lee (free tiers first, DeepSeek last)",
      ok: ["GOOGLE_GENERATIVE_AI_API_KEY", "GROQ_API_KEY", "CEREBRAS_API_KEY", "AGENTROUTER_API_KEY", "DEEPSEEK_API_KEY"].some((k) => has(k)),
      note: (() => {
        const on = [
          has("GOOGLE_GENERATIVE_AI_API_KEY") && "Gemini (free)",
          has("GROQ_API_KEY") && "Groq (free)",
          has("CEREBRAS_API_KEY") && "Cerebras (free)",
          has("AGENTROUTER_API_KEY") && "AgentRouter (credits)",
          has("DEEPSEEK_API_KEY") && "DeepSeek (paid)",
        ].filter(Boolean);
        return on.length ? on.join(" → ") : "No key: Lee uses built-in answers";
      })(),
    },
    {
      id: "google",
      label: "Google Calendar & Meet",
      ok: has(
        "GOOGLE_OAUTH_CLIENT_ID",
        "GOOGLE_OAUTH_CLIENT_SECRET",
        "QUICKLEE_TOKEN_KEY",
      ),
      note: "Connect in Settings → Connections",
    },
    {
      id: "zoom",
      label: "Zoom",
      ok: has("ZOOM_CLIENT_ID", "ZOOM_CLIENT_SECRET", "QUICKLEE_TOKEN_KEY"),
      note: "Connect in Settings → Connections",
    },
  ];
}

export async function founderSystem(userId: string): Promise<SystemInfo> {
  let db: SystemDb | null = null,
    latency: number | null = null;
  try {
    const t = performance.now();
    const [r] = await asUser(userId, (d) => [
      d.execute(sql`select app.founder_system() as data`),
    ]);
    latency = Math.round(performance.now() - t);
    db = r.rows[0]!["data"] as SystemDb;
  } catch (e) {
    console.error("[founder] system", (e as Error)?.message?.slice(0, 200));
  }
  const sha = env("VERCEL_GIT_COMMIT_SHA");
  return {
    db,
    latency,
    services: services(),
    leeCap: Number(env("LEE_DAILY_CAP")) || 400,
    leeModels: modelsFor("quick"),
    deploy: {
      env: env("VERCEL_ENV") || "local",
      commit: sha ? sha.slice(0, 7) : null,
      message:
        env("VERCEL_GIT_COMMIT_MESSAGE").split("\n")[0]?.slice(0, 120) || null,
      branch: env("VERCEL_GIT_COMMIT_REF") || null,
      region: env("VERCEL_REGION") || null,
    },
  };
}

/** The user signed in to /admin (its own session, apart from the workspace's), checked with Supabase (not just the cookie). */
/** The /admin account and what it still needs: founders must sign in with 2FA (`required`). */
export const founderUser = () => signedIn("admin", true);
