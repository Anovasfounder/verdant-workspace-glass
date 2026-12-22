// Trusted Types (DOM XSS barrier). Once enforcement is on (require-trusted-types-for 'script',
// switched on by the inline boot script, see trusted-types-boot.ts), the browser refuses plain
// strings at the dangerous DOM sinks: innerHTML, outerHTML, insertAdjacentHTML, script text,
// script.src, new Worker(url), eval.
//
// The "default" policy below is what the browser calls when code (ours or a library's) hands a
// plain string to one of those sinks:
// - HTML goes through DOMPurify, so <script>, on*= handlers and javascript: URLs are stripped.
// - Script text is refused, except a JSON blob (React re-rendering a <script type="application/ld+json">).
// - Script URLs (script.src, workers) only from this site and Razorpay (checkout.js + its API).
//
// The policy itself is normally created earlier, by the inline TRUSTED_TYPES_BOOT script in the
// root layout's <head> (src/lib/trusted-types-boot.ts), which then switches enforcement on. This
// module (imported by TrustedTypesBoot) hands that policy the DOMPurify sanitizer, and creates the
// policy and enforcement itself only if the inline script didn't run.

import DOMPurify from "dompurify";
import { config as zodConfig } from "zod";
import { ENFORCE_TRUSTED_TYPES, REACT_SCRIPT_SHELL, SANITIZER_HOOK, SCRIPT_ORIGINS } from "./trusted-types-boot";

export { SCRIPT_ORIGINS };

// Zod probes eval with `new Function("")` to speed up object parsing. The CSP refuses eval, so the
// probe only fills the console with violations; jitless skips it (same results, no eval).
zodConfig({ jitless: true });

type Policy = {
  createHTML?: (input: string, ...args: unknown[]) => string;
  createScript?: (input: string, ...args: unknown[]) => string | null;
  createScriptURL?: (input: string, ...args: unknown[]) => string | null;
};
type Factory = { createPolicy: (name: string, rules: Policy) => unknown; defaultPolicy?: unknown };

export function sanitizeHtml(input: string): string {
  if (input === REACT_SCRIPT_SHELL) return input;
  // FORCE_BODY keeps a leading <style> (Razorpay's checkout injects one); without it the parser
  // hoists it out of the fragment and it is lost. Scripts and handlers are still removed.
  return DOMPurify.sanitize(input, { RETURN_TRUSTED_TYPE: false, FORCE_BODY: true }) as string;
}

/** A script URL the app may load: this site (incl. blob: made here) or an allowed origin. */
export function allowedScriptUrl(input: string, here: string): string | null {
  try {
    const url = new URL(input, here);
    const origin = new URL(here).origin;
    if (url.origin === origin || SCRIPT_ORIGINS.includes(url.origin)) return input;
  } catch {
    /* not a URL */
  }
  return null;
}

/** Script text is only accepted when it is plain JSON data (structured data blocks). */
export function allowedScript(input: string): string | null {
  try {
    JSON.parse(input);
    return input;
  } catch {
    return null;
  }
}

let installed = false;

export function installTrustedTypes(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  // The inline boot policy sends HTML here. Not writable, so later script can't swap the sanitizer.
  Object.defineProperty(window, SANITIZER_HOOK, { value: sanitizeHtml, writable: false, configurable: false });
  const tt = (window as unknown as { trustedTypes?: Factory }).trustedTypes;
  if (!tt || tt.defaultPolicy) return;
  try {
    tt.createPolicy("default", {
      createHTML: (input) => sanitizeHtml(input),
      createScript: (input) => {
        const ok = allowedScript(input);
        if (ok === null) console.warn("[trusted-types] blocked inline script text");
        return ok;
      },
      createScriptURL: (input) => {
        const ok = allowedScriptUrl(input, location.href);
        if (ok === null) console.warn("[trusted-types] blocked script URL", input.slice(0, 120));
        return ok;
      },
    });
  } catch (e) {
    console.warn("[trusted-types] default policy not installed", e);
    return;
  }
  // Enforcement only once the policy exists (see trusted-types-boot.ts).
  const meta = document.createElement("meta");
  meta.httpEquiv = "Content-Security-Policy";
  meta.content = ENFORCE_TRUSTED_TYPES;
  document.head.appendChild(meta);
}

installTrustedTypes();
