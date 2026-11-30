# Verdant Workspace Glass — Project Guide

Lovable project: **Verdant Workspace Glass** (Delta's Lovable workspace)
- Editor: https://lovable.dev/projects/589c943c-5ce4-4b47-a1ea-54d7a60ca069
- Preview: https://id-preview--589c943c-5ce4-4b47-a1ea-54d7a60ca069.lovable.app
- Snapshot commit: `a78b64e257321e7731e0c80b45c3540feab602a8` (pulled 30 Nov 2026)

## What it is

A **Freelancer Portal** (plus a client-facing portal at `/client`) for Indian freelancers:
manage leads → clients → documents → money, from first hello to getting paid.

North star: *Freelancers get paid in full for the client work they deliver.*
Metric: client invoices marked paid each week.

**Current state: frontend only.** Every page runs on typed sample data in `src/data/`.
No backend, no auth, no database yet. Buttons like "Send reminder", "Pay", "Send to client"
only change local React state.

## Stack

- TanStack Start (React 19, SSR, file-based routing) + Vite 8, deployed by Lovable (Cloudflare worker via nitro)
- Tailwind CSS v4 (config lives in `src/styles.css`, no tailwind.config.js)
- framer-motion for all animation, lucide-react for icons
- shadcn/ui components exist in `src/components/ui/` but **none are used** — the app uses its own glass design system
- Vitest + Testing Library for tests
- Package manager: bun (`bun.lock`), npm also works

## Routes (`src/routes/`)

| URL | File | Side | What it shows |
|---|---|---|---|
| `/` | `index.tsx` | Freelancer | Home: greeting card, 4 stat tiles with sparklines, "Needs your action" stacked cards, swipeable notifications, active projects |
| `/leads` | `leads.tsx` | Freelancer | Pipeline value + bar chart, lead sources filter, quality stack (hot/warm/cold), 4-column kanban (New → Contacted → Proposal → Won) with swipe-to-move, add-lead and lead-detail sheets |
| `/chats` | `chats.tsx` | Freelancer | Folder tabs (All / Chat / Revisions / Updates / Payments), swipe-to-pin threads, typed message bubbles (revision rounds, update pills, payment cards) |
| `/clients` | `clients.tsx` | Freelancer | Insight banner, client cards (billed, contacts, project progress), profile drawer (Overview flow-map / Chat / Updates timeline), add-client form |
| `/money` | `money.tsx` | Freelancer | Manual vs Automatic mode toggle; leather-wallet payment methods; revenue chart; pending requests with remind; available funds + withdraw flow; payment & withdrawal history |
| `/tools` | `tools.tsx` | Freelancer | 12 document generators (proposal, contract, invoice, NDA…); 5-step wizard (Design → Overview → Client → Project → Details) → fake generation → preview → download as HTML / "send to client" |
| `/client` | `client.tsx` | Client | Client overview: stats, AI summary, action stack, updates, current project with milestones + revision request, amount due with pay button, shared files |
| `/client/documents` | `client_.documents.tsx` | Client | 3D folder tiles, filterable document list, review sheet with agree + name + 6-digit code e-sign flow |
| `/client/payments` | `client_.payments.tsx` | Client | Open payment request (freelancer note, GST breakdown, pay / invoice / ask), payment plan with instalments, pay sheet (UPI / card / net banking / bank transfer with copyable details), payment history with receipts, trust strip |

`__root.tsx` wraps every page and renders the **Notch** (dynamic-island ticker at the top, per-page lines).
`routeTree.gen.ts` is auto-generated — never edit by hand.

## Components (`src/components/portal/`)

- `Shell.tsx` — freelancer Sidebar (expandable), MobileBar (bottom pill on phones), TopPill (search / + New / bell / profile), NotifBell, Mascot. Nav links live in the `hrefs` map — add a route there to make a nav item clickable. "Marketing" and "Documents" are still "coming soon".
- `ClientShell.tsx` — client-side Sidebar/MobileBar/TopPill + an `AIAssistant` chat (canned answers from `data/client.ts`). Overview, Documents and Payments are routable.
- `QuickDock.tsx` — floating right-side dock: To-do (saved to localStorage), Calculator (with 18% GST button), AI (coming soon).
- `Notch.tsx` — rotating top ticker; feeds are hardcoded per path.
- `HomeSections.tsx` — StatGrid, GoalCard, ActionStack, Notifications, Projects (also reused by the client page). Exports `rise()` animation helper.
- `ClientSections.tsx` — Hello, CurrentProject (milestones + revision sheet), AmountDue, SharedFiles, AIInsight, Donut.
- `Leads.tsx`, `Chats.tsx`, `Clients.tsx`, `ClientDocuments.tsx`, `ClientPayments.tsx`, `Money.tsx`, `Tools.tsx` — one full page each.
- `useCountUp.ts` — animated number hook + `inr()` Indian number formatter.

## Data (`src/data/`) — all sample data, typed

`home.ts` (stats, actions, notices, projects), `leads.ts` (+ pure functions `nextStage`, `prevStage`, `pipelineValue`, tested in `src/test/leads.test.ts`), `chats.ts`, `clients.ts`, `client.ts` (client-portal data + AI canned answers), `clientPayments.ts` (client's payment request, plan, history + pure `gstSplit`, `planSummary`, `markPaid`, tested in `src/test/clientPayments.test.ts`), `documents.ts`, `money.ts`, `tools.ts`.
These shapes are meant to become the database schema later.

## Design system (`src/styles.css`)

White/soft-grey glass with green primary (oklch). Key custom utilities:
`glass`, `glass-thin`, `gloss-btn`, `capsule`, `capsule-done`, `ink-ball`, `metal`, `stat-card` + `stat-{mint,lime,peach,rose}`,
`tool-card` + `tc-{green,sky,peach,lilac,rose,lime}`, `leather`, `money-tile`, `tag-*`, `folder-back-*`/`folder-front-*`, `notif-badge`, `notch`, `bg-success`, `bg-progress`, `input-capsule`.
Font: SF Pro Display stack with Geist fallback. Text selection and pinch-zoom are disabled globally.

## Project rules (from AGENTS.md)

- Keep `/` (freelancer Home) untouched when working on client screens.
- Client sub-pages use flat routes like `client_.documents.tsx` so `/client` stays a leaf.
- Page wrappers use `overflow-x-clip` (not hidden) so the sticky top bar works.
- Don't force-push or rewrite history on the Lovable-connected branch.
- Don't hand-edit generated files, `supabase/migrations/`, or secrets.

## Known gaps / next steps

1. No backend: enable Lovable Cloud (Supabase) and turn `src/data/*` shapes into tables + auth (freelancer vs client roles).
2. Sidebar items "Marketing" and "Documents" (freelancer) and "Projects/Messages" (client) have no pages.
3. Search, "+ New", notifications bell and profile buttons do nothing yet.
4. Payments, e-sign codes, reminders and "send to client" are simulated.
5. Notch feeds are hardcoded and some numbers don't match the page data (e.g. Home says ₹87,900 collected, stat tile says ₹42,000).
6. `src/components/portal/ClientShell.tsx` imports `Bell` unused; `Money.tsx` imports `useEffect` unused (harmless).

## About this guide

Snapshot pulled from Lovable on 30 Nov 2026; Vercel hosting added the same day (see CLAUDE.md).
