// Sliding-window rate limiter kept in process memory.
// Each server instance counts on its own, so behind several instances the
// effective limit is multiplied; move the store to Redis/Upstash for that.

export type Rule = { limit: number; windowMs: number };
export type Verdict = { ok: true } | { ok: false; retryAfterMs: number };

type Store = Map<string, number[]>;
const MAX_KEYS = 50_000;

const globalStore = globalThis as typeof globalThis & { __quickleeRateLimit?: Store };
const store: Store = (globalStore.__quickleeRateLimit ??= new Map());

function prune(now: number, maxWindowMs: number) {
  for (const [key, hits] of store) {
    if (!hits.length || now - hits[hits.length - 1]! >= maxWindowMs) store.delete(key);
  }
}

/** Records one attempt for `key` and says whether it is within `rule`. Rejected attempts are not recorded. */
export function hit(key: string, rule: Rule, now = Date.now()): Verdict {
  const recent = (store.get(key) ?? []).filter((t) => now - t < rule.windowMs);
  if (recent.length >= rule.limit) {
    store.set(key, recent);
    return { ok: false, retryAfterMs: recent[0]! + rule.windowMs - now };
  }
  recent.push(now);
  store.set(key, recent);
  if (store.size > MAX_KEYS) prune(now, 24 * 60 * 60 * 1000);
  return { ok: true };
}

/** Checks every rule without recording, then records all of them only when every rule passes. */
export function hitAll(checks: { key: string; rule: Rule }[], now = Date.now()): Verdict {
  let wait = 0;
  for (const { key, rule } of checks) {
    const recent = (store.get(key) ?? []).filter((t) => now - t < rule.windowMs);
    if (recent.length >= rule.limit) wait = Math.max(wait, recent[0]! + rule.windowMs - now);
  }
  if (wait > 0) return { ok: false, retryAfterMs: wait };
  for (const check of checks) hit(check.key, check.rule, now);
  return { ok: true };
}

/** Forgets the attempts for `key`, e.g. after a successful sign-in. */
export function clear(key: string) {
  store.delete(key);
}

export function resetRateLimits() {
  store.clear();
}

export function retryMessage(ms: number) {
  const seconds = Math.ceil(ms / 1000);
  if (seconds < 60) return `Too many attempts. Try again in ${seconds} second${seconds === 1 ? "" : "s"}.`;
  const minutes = Math.ceil(seconds / 60);
  return `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}

const minute = 60_000;
const hour = 60 * minute;

export const authLimits = {
  signInPerAccount: { limit: 8, windowMs: 15 * minute },
  signInPerEmail: { limit: 20, windowMs: 15 * minute },
  signInPerIp: { limit: 30, windowMs: 15 * minute },
  signUpPerEmail: { limit: 3, windowMs: hour },
  signUpPerIp: { limit: 6, windowMs: hour },
  verifyPerEmail: { limit: 5, windowMs: 15 * minute },
  verifyPerIp: { limit: 20, windowMs: 15 * minute },
  resendCooldown: { limit: 1, windowMs: minute },
  resendPerEmail: { limit: 5, windowMs: hour },
  resendPerIp: { limit: 15, windowMs: hour },
  resetPerEmail: { limit: 3, windowMs: hour },
  resetPerIp: { limit: 10, windowMs: hour },
  googlePerIp: { limit: 20, windowMs: 15 * minute },
} satisfies Record<string, Rule>;
