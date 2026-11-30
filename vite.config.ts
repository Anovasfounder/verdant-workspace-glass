// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  // On Vercel builds (VERCEL=1), output Vercel's format instead of the Cloudflare default,
  // and proxy Lovable-hosted images (/__l5e/...) to the published Lovable site.
  // Lovable's own build environment ignores this and keeps its Cloudflare target.
  ...(process.env.VERCEL
    ? {
        nitro: {
          preset: "vercel",
          routeRules: {
            "/__l5e/**": { proxy: "https://verdant-workspace-glass.lovable.app/__l5e/**" },
          },
        },
      }
    : {}),
});
