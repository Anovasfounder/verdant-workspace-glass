// The Content Security Policy for every page, built per request by src/proxy.ts.
//
// Scripts: a fresh nonce per request plus 'strict-dynamic'. Only scripts carrying the nonce run
// (Next.js adds it to its own scripts and chunks; the theme boot script in layout.tsx gets it by
// hand), and whatever those load is trusted in turn (Razorpay's checkout.js, lazy chunks, workers).
// No host allowlist: an injected <script> or onclick= is refused (the 'unsafe-inline' fallback
// below is switched off by the nonce in every current browser).
// 'wasm-unsafe-eval' is for WebAssembly only (Lee's Rive face, the voice model), not for eval().
//
// DOM sinks (Trusted Types): require-trusted-types-for 'script' makes innerHTML, script.src, eval
// and friends refuse plain strings. It is NOT in this header on purpose: the inline boot script
// (src/lib/trusted-types-boot.ts) creates the default policy first and then switches enforcement on
// with a <meta> CSP, so a Next.js file that runs earlier, or a browser extension that took the
// default policy first, can't leave the page blank. The header keeps the allowed policy names.
//
// Styles stay 'unsafe-inline': React writes style="" attributes and a style nonce would switch that
// off. Styles can't run code, so this doesn't weaken the script rules above.

/** Trusted Types policy names the app and its libraries may create (anything else is refused). */
export const TRUSTED_TYPE_POLICIES = ["default", "dompurify", "nextjs", "nextjs#bundler"];

/** This project's Supabase host for connect-src (https + wss), not every *.supabase.co project. */
export function supabaseSources(url = process.env["NEXT_PUBLIC_SUPABASE_URL"]): string[] {
  try {
    const { protocol, host } = new URL(url ?? "");
    if (protocol !== "https:" && protocol !== "http:") return [];
    return [`https://${host}`, `wss://${host}`];
  } catch {
    return [];
  }
}

export function newNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...bytes));
}

export function contentSecurityPolicy(nonce: string, dev = process.env.NODE_ENV === "development"): string {
  return [
    "default-src 'self'",
    // 'self', https: and 'unsafe-inline' are ignored by every browser that understands nonces and
    // 'strict-dynamic' (all current ones); they only keep very old browsers working. This is the
    // shape Google's strict CSP guide and Lighthouse recommend.
    `script-src 'nonce-${nonce}' 'strict-dynamic' 'self' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""} https: 'unsafe-inline'`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' data: blob:",
    // Only the hosts the page itself talks to: this project's Supabase (auth, realtime, signed file
    // links) and Razorpay. Lee's voice downloads its model from Hugging Face inside its own worker,
    // which is a separate file with its own (empty) policy, so the page needs no Hugging Face entry.
    ["connect-src 'self'", ...supabaseSources(), "https://api.razorpay.com https://lumberjack.razorpay.com", ...(dev ? ["ws:"] : [])].join(" "),
    "frame-src https://api.razorpay.com https://checkout.razorpay.com",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    // No form-action: Razorpay posts forms to its API, which redirects to banks (UPI, netbanking,
    // 3-D Secure); a list of every bank would be needed. The app's own forms are server actions.
    "frame-ancestors 'none'",
    `trusted-types ${TRUSTED_TYPE_POLICIES.join(" ")}`,
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}
