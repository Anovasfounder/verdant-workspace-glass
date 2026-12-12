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

## Sample data
- Sample records (`src/data/demo`, plus the seeds in `src/lib/sample-data.ts`) show only on `/demo` routes. The real dashboard (`/`, `/client`) always starts empty, ready for the database. Don't seed real routes with samples.

## Database (Neon) and auth (Supabase)
- Supabase does sign-in only. Projects, clients and the team live in **Neon Postgres** once `DATABASE_URL` is set; without it the portal keeps them in the browser, as before.
- Schema: `src/db/schema.ts` (Drizzle). Security: `drizzle/0001_security.sql` (app_user role, RLS policies, `app.*` helpers). Change the schema with `bun run db:generate`, apply with `bun run db:migrate` (`DATABASE_URL_MIGRATE`, owner role, direct host). New tables need RLS policies and grants for app_user in a migration.
- The app connects as **app_user** (`DATABASE_URL`, pooled host), which cannot bypass RLS. Never put the owner connection string in Vercel.
- Every read/write: `asUser(userId, …)` in `src/db/client.ts` runs one transaction in one HTTP round trip, starting with `set_config('app.user_id', …)`; RLS then limits it to that user's workspace and role. Never take a workspace id from the browser.
- Writes go through server actions in `src/app/actions/data.ts` (auth check → zod schema in `src/server/schemas.ts` → `src/server/data.ts`). Components call `src/lib/data-actions.ts`, which updates the screen first and rolls back if the save fails. Don't write `projectsStore` / `clientsStore` / `membersStore` directly from components.
- Permission rules exist twice and must stay in step: `src/lib/access.ts` (what the UI offers) and the policies in `drizzle/0001_security.sql` (what the database allows).

## Client portal links (no client accounts)
- Clients → a client → Portal → **Make portal link** gives `/c/<token>`. Opening it does nothing until the visitor taps Continue; that creates a *pending device* with a 4-digit code. The freelancer allows or denies it (in the Portal tab, or the prompt that pops up anywhere in the dashboard). An allowed browser gets an httpOnly `ql_device` cookie and sees `/portal`.
- Device secrets are stored only as SHA-256 hashes. Links are looked up by hash; the link itself is kept (readable only by the studio, under RLS) so it can be copied again. Requests expire after 15 minutes; allowed devices after 90 days without a visit. Reset link / Turn off / Sign out end access at once.
- Devices never query tables: they only call the SECURITY DEFINER functions in `drizzle/0003_client_access_security.sql` (`app.link_info`, `app.request_device`, `app.device_state`, `app.client_view`). `client_view` returns client-safe fields only and reads the portal permissions live (money only with "payments"). Add new client-visible data there, never by widening grants.
- Code: `src/server/client-access.ts`, `src/app/actions/client-access.ts` (freelancer), `src/app/actions/device.ts` (client browser), `src/lib/client-view.ts` (maps the view onto the client screens), `src/components/portal/ClientAccess.tsx`, `ClientJoin.tsx`, `DevicePortal.tsx`.

## Messages (studio ↔ client)
- One conversation per client in the `messages` table (kinds: text, revision with round + open/done, update). It replaced the old `clients.chat` JSON (copied over in `drizzle/0009_messages.sql`).
- Studio: Chats sheet and Clients → a client → Chat read and write it live (`useStudioThreads` in `src/components/portal/useMessages.ts`, refreshes every 6 s while visible). Roles with Chats (owner, admin, manager, designer, developer, sales) read every thread in the workspace and write as themselves; finance can't. Messages can't be edited or deleted; only a revision's status can change, and reading a thread goes through `app.mark_thread_read`.
- Client portal (device link): the Messages sheet loads through `app.client_messages` / `app.client_send_message` / `app.client_mark_read` (`drizzle/0010_messages_security.sql`), only with the client's "messages" permission ("revisions" too, to send a change request). 30 client messages per 10 minutes. `DevicePortal` sets `PortalLive`, which switches the screen from samples to live.
- A trigger fills in author, revision round/status, time and read_at, so nobody can fake them. /demo keeps the sample chats in the browser.
- Code: `src/lib/messages.ts` (types + mapping, tested), `src/server/messages.ts`, `src/app/actions/messages.ts`, portal actions at the end of `src/app/actions/device.ts`.

## Teammates sign in (invite links)
- Team → Add member saves a member row (`status: invited`, no `user_id`) and opens their **Invite** tab: **Make invite link** gives `/join/<token>` (copy / WhatsApp / email). One open link per member, 7 days, works once; a new link turns the old one off.
- `/join/<token>` shows who invited them. Signed out → create an account with the invited email (fixed) or sign in; after the email code they come back to the invite. Signed in with the invited email → **Join**. Another email → sign out and continue.
- Joining is `app.accept_invite` (`drizzle/0007_team_invites_security.sql`): sets `members.user_id`, `status = active`, `joined_at`. It needs the account's **confirmed** Supabase email to match the member's email (checked server-side with `getUser`). An account that owns an *empty* workspace (what a first visit to `/` creates) gives it up; one with clients, projects or teammates is refused.
- `members.user_id` and `members.status` can't be written by the app (no column grants); only accepting an invite sets them. New members must be inserted as `invited`.
- Who you are comes from the database, not Supabase metadata: `loadWorkspace` returns `me` and `withMembership` (`src/lib/identity.ts`) makes a teammate's session `kind: "agency"`, `userId: <their member id>`, `workspace: <studio>`. RLS then applies their role. Removing the member ends their access on the next request.
- Code: `src/server/team-invites.ts`, `src/app/actions/team-invites.ts`, `src/app/join/[token]/page.tsx`, `src/components/portal/TeamJoin.tsx`, `InvitePanel` in `Team.tsx`, `signUpTeammate` in `src/app/auth/actions.ts`.

## Current state
Supabase auth; Neon for projects, clients, team and messages (see above); teammates sign in through invite links. Other sections (money, documents, meetings, settings) still run on browser storage. Next for the client portal: documents (move the paper trail to Neon), then files (Cloudflare R2), then online payment (each freelancer's own Razorpay keys). Use `bun` (lockfile is `bun.lock`); `bun run test` runs the Bun test suite.
       