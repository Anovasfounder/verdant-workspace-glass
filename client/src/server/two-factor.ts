import "server-only";
import { TWO_FACTOR_FLAG } from "@/lib/two-factor";

/**
 * The parts of 2FA that need the Supabase secret key (src/lib/two-factor.ts explains the flag).
 * Never called with anything from the browser but the founder's own reset, which looks the
 * account up by its exact email.
 */
const base = () => process.env["NEXT_PUBLIC_SUPABASE_URL"];
const secret = () => process.env["SUPABASE_SECRET_KEY"] || process.env["SUPABASE_SERVICE_ROLE_KEY"] || "";

async function admin(path: string, init: RequestInit = {}): Promise<Response | null> {
  const url = base(), key = secret();
  if (!url || !key) return null;
  try {
    return await fetch(new URL(`/auth/v1/admin/${path}`, url), {
      ...init,
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
  } catch (e) {
    console.warn("[2fa] admin api", (e as Error)?.message?.slice(0, 120));
    return null;
  }
}

/** Marks the account as having 2FA on (or off). Supabase merges app_metadata keys; null removes one. */
export async function markTwoFactor(userId: string, on: boolean): Promise<boolean> {
  const r = await admin(`users/${encodeURIComponent(userId)}`, {
    method: "PUT",
    body: JSON.stringify({ app_metadata: { [TWO_FACTOR_FLAG]: on ? true : null } }),
  });
  if (!r?.ok) console.warn("[2fa] flag not saved", r?.status ?? "no secret key");
  return !!r?.ok;
}

/**
 * Founder console: turns 2FA off for the account with this email (lost phone). Removes every
 * authenticator and the flag. "none" when there's no such account.
 */
export async function resetTwoFactor(email: string): Promise<"ok" | "none" | "failed"> {
  const wanted = email.trim().toLowerCase();
  const list = await admin(`users?filter=${encodeURIComponent(wanted)}&per_page=100`);
  if (!list?.ok) return "failed";
  const { users } = (await list.json()) as { users?: { id: string; email?: string; factors?: { id: string }[] }[] };
  const user = users?.find((u) => u.email?.toLowerCase() === wanted);
  if (!user) return "none";
  for (const f of user.factors ?? []) {
    const r = await admin(`users/${user.id}/factors/${f.id}`, { method: "DELETE" });
    if (!r?.ok && r?.status !== 404) return "failed";
  }
  return (await markTwoFactor(user.id, false)) ? "ok" : "failed";
}
