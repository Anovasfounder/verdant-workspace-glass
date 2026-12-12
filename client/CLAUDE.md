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
- One conversation per client in the `messages` table (kinds: text, revision with round + open/done, update). It replaced the old `clients.chat` JSON (copied over in `drizzle/0012_messages.sql`).
- Studio chat uses useLiveChat for realtime refresh and app.inbox for per-user read position and pins. Team section overrides control access. Authors may edit or delete their own messages through app.chat. Migration 0014 combines both histories and keeps attachment paths private.
- Client portal (device link): the Messages sheet loads through `app.client_messages` / `app.client_send_message` / `app.client_mark_read` (`drizzle/0013_messages_security.sql`), only with the client's "messages" permission ("revisions" too, to send a change request). 30 client messages per 10 minutes. `DevicePortal` sets `PortalLive`, which switches the screen from samples to live.
- A trigger fills in author, revision round/status, time and read_at, so nobody can fake them. /demo keeps the sample chats in the browser.
- Code: `src/lib/messages.ts` (types + mapping, tested), `src/server/messages.ts`, `src/app/actions/messages.ts`, portal actions at the end of `src/app/actions/device.ts`.

## Teammates sign in (invite links)
- Team → Add member saves a member row (`status: invited`, no `user_id`) and opens their **Invite** tab: **Make invite link** gives `/join/<token>` (copy / WhatsApp / email). One open link per member, 7 days, works once; a new link turns the old one off.
- `/join/<token>` shows who invited them. Signed out → create an account with the invited email (fixed) or sign in; after the email code they come back to the invite. Signed in with the invited email → **Join**. Another email → sign out and continue.
- Joining is `app.accept_invite` (`drizzle/0007_team_invites_security.sql`): sets `members.user_id`, `status = active`, `joined_at`. It needs the account's **confirmed** Supabase email to match the member's email (checked server-side with `getUser`). An account that owns an *empty* workspace (what a first visit to `/` creates) gives it up; one with clients, projects or teammates is refused.
- `members.user_id` and `members.status` can't be written by the app (no column grants); only accepting an invite sets them. New members must be inserted as `invited`.
- Who you are comes from the database, not Supabase metadata: `loadWorkspace` returns `me` and `withMembership` (`src/lib/identity.ts`) makes a teammate's session `kind: "agency"`, `userId: <their member id>`, `workspace: <studio>`. RLS then applies their role. Removing the member ends their access on the next request.
- Code: `src/server/team-invites.ts`, `src/app/actions/team-invites.ts`, `src/app/join/[token]/page.tsx`, `src/components/portal/TeamJoin.tsx`, `InvitePanel` in `Team.tsx`, `signUpTeammate` in `src/app/auth/actions.ts`.

## Branding (Settings → Branding)
- Owners/admins set a brand name and logo (`app.set_brand`, `drizzle/0016_branding_meetings.sql`). The name is written into `workspaces.studio` too, and `ensure_workspace` stops syncing `studio` from the sign-up name once `brand_name` is set, so every place clients see the studio (portal header, link screen, documents, invites) shows the brand.
- The logo is a ≤256px WebP/PNG data URL (shrunk in the browser, checked by zod and a CHECK constraint). The portal gets it from `app.portal_brand`, the link screen from `app.link_logo`; `LogoMark` (`src/components/brand/LogoMark.tsx`) shows it, or the first letter when there is none.

## Meetings (Google Calendar + Meet, Zoom)
- Settings → Connections: Google (one sign-in covers Calendar and Meet) and Zoom use real OAuth with PKCE: `/api/connect/<google|zoom>` → provider → `/api/connect/<p>/callback` → back to `/?sheet=settings`. Tokens are per user, AES-GCM-encrypted with `QUICKLEE_TOKEN_KEY` and stored in `app.oauth_tokens` (no grants; only `app.oauth_*` functions, each user reaches only their own row). Other apps in Connections are still local stand-ins. Code: `src/server/oauth.ts`, `src/lib/connections.ts`.
- Booking (quick dock → Meetings) on a real workspace calls `createMeetingAction` first: Meet = a Google Calendar event with a Meet room; Zoom = a Zoom meeting (+ a calendar copy when Google is connected and the Meeting scheduler automation is on). The client's email gets the calendar invite. The link and provider ids are saved on the meeting record; Cancel deletes the event (the client gets a cancellation email) and the Zoom meeting. Code: `src/server/meeting-links.ts`, `src/app/actions/meetings.ts`.
- Client portal: `app.portal_meetings` returns that client's meetings (client-safe fields; the link only while scheduled). Overview shows **Next meeting** with Join; the **Meetings** sheet has Upcoming and History (with "what was agreed"). Meeting notes and outcomes are visible to the client. `DevicePortal` refreshes the list every 30s.
- Env: `QUICKLEE_TOKEN_KEY`, `GOOGLE_OAUTH_CLIENT_ID/SECRET` (scopes `openid email calendar.events`; redirect URI above), `ZOOM_CLIENT_ID/SECRET` (scopes `user:read:user`, `meeting:write:meeting`, `meeting:delete:meeting`). Without them Connect says the app "isn't set up on this server yet".

## Current state
Supabase auth; Neon for projects, clients, team and messages (see above); teammates sign in through invite links. Other sections (money, documents, meetings, settings) still run on browser storage. Next for the client portal: documents (move the paper trail to Neon), then files (Cloudflare R2), then online payment (each freelancer's own Razorpay keys). Use `bun` (lockfile is `bun.lock`); `bun run test` runs the Bun test suite.
       