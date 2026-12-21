# Claude Code instructions — Verdant Workspace Glass

Read `AGENTS.md` (Next.js rules), `PROJECT_GUIDE.md` (what every page, component and data file does) and, before any UI work, `DESIGN_SYSTEM.md` (type, spacing, radius, controls, cards, lists, chat, overlays) before changing code.

## How we work
- The owner gives instructions in chat; implement them, commit, and push to `main`.
- Every push to `main` deploys to **Vercel** (https://www.quicklee.pro, project `verdant-workspace-glass`, team `weanovas-7740s-projects`).
- After pushing, check the Vercel deployment reaches READY; if it fails, read the build logs and fix.
- Never force-push or rewrite pushed history. Keep `main` buildable.

## Deployment notes
- Deploy the Next.js project with the root directory set to `client/`. Source paths below are relative to that directory.
- Images and other static files go in `public/`.

## Icons
- All icons follow the GlossLine system: `.claude/skills/glossline-icons/SKILL.md` (use it for any "icon: <keyword>" request). How icons are used in the app: `DESIGN_SYSTEM.md` §19.

## Coming soon switch
- `src/lib/site.ts` → `COMING_SOON`. While `true`, the live site (Vercel) shows only the "Coming soon" screen and none of the app is rendered or loaded; `bun run dev` still shows the full app. Set it to `false` and push to go live again.

## What `/` shows
- Signed out: the landing page (`src/proxy.ts` rewrites `/` to `src/app/home`). Signed in: the workspace. A signed-out deep link such as `/?sheet=leads` still goes to `/login` and back. `/landing` redirects to `/`, `/waitlist` to `/signup`.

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

## Chats are end-to-end encrypted (`drizzle/0017_chat_e2e.sql`)
- Every browser in a conversation (a teammate's browser, a client's approved device) has a P-256 key pair in IndexedDB; the private key is non-extractable. Each conversation has chat keys, wrapped per device (ECDH + HKDF + AES-GCM) in `app.chat_keys`. The server stores only public keys, wrapped keys and sealed bodies `e2e1.<key id>.<iv>.<ciphertext>`; files are encrypted in the browser with their own key before upload (the key travels inside the sealed message).
- The database refuses unsealed new/edited bodies (`app.require_sealed` trigger). Messages from before 0017 stay plain and show above a "from here on" notice. Never add a server-side path that writes or reads message text: seal in the browser with `sealMessage` (`src/lib/e2e/chat-keys.ts`).
- Keys move between browsers on their own: whoever holds a key wraps it for participants still waiting (`missing` in `app.chat_e2e`) when they open the chat, from the dashboard feed (`keepChatKeys`, studio) and from the portal (`DevicePortal`). A new sender makes a new key when the current one's holders include someone who left (removed teammate, signed-out device), so they can't read what comes next.
- If every browser holding a key is lost, those messages can't be recovered (there is no key backup yet). A browser that has no key yet shows "Waiting for this message" until a holder is online.
- UI: `EncryptionNotice` at the start of each conversation (Chats, client Messages, Clients → Chat) opens the explanation and the 60-digit security code both sides can compare. Code: `src/lib/e2e/` (crypto tested in `src/test/e2e-crypto.test.ts`), `src/app/actions/e2e.ts`, `src/lib/live-chat.ts`, `Attachment.tsx`.

## Marketing (`drizzle/0018_marketing_page.sql`)
- **Tabs** (`Marketing.tsx` + `components/portal/marketing/`): Content (board / table / calendar, stages idea → published), Ads (campaigns with numbers typed in by hand; no ad account is connected, so don't imply a sync), Goals (monthly targets against money received, leads added and posts published, plus lead sources), Playbook (one-page brief + quick links), Resources (copy-ready message templates: starters in `data/templates.ts`, the studio's own in the record; blanks are written `[Like This]`), Page & reviews. All of it lives in the single `marketing` record (`data/marketing.ts`); a new field must also go into the zod shape in `src/server/records.ts`, which drops unknown keys. /demo edits a sample copy in memory (`marketing/store.ts`).
- **Public page** `/p/<slug>`: Marketing → your page → pick a link (`app.claim_page`, one per workspace, unique), tagline, services, city; "Show the page" turns it on/off. The words live in the `marketing` record (`page`, `hidden`); `app.public_page` returns brand, words, availability, referral offer and shown reviews, and counts a view (`?preview=1`, used by the studio's Open button, doesn't count). `app.page_stats` gives the link and 7 days of views.
- **Enquiries** from the page go through `app.page_enquiry` into a `leads` record (`web-…` id, source Website, or Referral when opened with `?ref=1`), 30/hour per page + 6/hour per network + honeypot. The dashboard folds new leads and reviews in through the activity-feed poll (`latestDocs` now returns docs, leads and reviews).
- **Reviews**: Reviews → Ask makes a review link `/r/<token>` (`app.create_review_ask`, hash only, 60 days) sent by WhatsApp/email. `app.submit_review` writes the `reviews` bucket (one per client, rewriting replaces it); nothing else may write it (trigger + zod). The studio can hide a review from the page.
- Code: `src/server/marketing.ts`, `src/app/actions/marketing.ts`, `src/components/marketing/` (StudioPage, ReviewForm), live widgets in `Marketing.tsx`. /demo keeps its samples.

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

## Lee's brain (Gemini, `/api/lee`)
- The panel (`AssistantPanel`) builds a plain-text snapshot of what the person can already see (`src/data/lee-snapshot.ts`: clients with ids, upcoming meetings, money, projects, leads, documents, unread counts; a client gets only their own portal). It POSTs the snapshot, question and last turns to `/api/lee`, which calls Gemini through the AI SDK (`src/server/lee.ts`) and returns the panel's `AiReply` shape.
- **Actions (Phase 2): Lee proposes, the person confirms, the browser runs it.** A reply may carry one `action` (message a client in chat, add a to-do, book a meeting, start a draft document, add a lead). The server never runs anything. `prepareAction` (`src/lib/lee-actions.ts`, tested) drops proposals with an unknown or past client, empty text, or a section the teammate can't use (`canSee`). The panel shows an editable card with Send/Book/Add + Cancel; `runAction` runs the same code as the buttons: chat messages sealed in the browser (`sealMessage` + `chatAction`), meetings through `makeMeeting` (`src/lib/book-meeting.ts`, shared with the scheduler) and `validateDraft`, documents with `pipe.create(…, "lee")` (a draft; nothing is sent), leads with `pipe.addLead`, to-dos into the dock's list. Clients never get actions (server strips them too).
- Only a signed-in user or an approved client device may call it (401 otherwise, so `/demo` keeps the built-in keyword answers in `src/data/assistant.ts`). Limits: 10/min and 150/day per caller, 30/min per IP, `LEE_DAILY_CAP` (default 400) per server. A 429 or any failure falls back to the built-in answer with a note, and drops its card button.
- Chat message text is never sent to Lee (chats are end-to-end encrypted): only unread counts. Message text Lee drafts goes out sealed from the browser like any other message.
- Env: `GOOGLE_GENERATIVE_AI_API_KEY`; `LEE_MODEL` is a comma-separated list tried in order (a model that is out of quota is skipped for 15 min; busy, slow or failing ones give way to the next); optional `LEE_MODEL_DEEP`, `LEE_DAILY_CAP`. Gemini's free tier is about 20 requests per model per day and often busy: fine for building, not for customers. On the free tier Google may use prompts to improve its products; move to a paid tier before real customer data goes through Lee.
- Next (Phase 3): scheduled work (e.g. "remind Acme on Friday if still unpaid"): a table + cron that re-checks the condition and asks before sending.

## Project files (Supabase Storage, `drizzle/0019_project_files.sql`)
- Files live in the private `quicklee-projects` Supabase bucket (50 MB a file, the free plan's cap); browsers PUT/GET straight to Supabase with signed links (`src/server/project-storage.ts`, needs `SUPABASE_SECRET_KEY`). Rows are in `app.project_files` (no grants): the studio goes through `app.project_files(cmd)`, a client device through `app.portal_files(device, op, file, answer)`. Object keys never leave the server. Moving to Cloudflare R2 later only means swapping `project-storage.ts`.
- Upload = `prepareProjectUploadAction` (signed upload link) → browser PUT (`src/lib/project-uploads.ts`) → `finishProjectUploadAction` (checks the stored size, then saves). Status per file: private / shared / review, and the client's answer approved / changes (+ note).
- `projects.portal_shared` is the wizard's **Share in client portal** switch (also in the Files tab); `app.client_view` and `app.portal_files` leave hidden projects out. Not in `schema.ts` on purpose (hand-written migration, read only through the functions).
- Removed files (and a deleted project's) land in `app.storage_trash`; `app.take_trash()` hands the keys to the server to delete from storage.
- UI: `ProjectFilesLive` (`src/components/portal/ProjectFiles.tsx`) in the project's Files tab; the wizard uploads picked files once the project is saved; the client's Deliveries in `ClientProjects.tsx` load live files (`portalFilesAction`, every 30s). /demo keeps its samples.
- Settings → Subscription's Storage meter reads `app.storage_used()` (`drizzle/0020_storage_usage.sql`: project files + chat attachments) on real workspaces.

## Tools: styles, export, branding, writing with Lee
- **Styles** (`docTemplates` in `data/tools.ts`, drawn by `Paper` in `DocPaper.tsx` + `paper.css`): Corporate, Executive, Modern. `classic` and `bold` still render for older documents. A new style goes into `PTemplate`, the zod enum in `server/records.ts` and `docTemplates`.
- **Export**: `printDoc()` copies the paper on screen into `.print-root` under `<body>` and prints only that (A4, "Save as PDF"), so it can run onto several pages.
- **Branding on paper**: `useDocBrand` (`lib/doc-brand.ts`) takes the workspace logo (portal: from the client view) and derives the accent colour from it (`data/accent.ts`).
- **Writing** (`/api/tools/write`): `AiWriter` sends the form's facts (`docFacts`, no email/address/GSTIN) and current words; Gemini returns title, intro, sections and terms only, never prices. Figures not in the facts are flagged. Signed-in studio people only, sharing Lee's limits. Per-document guidance is `briefs` in `data/doc-writer.ts`.
- **Rewind wheel + AI edits on a selection** (`RewindField.tsx`, `RewindWheel.tsx`, `rewind.css`, history in `lib/rewind.ts`, tested): Introduction, section points, Terms and the reminder message. Every keystroke, AI edit and outside change (Write with Lee, a project filling the form) is a step on one timeline kept in the browser (not saved); the wheel scrubs it, letting go keeps that point, typing from there drops the later steps. Selecting text calls `/api/tools/rephrase` (`rephrase` in `server/doc-writer.ts`) with the passage and up to 1,500 characters either side; same people and limits as `/write` through `server/writer-gate.ts`. Numbers the AI adds are flagged under the box.

## Quicklee's own plans (Razorpay, `drizzle/0023_billing.sql`)
- Settings -> Plan & billing (`Billing.tsx`) sells the plans in `src/data/pricing.ts` through **Quicklee's** Razorpay account. This is separate from a studio collecting money from its clients, which will use the studio's own keys.
- Yearly = one Order for 12 months (card/UPI autopay needs approval each time above 15,000 rupees). Monthly = a Razorpay Subscription when `RAZORPAY_AUTOPAY=1`, otherwise one Order for a month. Razorpay plans are made on first use, found again by `notes.quicklee`.
- Razorpay is the source of truth: checkout (`confirmPlanAction`) and the webhook (`/api/razorpay/webhook`, events subscription.* and order.paid) both call `syncPurchase`, which reads the purchase back and stores it with `app.billing_apply`. Never mark a plan paid from what the browser says.
- `choice()` in `src/data/billing.ts` decides buy / renew / wait, for the screen and the server. Upgrades are full price with no credit and stop the old subscription; smaller plans wait for the period to end.
- Test keys on the production site work for founders only. Test rows are kept apart (`test` column).
- `GST_REGISTERED` in `pricing.ts` stays false until Quicklee has a GSTIN; it switches both the charge and the wording.
- **Access is for a set time** (owner's choice, 2026-12): every purchase is one payment, worded as "Renew". `RAZORPAY_AUTOPAY` stays off; turning it on also means rewording /terms, /refunds and the pricing page. From 10 days before the end `PlanWatch` reminds and Renew opens; days left are added on. At the end `app.plan_status` says `ended`: pages show `PlanEnded` with no workspace data, and `requireDbActor` refuses every action except those passing `evenIfEnded` (billing, support, founder, accepting an invite). Client portals and the public page stay open. A workspace that never paid is on Starter and never locks.
- To try the lock with test keys: `update app.billing set ends = now() where test;` in Neon.
- Plan limits (clients, storage, Lee) are not enforced yet.

## Security headers (CSP, Trusted Types, isolation)
- **CSP** is built per request in `src/lib/csp.ts` and set by `src/proxy.ts` on every page (API routes and static files skip the proxy). Scripts run by nonce + `'strict-dynamic'` only; Next.js puts the nonce on its own scripts, `layout.tsx` reads `x-nonce` for the theme boot script. Any new inline `<script>` needs `nonce`. Reading the nonce makes every page dynamic (no static HTML): that is expected.
- **Trusted Types** (`require-trusted-types-for 'script'`): `src/lib/trusted-types.ts` installs the `default` policy (HTML through DOMPurify, script text only if JSON, script URLs only from this site and Razorpay). Don't write HTML strings into the DOM (`innerHTML`, `dangerouslySetInnerHTML`): build nodes or use React. A new third-party script origin goes into `SCRIPT_ORIGINS` there, and a new policy name into `TRUSTED_TYPE_POLICIES` in `csp.ts`. Zod runs `jitless` because the CSP refuses eval.
- **Cross-origin isolation**: COOP `same-origin` + COEP `require-corp` on every page except the signed-in workspace (`/`, `/client`, `/admin`), which keep COOP `same-origin-allow-popups` and no COEP because Razorpay's checkout.js and payment iframe send no CORP/CORS/COEP headers. `payWithRazorpay` reloads first if the page is isolated (reached by in-app navigation from an isolated page). Cross-origin images/fonts on isolated pages need `crossOrigin="anonymous"`. CORP `same-origin` and the rest are in `next.config.mjs`.
- **No code from CDNs**: every script and WebAssembly file is served from this site (Next's build), so there is nothing to pin with SRI. Lee's voice worker sets `env.backends.onnx.wasm.wasmPaths = {}` so ONNX Runtime uses the glue inside our bundle and the `.wasm` the build emits, not jsDelivr (transformers.js's default). Razorpay's checkout.js is the one outside script; it can't carry SRI because Razorpay updates it in place. Don't add `<script src>` from a CDN: install the package instead.
- **Headers on every response** (`next.config.mjs`): HSTS 2 years + includeSubDomains + preload, `X-Content-Type-Options: nosniff`, `Permissions-Policy` (camera, microphone, geolocation, topics off; nothing in the app uses them), CORP same-origin, X-Frame-Options DENY.
- **API routes**: `/api/lee` and `/api/tools/*` need `X-Quicklee-Requested-By: web` (send `apiJsonHeaders` from `src/lib/api-request.ts`), JSON, same origin and a body under 512 KB (`fromOwnSite` in `src/server/request-guard.ts`); limits are shared through Neon (`app.rate_hit`). Tests: `src/test/security-policy.test.ts`.

## Current state
Supabase auth; Neon for projects, clients, team and messages (see above); teammates sign in through invite links. Other sections (money, documents, meetings, settings) still run on browser storage. Next for the client portal: online payment (each freelancer's own Razorpay keys). Use `bun` (lockfile is `bun.lock`); `bun run test` runs the Bun test suite.
       