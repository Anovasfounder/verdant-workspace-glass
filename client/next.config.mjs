import { createHmac } from "node:crypto";

// Server action ids come from this key. Left alone, Next.js makes a new key every so often, and a tab
// opened before that deploy can no longer save anything. A key worked out from a secret we already
// have stays the same from one deploy to the next. Read at build time only.
if (process.env.SUPABASE_SECRET_KEY) {
  process.env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY ||= createHmac("sha256", process.env.SUPABASE_SECRET_KEY)
    .update("quicklee-server-actions").digest("base64");
}

const sheetRoutes = ["projects", "leads", "chats", "marketing", "clients", "documents", "money", "tools", "team", "settings", "profile", "client/projects", "client/documents", "client/payments", "client/messages", "client/meetings"];

// Security headers on every response. Set per page in src/proxy.ts instead: the
// Content-Security-Policy (a new nonce per request, src/lib/csp.ts) and the cross-origin isolation
// pair COOP/COEP (relaxed on the pages that open Razorpay).
// CORP same-origin: other sites can't pull our responses (pages, API answers, files) into theirs.
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

// Build files also say COEP require-corp, so a worker (Lee's voice) can start inside an isolated page.
const buildFileHeaders = [{ key: "Cross-Origin-Embedder-Policy", value: "require-corp" }];

export default {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/_next/static/:path*", headers: buildFileHeaders },
      // Images in emails (public/email, used by the sign-in emails in emails/supabase): mail apps load them from their own sites.
      { source: "/email/:path*", headers: [{ key: "Cross-Origin-Resource-Policy", value: "cross-origin" }] },
    ];
  },
  async redirects() {
    const moved = [
      { source: "/landing", destination: "/", permanent: true },
      { source: "/waitlist", destination: "/signup", permanent: true },
    ];
    return [...moved, ...sheetRoutes.map((route) => {
      const [first, second] = route.split("/");
      return {
        source: `/${route}`,
        destination: `${second ? "/client" : "/"}?sheet=${second ?? first}`,
        permanent: false,
      };
    })];
  },
};
