# Claude Code instructions — Verdant Workspace Glass

Read `AGENTS.md` (Lovable rules + project conventions), `PROJECT_GUIDE.md` (what every page, component and data file does) and, before any UI work, `DESIGN_SYSTEM.md` (type, spacing, radius, controls, cards, lists, chat, overlays) before changing code.

## How we work
- The owner gives instructions in chat; implement them, commit, and push to `main`.
- Every push to `main` deploys to **Vercel** (https://verdant-workspace-glass.vercel.app, project `verdant-workspace-glass`, team `weanovas-7740s-projects`) and syncs back into the **Lovable** editor.
- After pushing, check the Vercel deployment reaches READY; if it fails, read the build logs and fix.
- Never force-push or rewrite pushed history (it breaks Lovable sync). Keep `main` buildable.

## Deployment notes
- Deploy the Next.js project with the root directory set to `client/`. Source paths below are relative to that directory.
- Images in `src/assets/*.asset.json` are hosted by Lovable under `/__l5e/...`. On Vercel they are proxied to `https://verdant-workspace-glass.lovable.app`, so the Lovable site must stay published. New images: prefer putting files in `public/` so both hosts serve them.

## Icons
- All icons follow the GlossLine system: `.claude/skills/glossline-icons/SKILL.md` (use it for any "icon: <keyword>" request). How icons are used in the app: `DESIGN_SYSTEM.md` §19.

## Coming soon switch
- `src/lib/site.ts` → `COMING_SOON`. While `true`, the live site (Vercel + published Lovable site) shows only the "Coming soon" screen and none of the app is rendered or loaded; `bun run dev` still shows the full app. Set it to `false` and push to go live again.

## Sample data switch
- `src/lib/site.ts` → `SAMPLE_DATA`. While `true`, the real dashboard (`/`, `/client`) starts every account with the sample workspace (the same records as `/demo`, from `src/data/demo`). Set it to `false` once the backend is connected so new accounts start empty. Don't remove the sample records.

## Current state
Frontend only, sample data in `src/data/`. No backend/auth yet. Use `bun` (lockfile is `bun.lock`); `bun run test` runs the Bun test suite.
