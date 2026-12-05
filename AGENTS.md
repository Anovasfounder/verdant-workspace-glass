<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- This project holds the Freelancer Portal (`/`) and the Client Portal (`/client`). Keep shared data shapes in `src/data/` typed and portable for later merging.
- **Only two real pages: `/` (freelancer Home) and `/client` (client Overview).** Every other section is a *sheet* that slides up over its home page (App Store style), registered in `src/components/portal/sheets.tsx` and opened with `useSheet().open(id)`. The open sheet is the `?sheet=` search param, so links, refresh and Back work. Don't add new page routes for sections; add a sheet. **Exception:** the auth screens `/login` and `/signup` are real routes (no Dock, no Notch).
- **Accounts and roles (front-end only, dummy data):** `src/lib/session.ts` holds the signed-in session (freelancer / agency / client) and the workspace stores (`membersStore`, `projectsStore`, `clientsStore`), saved in localStorage via `persisted()` from `src/lib/store.ts`. `Gate` (`components/portal/Gate.tsx`) sends signed-out visitors to `/login`. Role rules are pure helpers in `src/lib/access.ts` (`canSee`, `visibleProjects`), roles and sections in `src/data/team.ts`; tested in `src/test/access.test.ts` and `session.test.ts`. Every workspace sheet is wrapped in `SectionGuard` (in `sheets.tsx`), and the Dock / tab bar / + New menu / Home stats only show what the current viewer may open. An agency owner or admin can **view as** a teammate (`viewAs`, `AccountSwitcher`, `ViewingAsBanner` in `components/portal/Workspace.tsx`). When a backend arrives, swap the stores for API calls and keep the helpers.
- **Big forms** (New project, Add client, Invite member) use the Tally-style kit in `components/portal/Forms.tsx`: `Modal`, `StepRail`, `StepBody`, `Question`, `Label`, `Chips`, `Options`, `QuickPicks`, `Slider`/`TermsSlider`, `ToggleRow`, `Panel`, `fieldCls`/`areaCls`, `InkBtn`/`GhostBtn`. One or two questions per step, solid 10px-radius fields, no pill inputs (DESIGN_SYSTEM.md §11). `intent.set("new-project")` before opening a sheet makes it open its form on arrival.
- Old section URLs (`/leads`, `/chats`, `/clients`, `/money`, `/tools`, `/client/documents`, `/client/payments`) are redirect-only routes to `?sheet=`. Keep them so old links work.
- One app-wide loader lives in `__root.tsx` (`.boot-loader`, CSS-only). Don't add per-page loaders.
- Freelancer shell (desktop Dock, phone tab bar with "More" grid, top pill) is `Shell.tsx`; client shell is `ClientShell.tsx`. Both desktop navs are the shared macOS-style `Dock` (`Dock.tsx`, spec in DESIGN_SYSTEM.md §10). Nav items open sheets via `useSheet`. Top-pill menus (search, + New, notifications, profile) are in `TopMenus.tsx`; `Pop.tsx` is the popover (dropdown on desktop, bottom action sheet on phones).
- New screens use the Apple-style widget kit in `Widgets.tsx` (`Widget`, the container-in-container parts `Groove`/`NestSlot`/`ActionPill`/`CountTile`/`ThumbStack` on a `nest-card` (DESIGN_SYSTEM.md §7b), `SlideToAct`, `HoldButton`, `Switch`, `Toast`, `WeekCalendar`, `EventRow`) and `haptic()` from `Sheet.tsx` for interactions.
- Anything `position: fixed` inside a sheet or the top pill must be portalled to `document.body` (the sheet panel and glass pill create containing blocks).
- Page wrappers use overflow-x-clip (not hidden) so the sticky top bar works. The sticky top pill sits below the notch (`.sticky-top` top: 80px).
- Lead stage rules (`nextStage`, `pipelineValue`) live in `src/data/leads.ts` with tests in `src/test/leads.test.ts`; other pure helpers are tested in `src/test/*.test.ts`.
- **Performance rules** (transitions must stay smooth on phones): animate only `transform`/`opacity`; looping animations are CSS classes (`anim-pulse`, `anim-bell`, `anim-float`, `anim-nudge`, `anim-dot`, `anim-wiggle` in `styles.css`), never framer `repeat: Infinity`; animated numbers use `<CountUp>` (writes to the DOM, no re-render per frame), not `useCountUp`; sheet open/close/drag is CSS in `Sheet.tsx` + `styles.css` and blur is paused behind open sheets; new sheets are lazy-loaded in `sheets.tsx` with a `preload`. List and grid items use `layout="position"` (never plain `layout` or `layoutId` on cards: they stretch while a sheet opens or a list re-filters); bars and progress fills get their final `width`/`height` in `style` and grow with `scaleX`/`scaleY` from 0, never animate `width`/`height`.
- Every sheet has a skeleton in `Skeleton.tsx` shaped like its layout (add one when you add a sheet; `skeleton` on the SheetDef picks it). Sheet content mounts after the slide-in, inside `SectionBoundary` (a crash shows a retry card instead of breaking the app).
- Blur (`backdrop-filter`) only on fixed chrome (`.fixed.glass`, `.sticky-top .glass`); never on scrolling cards — it causes scroll lag and half-drawn tiles. Looping decorations behind an open sheet are paused by CSS.
    
- **`DESIGN_SYSTEM.md` is the UI spec.** Every new or changed component follows its type roles (`type-*`), 4px spacing grid, radius scale, control sizes (S 32 / M 40 / L 44 / XL 52), card, list, chat and overlay anatomy, and the ship checklist at the end. Keep the look (palette, glass, gloss) as it is; the spec governs size, weight, spacing and alignment.
- **Home pages scale with the screen.** Use the fluid scale in `styles.css` (`t-xs`/`t-sm`/`t-md`/`t-lg`/`t-num`/`t-hero`, `gap-g`, `gap-s`, `p-pad`) instead of fixed `text-[13px]`-style sizes, so 27"/32" displays get larger type and more space. Layout follows the Zen principles: an off-centre `Hero` (no card), numbered `SecLabel` sections, 7/5 asymmetric splits, generous space between sections.
- **Section pages scale too.** Sheet content sits inside `.ui-scale` (Sheet.tsx), which gives `text-[Npx]` a readable floor and fluid growth and stretches `--spacing` on big screens, so plain Tailwind sizes are fine inside sections. Every section opens with `SectionHead` (eyebrow, title, one-line `sub`, controls on the `right`); don't hand-roll page headers. Full-height views (Chats, client Messages) size to `100dvh` minus the header so the page never scrolls the header away; on phones hide the header while a thread is open and keep the composer above the dock. Grids with a single mobile column use `grid-cols-[minmax(0,1fr)]` so scrolling strips can't widen the page.
- Popovers (`Pop.tsx`) are portalled to `<body>`, fixed, frosted (`pop-glass`) and close on outside tap, Escape and sheet changes. Floating panels (QuickDock) close the same way. Don't put popovers back inside the top pill.
- Every dialog, drawer or lightbox opened from inside a sheet goes in `<Layer onClose>` (Widgets.tsx): it portals to `<body>` at z-[85] and Escape closes only that layer. Use `modal-scrim` for the backdrop and `modal-card` for the surface. Never render a `fixed inset-0` overlay directly inside a sheet — the sheet panel's transform clips it into a box.
- **Nested corners must be concentric.** When a rounded thing sits inside a rounded container (button in a card, inner card in a `widget` shell, image in a tile, a toggle's thumb in its track), its corners must share the container's centre of curvature, or the gap looks thick at the corners and thin on the sides. Don't eyeball it, and don't stop at "subtract the padding":
  1. **Measure the real gap**: the distance from the outer edge to the inner edge, i.e. padding plus any border or ring. Use the gap at the corner the two elements share.
  2. **Inner radius = outer radius − gap.** Examples: `widget` is 34px with 8px padding, so `widget-inner` is 26px; a 22px card with 12px padding gives a 10px inner element; a 24px modal with 16px padding gives an 8px input.
  3. **Then check that it still works, and fix the inputs when it doesn't:**
     - *Roomy padding* (the gap is close to or larger than the outer radius, so the result is under ~6px): the shapes no longer read as nested. Give the inner element its own normal radius from the scale (10–16px) and don't force a sharp corner.
     - *Fixed inner shape* (a pill button `rounded-full`, an avatar, a circular icon button): its radius is set by its own height (h/2). Work backwards and size the outer radius as inner radius + gap, or change the padding to outer − inner. A pill in a corner never gets less padding than that.
     - *Tight padding* (gap ≤ 6px, e.g. segmented controls, the toggle's thumb, chips in a capsule): subtraction is exact here; keep it.
     - Never let a radius exceed half the element's height.
  - In code, tie the numbers together so they stay concentric when padding changes, including the `.ui-scale` fluid spacing on big screens: `rounded-[calc(var(--r-outer)-var(--gap))]` or a matching pair, never two unrelated hard-coded values. When you change a container's radius or padding, update the radii nested inside it in the same edit.
- **Light and dark theme.** Every component must work in both (`DESIGN_SYSTEM.md` §16). Use the theme tokens (`bg-surface`, `bg-surface-2`, `bg-pane`, `bg-skeleton`, `var(--hairline)`, shadcn tokens) instead of `bg-white` or fixed `oklch` greys; give any new light-only utility a `.dark` counterpart in `styles.css`. The toggle is `ThemeToggle.tsx` (top-left), the state is `lib/theme.ts`.
- Pill/badge text must contrast with its fill: `capsule-done` already has green text, so never add `text-primary-foreground` (white) to it.
