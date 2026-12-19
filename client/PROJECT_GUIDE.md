# Verdant Workspace Glass — Project Guide

## What it is

A **Freelancer Portal** (plus a client-facing portal at `/client`) for Indian freelancers:
manage leads → clients → documents → money, from first hello to getting paid.

North star: *Freelancers get paid in full for the client work they deliver.*
Metric: client invoices marked paid each week.

**Current state:** Supabase handles sign-in. Projects, clients and the team are stored in
Neon Postgres when `DATABASE_URL` is set (see `CLAUDE.md` → Database); without it, and on
`/demo`, they stay in the browser. Other sections still run on browser storage, and buttons
like "Send reminder", "Pay", "Send to client" only change local state.

## Stack

- Next.js App Router with React 19. Application paths below are relative to `client/`.
- Tailwind CSS v4 (config lives in `src/styles.css`, no tailwind.config.js)
- framer-motion for all animation, lucide-react for icons
- shadcn/ui components exist in `src/components/ui/` but **none are used** — the app uses its own glass design system
- Bun test + jsdom for tests
- Package manager: bun (`bun.lock`), npm also works

## Pages and sheets

There are **two app pages** plus the sign-in screens. Everything else opens as a **sheet**: it slides up from the bottom over the home page with rounded corners and a gap at the top, the page behind recedes, and you close it by dragging the handle down, tapping outside, pressing Esc or Back. The open sheet is in the URL (`/?sheet=leads`, `/client?sheet=payments`). Registry: `src/components/portal/sheets.tsx`.

| Page | File | What it shows |
|---|---|---|
| `/` | `app/page.tsx` | Freelancer Home: greeting, 4 stat tiles with sparklines, "Needs your action" stack, swipeable notifications, active projects |
| `/client` | `app/client/page.tsx` | Client Overview: stats, AI summary, action stack, updates, current project + revision request, amount due, **Moments** (a wrapped gift per project phase), shared files. On a client's first visit the **Welcome kit** opens by itself |
| `/login` | `app/login/page.tsx` | Sign in: Workspace / "I'm a client" switch, email + password, Google, and four demo accounts (freelancer, agency owner, team member, client) |
| `/signup` | `app/signup/page.tsx` | Create account: account → freelancer or agency → workspace (name, team size, services) → invite team (agency) → done |

Both app pages are wrapped in `Gate`: signed out → `/login`. Who is signed in decides what you see:
- **Freelancer** — every section except Team.
- **Agency owner / admin** — everything, plus **Team** and the **account switcher** (profile menu → Switch account, or the Team page) to view the workspace as any teammate; a "Viewing as … · Back to me" pill shows while doing so.
- **Agency member** — only the sections their role (or the owner's overrides) allows, and only projects assigned to them (managers and finance see all projects). Opening a locked section shows a "No access" card.
- **Client** — the client portal, signed in with the login the freelancer set up in Clients → Add client → Portal access (demo: asha@ashafoods.in / asha2026).

| Sheet (freelancer, on `/`) | Component | What it shows |
|---|---|---|
| `leads` | `Leads.tsx` | Pipeline value + chart, sources, quality stack, kanban with swipe-to-move (fixed-height columns, cards scroll inside) |
| `chats` | `Chats.tsx` | Folder tabs, swipe-to-pin threads, typed bubbles |
| `marketing` | `Marketing.tsx` + `marketing/` | Tabs: Content (board with drag, table, month calendar; each item has its own page), Ads (campaign table, cost per lead and click), Goals (monthly targets vs actual, lead sources), Playbook (one-page brief, quick links), Page & reviews (public page card, reviews + "ask for review", referral reward) |
| `projects` | `ProjectsBoard.tsx` + `ProjectPage.tsx` | Summary strip, status filter + search, project cards (stage, progress, revisions left, team avatars). **New project wizard**: client (pick or create) → basics (type, brief, dates, priority) → scope (deliverables with suggestions, requirements, links, tags) → commitments (revisions, extra revision rate, reply time, support days, channel, check-ins) → quote (line items, GST, discount, totals, payment milestones with presets) → files & team (attach docs, assign members, lead) → review. **Opening a project fills the screen** (`ProjectPage.tsx`, laid out like the client page): menu on the left, a "what needs doing next" card on Overview, and due date + progress ring, money and team on the right. Its sections: overview (status, stage, progress, requirements checklist, commitments), scope, money (hidden for roles without Money), files, team |
| `clients` | `Clients.tsx` + `ClientPage.tsx` + `ClientForm.tsx` | Client cards (portal badge). **Opening a client fills the screen** (`ClientPage.tsx`, no side drawer): a menu on the left (Overview, Projects, Payments, Documents, Chat, Activity, Portal; a strip under the header on phones) with an "Extra work? · Request a payment" card, the section in the middle, and billed / still to come in / client since + contact on the right. Payments and Documents list that client's paper trail. **Add client**: contact (people, industry, source, notes) → business & billing (GSTIN, PAN, address, currency, terms, channel) → portal access (login email, temporary password with show/copy/regenerate, must-change, two-step, permissions, invite by email/WhatsApp/link) → review |
| `profile` | `Profile.tsx` | **My profile**, opened from the profile menu. The user's living avatar: a big stage that reacts (poke it, a mood tester), the 15-character library, "Make it yours" (face, hair, outfit, extras, backdrop, each previewed on your own avatar), names (display name used in the top bar and greeting, headline, avatar name) and behaviour (living on/off, nap time). Saves as you go. Workspace users only |
| `settings` | `Settings.tsx` | Opened from the profile menu (Settings / Plan & billing), not the dock. Three tabs: **Connections** (apps by group: meetings & calendar, messaging, payments, files; connect / manage / disconnect; **automations** that each need one connected app, e.g. Meeting scheduler → Google Calendar), **Plan & billing** (current Quicklee plan, usage meters, UPI autopay method, invoices, Starter / Pro / Agency with monthly or yearly and a confirm modal), **Support** (chat / WhatsApp / email, send a request with a topic, FAQ, status, your requests). Other places open a tab with `intent.set("settings:plan" \| "settings:support" \| "settings:connections")` |
| `team` | `Team.tsx` | Agency owner/admin only. Account switcher, people (edit role, section toggles, project assignment, profile, remove, view as), roles × sections matrix, add member (role defaults, sections, projects) → **Invite** tab with a real `/join/<token>` link (copy, WhatsApp, email, turn off). Members show "Not joined" until they accept |
| `documents` | `FreelancerDocuments.tsx` | Paper-stack filters by type, every doc with its draft→sent→viewed→signed/paid steps, Send / Nudge / copy link, "Latest" activity |
| `money` | `Money.tsx` | Manual vs Automatic, wallet methods, revenue, requests, funds + withdraw |
| `tools` | `Tools.tsx` | 12 document tools (`data/tools.ts`): a plain searchable list. A document tool opens in place: form on the left (for / content with Lee's writer / price / terms), the real `Paper` preview on the right with the style switch above it and Export PDF; it is seeded from the client's records, their project (quote, milestones, deliverables, commitments, links) or an open lead, and saves a draft into the paper trail (`pipe.create`), then opens it in the document viewer to send. Receipt records a payment on an open invoice (`pipe.pay`, receipt issued); Reminder nudges unpaid invoices and unsigned documents by WhatsApp/email (`pipe.nudge`). Three paper styles: Corporate, Executive, Modern (`PDoc.template`; older Classic and Bold papers still render), with the workspace logo and its colour. |

| Sheet (client, on `/client`) | Component | What it shows |
|---|---|---|
| `projects` | `ClientProjects.tsx` + `ProjectFlow.tsx` | **Timeline flow canvas** (dotted board, phase cards joined by curved connectors, Done / In progress / Up next tags, "Working" and "You approve" avatars, toolbar: Ask Arjun, zoom, list view, focus; drag to pan) with a list-view fallback of phase cards and task progress, launch countdown + reminder, deliveries gallery → lightbox with **hold to approve**, revision tokens + change request with status steps |
| `documents` | `ClientDocuments.tsx` | 3D folders, document list, review + e-sign flow |
| `payments` | `ClientPayments.tsx` | Kept short on purpose: the invoice to pay now (amount, due, See the invoice) with **"Pay with" buttons** for the ways the studio picked on that invoice (`payTo`; UPI opens the UPI app on phones and shows a QR with the amount on computers, bank shows details to copy), then "I've paid" (reference + screenshot); other open invoices under "Also to pay"; a Paid card (plan bar + paid invoices opening their receipts); a "Message the studio" button. `PayWith` / `TellPaid` live in `ClientDocView.tsx` and are shared with the invoice page |
| `messages` | `ClientMessages.tsx` | Chat with Arjun: filter tabs, payment / delivery / revision / file cards that open the matching sheet, quick replies, typing + auto reply |

### Landing page (`/`, signed out) and pricing (`/pricing`)

Public marketing pages (no sign-in): `app/home/page.tsx` (`proxy.ts` shows it at `/` to anyone signed out; signed-in people get their workspace there, and can see the page at `/home`; `/landing` and `/waitlist` redirect) → `components/landing/Landing.tsx`; `app/pricing/page.tsx` (plans, `Compare` table, FAQ). Light by default with their own dark theme (scoped to `.ql` in `landing.css`; the app's theme toggle, page gradient and vignette are hidden there). The nav's moon/sun button (`landing/theme.ts`, also on the legal pages) sets `html.ql-night`, kept separate from the app's theme; style dark cases through the `--l-*` tokens or the `night:` variant. Geist only (accent words in headings are a soft second colour, `.ql-accent`). **The brand's Spark → Mint gradient is for the main button only** (`CtaButton`); section visuals may use any colours.

- **Sections** (each a rounded "sheet" that tucks over the next; each shows one real thing the product does, with one short line of words):
  - **Hero** (`Hero.tsx`): a rendered meadow (Three.js, `public/landing/meadow/hero-*`; `heroP-*` on tall screens) in two layers, sky and a cut-out grass hill. The headline stands between them on the crest (`--crest`, measured from the grass alpha), so "Get paid in full." (sky type) sinks behind the hill; Lee sits on the crest and waves once. `.ql-meadow-stage` is sized like object-fit: cover so words and Lee stay in place at any size. Pointer and scroll move the layers by different amounts (sky least, grass most) and the words set behind the hill on scroll; film grain, a light leak and a vignette sit on top; a frosted bar holds the line and the buttons. Night theme grades the art to dusk. The `Nav` uses the dashboard's dock glass with two concentric rims (`.ql-nav-shell` + `.ql-nav-core`), fixed in its own strip at the top: the hero card starts below it (`pt-[72px]`/`80px`), so the nav never covers the art and keeps one look while scrolling (smoked at night). On tall screens (`max-aspect-ratio: 4/5`) the headline breaks into "Get paid" / "in full." (`.ql-meadow-br`) and is sized by height.
  - **Time back** (`Hours.tsx`): a scroll-pinned coverflow of photo cards inside one dark frame; each card is a weekly chore, a big faint figure laid into the photo (`.ql-cine`) and the old way ("Was: …").
  - **Less desk, more grass** (`Anywhere.tsx`, `#anywhere`): four rendered scenes in a bento grid (`public/landing/meadow/card-*`): a keyboard overgrown with moss ("Touch grass."), a door on a hill opening to a sunset (the client portal link), a glass tile with a 4-digit code in the grass (device approval), a paper plane over the meadow (documents). Each card has grain, a scrim, a slow scroll parallax, a clip-path reveal and a cinematic caption in sky type. Words are product facts only.
  - **Your client's side** (`ClientSide.tsx`, `#portal`): five points on the left; a phone on the right shows the real portal screen for the picked one (`public/landing/portal/<light|dark>/<link|work|docs|pay|talk>.webp`, screenshots of `/demo/client` at 390 × 844 and of the `ClientJoin` waiting screen; the set follows the landing theme). Re-capture both themes if a portal screen changes.
  - **Watch it work** (`Showcase.tsx`, see below) · **Money** (`Money.tsx`: eclipse discs for collected / due / late, swipe or tap; example figures) · **Lee** (`LeeSection.tsx`: a scan line that resolves raw rows, plus a copy of the real `AssistantPanel`) · **Security** (`More.tsx` `Trust`: a chromatic lens over sealed text, only the lens shows plain words) · **Pricing** (reads `plans` from `data/settings.ts`; Pro is the grainy blue card) · **FAQ** (data in `faq.ts`) · Footer.
- **SEO:** page metadata with canonical + Open Graph (`SITE_URL` in `lib/site.ts`, override with `NEXT_PUBLIC_SITE_URL`), JSON-LD for the product with its real plan prices and the FAQ (`LandingJsonLd`), `app/sitemap.ts`. One `h1` (the hero).
- **Motion:** scroll-driven sections use framer motion values (no re-render per frame); loops are CSS transforms only and stop under reduced motion. `LoopPause.tsx` marks off-screen sections `ql-off` and landing.css pauses their loops (Lee, scan row, lens, button flare); the hero pauses once covered. Nothing inside the glass nav may loop or repaint (Lee there is `still`; the Start free flare is a compositor rotation), or the nav's backdrop blur flickers.
- **Double borders** follow the app's `.widget` / `.widget-inner`: `.ql-shell` around `.ql-inner` (set `--sh-r` / `--sh-p`). Variants: `.ql-shell-dark`, `.ql-shell-glass`, `.ql-shell-blue` + `.ql-inner-blue` for the recommended plan.
- **Watch it work** (`Showcase.tsx`) shows the real invoice flow with real screens: every frame in `public/landing/watch` is a screenshot of the app itself (`/demo` as Arjun Studio at 1440 × 900 and `/demo/client` as Asha at 390 × 844, dark theme), taken while the flow was actually run: Documents → INV-015 → Copy link → Send invoice; the client opens it, Continue to payment → I've paid → UTR → Send to Arjun Studio; the studio sees "Asha says it's paid" → Confirm; the client sees Paid. Frames crossfade on one 17s clock; two named cursors aim at the recorded centres of the buttons that were pressed (`st()` / `ph()` points). React renders only when a frame changes; cursors, click rings and the step bar move from one requestAnimationFrame loop. To change a screen, run the flow again and replace the frames (and points if a button moved). It floats over a rendered dusk meadow (`public/landing/meadow/watch-dusk*`). Phones zoom in and the camera follows the cursor. Reduced motion shows the paid frames.
- **Legal pages** `/privacy` and `/terms` use `LegalPage` (`Legal.tsx`). They describe how the app works today: when a processor, cookie or data flow changes, update them in the same commit.
- Copy says only what the product does today (no scheduled sends, no online checkout yet, no usage numbers we don't have). Photos are in `public/landing/` (Unsplash License; credits in `Landing.tsx`).

### Founder console (`/admin`)

Quicklee's own view of its customers. Page `app/admin/page.tsx` → `Admin.tsx`; components in `src/components/admin/`; shapes and tested maths in `src/data/admin.ts` (`src/test/admin.test.ts`); server side in `src/server/founder.ts` and `app/actions/founder.ts`; database in `drizzle/0022_founder.sql`.

- **Access:** only accounts in `app.founders` (add one with `node scripts/add-founder.mjs <email>`). Signed out → `/login`; anyone else gets "not found". Every founder database function checks it again. The profile menu shows "Founder console" to founders only.
- **What it may show:** studio, owner name and email, counts, money totals and support requests. Never client names, documents or messages (the privacy page says so).
- **Sections:** Pulse, `workspaces` (health score from the last 30 days), `growth` (sign-ups per week, activation funnel), `requests` ("Feature idea" requests with a stage), `queries` (support inbox: replies, internal notes, resolve). `revenue`, `payments` and `system` are empty states until billing and monitoring exist.
- **Active days** come from `app.activity`, filled by `portalData()` from when 0022 was applied.
- **Support:** requests are `app.records` (bucket `tickets`); replies, notes and our status are in `app.support_messages` / `app.support_state`. The sender reads and answers them in Settings → Support (`app/actions/support.ts`).

Old URLs (`/leads`, `/chats`, `/clients`, `/money`, `/tools`, `/client/documents`, `/client/payments`) redirect to the matching sheet.
`app/layout.tsx` renders the single app loader. Both portal pages render the **Notch** (top ticker; it has a feed per page and per sheet).

## Brand

The product is **Quicklee**; its mascot is **Lee**, a pixel squirrel (concept: `BRAND.md`, product rules: `DESIGN_SYSTEM.md` §18). `src/components/brand/Brand.tsx` has `Lee` (nine moods: idle, hello, dash, thinking, searching, done, celebrate, snoozing, oops), `Wordmark` and `Lockup`. Lee appears in the boot loader (dash), Coming soon, the sign-in lockup, the quick dock and the assistant. Logo files, favicon and app icon are in `public/brand/` and `public/favicon.ico`. The repo, Vercel project and localStorage keys still say "verdant"; keep the keys so saved sessions survive.

## Components (`src/components/portal/`)

- `Sheet.tsx` — `SheetProvider` (URL-synced), `SheetScene` (page recedes), the sheet panel (CSS slide, drag to dismiss), `useSheet()`, `haptic()`. Sheet content is wrapped in `.ui-scale` (fluid type and spacing for big screens, max width 1760px).
- `Skeleton.tsx` — a loading skeleton per section + `SectionBoundary` (retry card if a section fails).
- `Shell.tsx` — freelancer side menu (`Sidebar`), phone tab bar (4 favourites + "More" app grid), TopPill, NotifBell.
- `ClientShell.tsx` — client side menu (`ClientSidebar`) / tab bar / TopPill.
- `TopMenus.tsx` — search (⌘K, results jump to sheets), "+ New" menu, notifications "Latest" panel with paper/photo thumbnails, profile menu with big LOG OUT (with `profile`: the user's avatar, an Active/Away badge and "My profile" → the profile sheet). `Pop.tsx` = dropdown on desktop, bottom action sheet on phones.
- **Top bar everywhere:** `SheetProvider` takes a `toolbar`; both pages pass their top pill, so search, New, the bell and the profile button also sit in every sheet's header. Only the visible copy owns ⌘K.
- **Living avatars** (`src/components/avatar/`, spec: `.claude/skills/avatars/SKILL.md`, DESIGN_SYSTEM.md §20) — `Avatar` (3D clay SVG character, part by part, parallax toward the pointer, moods), `parts.tsx` (hair, hats, outfits, glasses, facial hair), `engine.ts` (mood engine: nap when idle or the tab is hidden, typing, `pay`/`search` contexts, pulses; gaze loop), `MyAvatar`. Data and pure rules in `src/data/avatars.ts` (tested in `src/test/avatars.test.ts`); profile store in `src/lib/profile.ts`. Workspace users only: the client portal keeps the letter badge.
- `SideNav.tsx` + `AppFrame.tsx` + `frame.css` — the portals' tablet and desktop frame: labelled side menu (icons only below 1280px) and one rounded panel.
- `ThemeToggle.tsx` — the light/dark switch fixed in the top-left corner (rendered once in `app/layout.tsx`); `src/lib/theme.ts` holds the theme state, storage, no-flash boot script and the circular View Transition reveal. Dark palette lives in the `.dark` block at the end of `styles.css`.
- `Widgets.tsx` — Apple-style widget kit: `Widget`, `SectionHead`, `SlideToAct`, `HoldButton`, `Switch`, `Toast`, `WeekCalendar`, `EventRow`.
- `HomeSections.tsx` — `Hero` (large off-centre greeting, vertical date on wide screens), `SecLabel` (numbered section label), `StatGrid`, `ActionStack` (a list: each row has Later + one action), `Notifications`, `Projects` (cards with an ensō progress ring). `ClientSections.tsx` — `Hello`, `CurrentProject`, `AmountDue`, `SharedFiles`.
- `Workspace.tsx` — `MemberAvatar`, `AvatarStack`, `useAccess()`, `useMyProjects()`, `SectionGuard`, `ViewingAsBanner`, `AccountSwitcher` (swipeable cover-flow of teammates). `Gate.tsx` — sign-in gate for the two pages. `Forms.tsx` — modal / stepper / field kit for big forms. `components/auth/Auth.tsx` — sign-in screen shell and inputs.
- `Gifts.tsx` — gift objects for the client portal (wrapped `GiftBox`, `Envelope`, `WaxSeal`, `Confetti`, `Halftone`, `Celebrate` for approvals/payments); spec in DESIGN_SYSTEM.md §17. `WelcomeKit.tsx` — the client's 7-page welcome kit (parcel → letter → at a glance → steps → documents → promises → ready), `ClientWelcome` (mounted lazily on `/client`), and `WelcomeKitPanel` (the freelancer writes the note, signs it, picks the wrap and previews it in Clients → Portal / Add client → Portal access). `Moments.tsx` — the overview's gift shelf. State: `src/lib/welcome.ts` (`welcomeStore` per client: kit page, finished, unwrapped moments; `kitUi` opens the kit from the hero pill or the profile menu). Data and helpers: `src/data/welcome.ts`, tested in `src/test/welcome.test.ts`.
- `Tour.tsx` — first-visit product tour: on a page or sheet's first visit an ask card (Lee, "Want a quick tour?", Not now / Show me), then a dimmed spotlight walkthrough with a tip card (step count, Back / Next / Done, Skip, Esc, arrow keys). Tours and steps: `src/data/tours.ts` (Home, Leads, Projects, Money; client Overview and Payments); steps point at `data-tour="…"` elements. Seen state per person in `src/lib/tour.ts` (localStorage, `verdant-tours:v1`). The profile menu's "Take the tour" replays the one for where you are. On `/client` it waits until the welcome kit has been opened. Tested in `src/test/tours.test.ts`.
- `QuickDock.tsx` (**Meetings** (freelancer only, `Meetings.tsx`: schedule with a client: who, title, date, time, length, where, optional notes, with clash and past-time checks; **Today** (opens first when something is booked today: a big clock, what's live or next, and an hour grid of today's meetings in per-client colours with a NOW line, laid out by `dayGrid`); Upcoming grouped by day with countdown, Join, Mark held, Cancel; History grouped by month with status tags, a client filter and "what was agreed" notes; video modes ask you to connect Meet/Zoom in Settings), **Request payment** (`QuickPayRequest.tsx`, for anyone who can send invoices: bill extra work on a running project in one form: client, what it's for with suggestions, amount, GST on/off, due, which ways to pay; it makes and sends an invoice labelled "Payment request" (`tool: "request"`) straight into the client's portal, with Undo; also opened from a client's page via `quickPay.open(clientId)`), to-do, calculator with a **GST** mode (two stacked amounts with a swap button: add GST to a price or take it out, rate 5/12/18/28%, CGST + SGST or IGST split, copy the result; maths in `data/gst.ts`), and **Lee**, the AI assistant; closes on outside tap / Escape), `AssistantPanel.tsx` (Lee: model picker Lee Quick / Lee Deep, new chat, expand; Lee acts out each state: hello when empty, dash or thinking with a rotating status verb and timer while working, the answer's mood when it lands, celebrate when you act on a card, a nap after 60s idle; timeline + action cards, capsule composer; sample replies, moods, verbs and tips from `data/assistant.ts`, freelancer or client via `audience`), `Notch.tsx` (hidden until opened), `useCountUp.ts`.

- **Paper trail (lead → proposal → sign → onboarding pack → invoice → pay → receipt).** Model and pure rules: `src/data/pipeline.ts` (leads, proposals, contracts, NDAs, invoices, receipts, payments; `signDoc` on a proposal wins the lead and drafts a contract + 50% advance invoice; `payDoc` records the payment and writes a receipt; `nextActions` = Lee's to-do list; `clientAction` = sign / pay / waiting / done / read; invoices and receipts never need a signature). Tested in `src/test/pipeline.test.ts`. Store and actions: `src/lib/pipeline-store.ts` (`pipe.*`, `runAction` with undo, `docOpener`, `leadOpener`, `toast`). It is a *shared* store (`persisted(…, { shared: true })` + `shareScope`): on `/demo` the studio and `/demo/client` see the same documents, live across tabs. Demo seed: `src/data/demo/pipeline.ts`. UI: `DocPaper.tsx` (the paper document viewer for both sides; its side panel opens with `DocSummary` (amount or title, a status chip, From studio → To client) and `DocTrack` (a progress rail: dates on the left, filled up to the current step, dashed ahead: created → sent → opened → paid / signed; the full log is under "All activity"); edit lines, send by email/WhatsApp/link, remind, record payment, sign with typed name + code, ask for changes, pay, print/PDF; `DocHost` + `GlobalToast` are mounted by the Notch), `FreelancerDocuments.tsx` (tiles, Lee bar, rows, `NewDoc`), `ClientDocuments.tsx`, `Leads.tsx` → `NextStep` (Lee follow-up, draft proposal, onboarding pack, set up client & project via `projectPrefill.ts`), `Money.tsx` / `ClientPayments.tsx` (invoices, payments, receipts, CSV statements via `src/lib/download.ts`). The Notch, the Home "Needs your action" list, the Home money tiles and the phone "+" quick actions (`Shell.tsx` → `QuickActions`) all read `nextActions`/`money`, so their numbers agree. `Pager` (Widgets.tsx) pages long lists.

## Data (`src/data/`) — all sample data, typed

`team.ts` (roles, sections, members), `projects.ts` (full project records + `quoteTotals`, `milestoneAmounts`, `toCard`), `home.ts`, `leads.ts` (+ `nextStage`, `prevStage`, `pipelineValue`), `chats.ts`, `clients.ts`, `client.ts`, `documents.ts`, `money.ts`, `tools.ts`,
`meetings.ts` (+ `splitMeetings`, `effectiveStatus`, `validateDraft`, `dayLabel`, `countdown`), `settings.ts` (integrations, automations + `automationLive`, plans + `withGst`, `yearlySaving`, support tickets and FAQ), `clientPayments.ts` (+ `gstSplit`, `planSummary`, `markPaid`), `clientProjects.ts` (+ `phaseProgress`; phases carry `headline` and `owner`), `src/lib/flow.ts` (timeline layout + pan clamp, tested), `clientMessages.ts`, `marketing.ts` (+ content stages, ads, goals, playbook; `sourceStats`, `monthActual`, `costPer`), `freelancerDocs.ts` (+ `docSteps`, `stageIndex`, `waitingOnClient`), `activity.ts` (bell feeds, search index + `searchItems`).
Pure helpers are tested in `src/test/`. These shapes are meant to become the database schema later.

## Design system (`src/styles.css`)

White/soft-grey glass with green primary (oklch). Key custom utilities:
`glass`, `glass-thin`, `gloss-btn`, `capsule`, `capsule-done`, `ink-ball`, `metal`, `stat-card` + `stat-{mint,lime,peach,rose}`,
`tool-spell` (stage, `tool-paper`, sparkles) + `tc-{green,sky,peach,lilac,rose,lime}`, `leather`, `money-tile`, `tag-*`, `folder-back-*`/`folder-front-*`, `notif-badge`, `notch`, `bg-success`, `bg-progress`, `input-capsule`,
and for the widget look: `widget` / `widget-inner` (double-rim cards), `paper-thumb`, `receipt-edge` (torn paper), `slide-track`, `shimmer-text`.
Fluid scale for home pages: `t-xs` … `t-hero`, `gap-g`, `gap-s`, `p-pad` (sizes grow from 1440px to 2560px wide). `pop-glass` = frosted popover surface; `sec-label`, `tategaki`, `enso-*` = the Japanese-inspired touches.
Font: SF Pro Display stack with Geist fallback. Text selection and pinch-zoom are disabled globally.

## Project rules (from AGENTS.md)

- Only `/` and `/client` are pages; new sections are sheets in `sheets.tsx`.
- Fixed-position UI inside a sheet or the top pill must be portalled to `document.body`.
- Page wrappers use `overflow-x-clip` (not hidden) so the sticky top bar works.
- Don't force-push or rewrite history on `main`.
- Don't hand-edit generated files, `supabase/migrations/`, or secrets.

## Known gaps / next steps

1. Clients reach their portal through a shared link at `/c/<token>`: the studio allows each device (4-digit code), then `/portal` shows their live project, stages, must-haves and, with the payments permission, the payment plan (see CLAUDE.md → Client portal links). Messages are live both ways (see CLAUDE.md → Messages). Files, documents and paying online in that portal are not wired yet; next in that order: documents, files on Cloudflare R2, online payment through each freelancer's own Razorpay account. Email or SMS self-verification for clients (instead of waiting for approval) needs a mail/SMS provider.
1b. Projects, clients and members are on Neon with RLS (`src/db`, `src/server`, `drizzle/`). Teammates sign in through invite links (`/join/<token>`, see CLAUDE.md → Teammates sign in). Chats are on Neon too (`messages`). Still to move: documents, money, meetings and settings; file uploads (`projects.files` holds names only). Invites are sent by copying the link (no mail provider yet).
2. Payments, e-sign codes, reminders, review requests, invites, "send to client" and downloads are simulated in local state. The client portal still shows Asha's sample data for any client login.
3. The profile (avatar, display name) is saved in this browser only. Connections, plan changes, invoices and support requests in Settings are simulated (local stores in `src/lib/session.ts`); real OAuth, billing and a helpdesk come with the backend.
4. The paper trail (documents, invoices, payments, leads) runs in browser storage; signing codes, payment checkout, email/WhatsApp sending and PDFs are stand-ins until the backend and providers are wired.

## About this guide

Updated 30 Nov 2026 for the two-page + sheets layout.
