import { describe, expect, test } from "bun:test";
import { contentSecurityPolicy, newNonce, supabaseSources } from "@/lib/csp";
import { allowedScript, allowedScriptUrl, sanitizeHtml } from "@/lib/trusted-types";
import { SANITIZER_HOOK, TRUSTED_TYPES_BOOT } from "@/lib/trusted-types-boot";
import nextConfig from "../../next.config.mjs";

const directive = (csp: string, name: string) =>
  csp.split("; ").find((d) => d.startsWith(name + " "));

describe("content security policy", () => {
  test("nonces are random and long enough", () => {
    const a = newNonce(), b = newNonce();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(24);
  });

  test("scripts run only by nonce + strict-dynamic, never inline or eval in production", () => {
    const csp = contentSecurityPolicy("abc123", false);
    const scripts = directive(csp, "script-src")!;
    expect(scripts).toContain("'nonce-abc123'");
    expect(scripts).toContain("'strict-dynamic'");
    // 'unsafe-inline' is only the old-browser fallback: a nonce in the same directive switches it off.
    expect(scripts.indexOf("'nonce-")).toBeLessThan(scripts.indexOf("'unsafe-inline'"));
    expect(scripts).not.toContain("'unsafe-eval'");
  });

  test("locks plugins, base, framing and DOM sinks", () => {
    const csp = contentSecurityPolicy("n", false);
    expect(directive(csp, "object-src")).toBe("object-src 'none'");
    expect(directive(csp, "base-uri")).toBe("base-uri 'none'");
    expect(directive(csp, "frame-ancestors")).toBe("frame-ancestors 'none'");
    // Trusted Types: the header only names the allowed policies; the inline boot script turns
    // enforcement on after creating the default policy (see the boot tests below).
    expect(csp).not.toContain("require-trusted-types-for");
    expect(directive(csp, "trusted-types")).toContain("default");
    expect(directive(csp, "default-src")).toBe("default-src 'self'");
  });

  test("development adds eval for React's debugging only", () => {
    expect(directive(contentSecurityPolicy("n", true), "script-src")).toContain("'unsafe-eval'");
  });
});

describe("trusted types rules", () => {
  test("HTML is sanitized", () => {
    expect(sanitizeHtml('<img src=x onerror="alert(1)"><b>hi</b>')).toBe('<img src="x"><b>hi</b>');
    expect(sanitizeHtml("<script>alert(1)</script>ok")).toBe("ok");
    expect(sanitizeHtml('<a href="javascript:alert(1)">x</a>')).toBe("<a>x</a>");
  });

  test("React's empty script shell passes untouched", () => {
    expect(sanitizeHtml("<script></script>")).toBe("<script></script>");
  });

  test("script text: JSON data only", () => {
    expect(allowedScript('{"@type":"FAQPage"}')).toBe('{"@type":"FAQPage"}');
    expect(allowedScript("alert(1)")).toBeNull();
  });

  test("script URLs: this site and Razorpay checkout only", () => {
    const here = "https://www.quicklee.pro/?sheet=settings";
    expect(allowedScriptUrl("/_next/static/chunks/a.js", here)).toBe("/_next/static/chunks/a.js");
    expect(allowedScriptUrl("https://checkout.razorpay.com/v1/checkout.js", here)).not.toBeNull();
    expect(allowedScriptUrl("blob:https://www.quicklee.pro/0d7c", here)).not.toBeNull();
    expect(allowedScriptUrl("https://evil.example/x.js", here)).toBeNull();
    expect(allowedScriptUrl("data:text/javascript,alert(1)", here)).toBeNull();
    expect(allowedScriptUrl("javascript:alert(1)", here)).toBeNull();
  });
});

describe("response headers (next.config.mjs)", () => {
  test("HSTS, nosniff, Permissions-Policy and CORP on every response", async () => {
    const rules = (await nextConfig.headers()) as { source: string; headers: { key: string; value: string }[] }[];
    const all = rules.find((r) => r.source === "/:path*")!.headers;
    const get = (k: string) => all.find((h) => h.key === k)?.value;
    const hsts = get("Strict-Transport-Security")!;
    expect(Number(/max-age=(\d+)/.exec(hsts)![1])).toBeGreaterThanOrEqual(31536000);
    expect(hsts).toContain("includeSubDomains");
    expect(hsts).toContain("preload");
    expect(get("X-Content-Type-Options")).toBe("nosniff");
    expect(get("Permissions-Policy")).toContain("camera=(), microphone=(), geolocation=()");
    expect(get("Permissions-Policy")).toBe("camera=(), microphone=(), geolocation=()"); // unknown names (browsing-topics) log a console error
    expect(get("Cross-Origin-Resource-Policy")).toBe("same-origin");
  });

  test("no third-party CDN may serve code: the CSP doesn't list one", () => {
    expect(contentSecurityPolicy("n", false)).not.toContain("jsdelivr");
    expect(contentSecurityPolicy("n", false)).not.toContain("unpkg");
  });
});

describe("connect-src", () => {
  test("only this project's Supabase host, no wildcards, no Hugging Face", () => {
    expect(supabaseSources("https://abcd1234.supabase.co")).toEqual(["https://abcd1234.supabase.co", "wss://abcd1234.supabase.co"]);
    expect(supabaseSources("")).toEqual([]);
    expect(supabaseSources("not a url")).toEqual([]);
    const csp = contentSecurityPolicy("n", false);
    expect(csp).not.toContain("*.supabase.co");
    expect(csp).not.toContain("huggingface");
    expect(csp).not.toContain("hf.co");
  });
});

describe("inline Trusted Types boot (runs before any Next.js file)", () => {
  type Rules = { createHTML: (s: string) => string | null; createScript: (s: string) => string | null; createScriptURL: (s: string) => string | null };
  type Meta = { httpEquiv: string; content: string };
  const boot = (opts: { hook?: (s: string) => string; taken?: boolean } = {}) => {
    const events: string[] = [];
    let rules: Rules | null = null;
    const metas: Meta[] = [];
    const win: Record<string, unknown> = {
      trustedTypes: {
        defaultPolicy: opts.taken ? {} : null,
        createPolicy: (name: string, r: Rules) => { expect(name).toBe("default"); events.push("policy"); rules = r; return r; },
      },
    };
    if (opts.hook) win[SANITIZER_HOOK] = opts.hook;
    const doc = {
      createElement: (tag: string) => { expect(tag).toBe("meta"); return { httpEquiv: "", content: "" }; },
      head: { appendChild: (m: Meta) => { events.push("enforce"); metas.push(m); } },
    };
    const loc = new URL("https://www.quicklee.pro/admin");
    const quiet = { ...console, warn: () => {} };
    new Function("window", "document", "location", "console", TRUSTED_TYPES_BOOT)(win, doc, loc, quiet);
    return { rules: rules as Rules | null, metas, events };
  };
  const run = (hook?: (s: string) => string) => {
    const { rules } = boot(hook ? { hook } : {});
    if (!rules) throw new Error("no policy created");
    return rules;
  };

  test("creates the policy first, then switches enforcement on with a meta CSP", () => {
    const { events, metas } = boot();
    expect(events).toEqual(["policy", "enforce"]);
    expect(metas).toEqual([{ httpEquiv: "Content-Security-Policy", content: "require-trusted-types-for 'script'" }]);
  });

  test("if something else took the default policy, leaves enforcement off so the page still loads", () => {
    const { events, rules } = boot({ taken: true });
    expect(events).toEqual([]);
    expect(rules).toBeNull();
  });

  test("can sit inside an inline <script> without ending it early", () => {
    expect(TRUSTED_TYPES_BOOT).not.toContain("</");
  });

  test("script URLs: this site (relative or absolute, any chunk) and Razorpay only", () => {
    const p = run();
    expect(p.createScriptURL("/_next/static/immutable/chunks/3a4290ma.js")).toBe("/_next/static/immutable/chunks/3a4290ma.js");
    expect(p.createScriptURL("/_next/static/chunks/a.js?dpl=dpl_123")).toBe("/_next/static/chunks/a.js?dpl=dpl_123");
    expect(p.createScriptURL("https://www.quicklee.pro/x.js")).toBe("https://www.quicklee.pro/x.js");
    expect(p.createScriptURL("https://checkout.razorpay.com/v1/checkout.js")).toBe("https://checkout.razorpay.com/v1/checkout.js");
    expect(p.createScriptURL("https://cdn.jsdelivr.net/x.js")).toBeNull();
    expect(p.createScriptURL("https://quicklee.pro.evil.com/x.js")).toBeNull();
    expect(p.createScriptURL("javascript:alert(1)")).toBeNull();
    expect(p.createScriptURL("data:text/javascript,alert(1)")).toBeNull();
  });

  test("script text only as JSON", () => {
    const p = run();
    expect(p.createScript('{"@type":"Organization"}')).toBe('{"@type":"Organization"}');
    expect(p.createScript("alert(1)")).toBeNull();
  });

  test("HTML: React's script shell passes; the rest waits for the DOMPurify sanitizer", () => {
    expect(run().createHTML("<script></script>")).toBe("<script></script>");
    expect(run().createHTML("<b>hi</b>")).toBeNull();
    expect(run((s) => sanitizeHtml(s)).createHTML('<img src=x onerror="alert(1)"><b>hi</b>')).toBe('<img src="x"><b>hi</b>');
  });

  test("same rules as the app-code fallback policy", () => {
    const p = run();
    for (const url of ["/a.js", "https://api.razorpay.com/v1/x", "https://evil.example/a.js", "not a url"]) {
      expect(p.createScriptURL(url)).toBe(allowedScriptUrl(url, "https://www.quicklee.pro/admin"));
    }
  });
});
