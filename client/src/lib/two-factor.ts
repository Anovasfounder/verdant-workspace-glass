/**
 * Two-step sign-in (2FA with an authenticator app, Supabase MFA TOTP). Rules only, no I/O, so
 * the server checks and the screens agree (tested in src/test/two-factor.test.ts).
 *
 * A password (or Google) alone gives a session at level aal1; the 6-digit code lifts it to aal2.
 * Supabase hands out aal1 sessions even to accounts with 2FA on, so Quicklee itself refuses them:
 * - pages and routes that check the account with Supabase (getUser) see its factors;
 * - server actions that only verify the token locally (getClaims) read `quicklee_2fa` in the
 *   token's app_metadata, which only the server can write (with the Supabase secret key).
 * The founder console (/admin) always needs aal2: a founder without 2FA is asked to set it up.
 */

/** Set in app_metadata while the account has 2FA on. */
export const TWO_FACTOR_FLAG = "quicklee_2fa";

/** The most authenticator apps one account may add (Supabase allows 10 factors). */
export const MAX_AUTHENTICATORS = 5;

type Claims = { aal?: unknown; app_metadata?: Record<string, unknown> | null } | null | undefined;
type Factor = { status?: string; factor_type?: string };

export const isAal2 = (aal: unknown) => aal === "aal2";

/** From the token alone: has 2FA on, but this session hasn't given the code yet. */
export function waitingForCode(claims: Claims): boolean {
  return !!claims && claims.app_metadata?.[TWO_FACTOR_FLAG] === true && !isAal2(claims.aal);
}

/** Authenticator apps that finished setting up (an abandoned setup stays "unverified"). */
export const readyFactors = <F extends Factor>(factors: readonly F[] | null | undefined): F[] =>
  (factors ?? []).filter((f) => f.status === "verified" && f.factor_type === "totp");

export type SecondStep = "done" | "code" | "setup";

/**
 * What a signed-in session still needs: nothing, the code, or (for /admin, `required`) setting
 * 2FA up first. The flag counts as 2FA being on even when no factor shows, so a stale flag never
 * opens anything; a founder clears it with Turn off 2FA.
 */
export function secondStep(s: { aal: unknown; flagged: boolean; factors: number; required?: boolean }): SecondStep {
  if (isAal2(s.aal)) return "done";
  if (s.factors > 0 || s.flagged) return "code";
  return s.required ? "setup" : "done";
}

/** A 6-digit code, spaces and dashes ignored. */
export function cleanCode(code: unknown): string | null {
  if (typeof code !== "string") return null;
  const digits = code.replace(/[\s-]/g, "");
  return /^\d{6}$/.test(digits) ? digits : null;
}

/** Each authenticator gets a unique name (Supabase refuses two with the same one). */
export function authenticatorName(now: Date, taken: readonly string[]): string {
  const base = `Authenticator added ${now.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}`;
  if (!taken.includes(base)) return base;
  for (let n = 2; ; n++) if (!taken.includes(`${base} (${n})`)) return `${base} (${n})`;
}

/** The setup key in groups of four, easier to type into an app by hand. */
export const groupedSecret = (secret: string) => secret.replace(/\s/g, "").replace(/(.{4})/g, "$1 ").trim();
