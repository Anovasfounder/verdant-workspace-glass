# Quicklee design system

The rules every component follows, existing and future. Read this before building or changing UI.
The look (palette, glass, gloss, leather, widgets) stays as it is; this file fixes **size, weight,
spacing, alignment and rhythm**, so every screen reads as one calm, professional product on a
13" laptop and on a 32" display.

Tokens live in `src/styles.css` ("Design system tokens" and "Fluid scale"). All sizes below are
**what you see at 1440px wide**. Everything grows smoothly to about 1.2× by 2560px. Never add
breakpoint-by-breakpoint font sizes to fake this.

---

## 1. Principles

1. **One job per screen area.** Each card answers one question. If a card needs two headers, split it.
2. **Fewer, larger things (Kanso).** Prefer one strong number or title over five small labels.
3. **Space carries meaning.** Closer means related. Spacing between groups is always larger than spacing inside a group (at least 1.5×).
4. **Align to edges, not to centres.** Text starts on the same left line down the card. Centre only hero numbers, empty states and system notices.
5. **Calm by default.** Colour, motion and weight are for status and the primary action. Everything else is neutral.
6. **Readable first.** Nothing under 11px. Body copy 15px. Muted text still passes 4.5:1 contrast.

---

## 2. Typography

### One family

**Geist, everywhere**: the workspace, the client portal, the founder console, the landing page, the legal pages, links, buttons and headings (`--font-sans` in `styles.css`; loaded in `app/layout.tsx`). It is set first on every device, so Apple devices don't fall back to SF Pro.

- No serif, script or monospace in the interface. Emphasis in a heading is a second colour (the landing's `.ql-accent`), never a second typeface.
- Numbers, codes and amounts use tabular figures (`tabular-nums` or `[font-feature-settings:'tnum']`), not `font-mono`.
- The only exceptions are the document templates and signatures in `paper.css` (`.doc-serif`, `.doc-script`): they are the client's printed paper, not the interface.

### Type roles

Use the role class. Don't pick a px size.

| Role | Class | Size @1440 → 2560 | Line height | Weight | Use for |
|---|---|---|---|---|---|
| Display | `t-hero` | 30 → 58 | 1.04 | 600 | Home greeting only |
| Title 1 | `type-title-1` | 28 → 50 | 1.05 | 600, −0.03em | Page/section title (`SectionHead`) |
| Title 2 | `type-title-2` | 20 → 28 | 1.2 | 600, −0.02em | Modal titles, big card titles |
| Headline | `type-headline` | 16 → 20 | 1.3 | 600, −0.01em | Card titles, chat header name |
| Body | `type-body` | 15 → 18 | 1.5 | 400 | Messages, paragraphs, descriptions |
| Callout | `type-callout` | 14 → 17 | 1.4 | 500 | List-row titles, button labels (L) |
| Subhead | `type-subhead` | 13 → 15.5 | 1.4 | 400 | Secondary lines, inputs, button labels (M) |
| Footnote | `type-footnote` | 12 → 14 | 1.35 | 400/500 | Meta, timestamps, tags, chip labels |
| Caption | `type-caption` | 11 → 13 | 1.3 | 500, +0.1em, UPPERCASE | Eyebrows, column labels |
| Number | `t-num` / `display-num` | 26 → 44 | 1 | 600 | Money and stat figures (tabular) |

- **Weights:** only 400, 500 and 600. 700 is allowed only for one-character marks (like `#2`). Never use weight alone to show status; pair it with colour or an icon.
- **Colour:** primary text `text-foreground`; secondary `text-muted-foreground`; tertiary is `text-muted-foreground` at no less than 80% opacity. Never put grey text on a tinted fill.
- **Numbers:** money and counts use tabular figures (`display-num` or `[font-feature-settings:'tnum']`), so columns line up.
- **Line length:** paragraphs 45–75 characters (`max-w-[68ch]`), headers up to `88ch`.
- **Truncation:** single-line names and previews `truncate`. Never truncate the main message or the amount.
- **Inside sections (`.ui-scale`)**, legacy `text-[13px]` style classes still work: they render about 1px larger (13 → 14) and grow fluidly. New code uses the roles, and when you convert a legacy size, go one role up so nothing shrinks: 10.5–11 → footnote, 12–12.5 → subhead, 13–13.5 → callout, 14 → body, 15–16 → headline. Don't use half sizes (12.5, 13.5) in new code.
- **`bg-background` is the grey page colour, not white.** Cards, bubbles, rows and bars that should read as white use `bg-white` (or `widget-inner`).

---

## 3. Spacing

A 4px grid. In Tailwind units (1 = 4px, scaled fluidly inside sections):

| Token | px | Tailwind | Use |
|---|---|---|---|
| 3xs | 2 | `0.5` | Hairline nudges only |
| 2xs | 4 | `1` | Between consecutive bubbles of one sender; icon to badge |
| xs | 6 | `1.5` | Icon to label inside a small control |
| sm | 8 | `2` | Icon to label in M/L controls; between list rows; between chips |
| md | 12 | `3` | Avatar to text; label to value; inside compact tiles |
| lg | 16 | `4` | Card header to content; between blocks in a card (`gap-in`) |
| xl | 20 | `5` | Card padding (default) |
| 2xl | 24 | `6` | Modal padding; between sender groups in chat |
| 3xl | 32 | `8` | Between card groups when not using `gap-g` |
| section | 40 → 80 | `gap-s` / `--section` | Between page sections |

Fluid spacing tokens:

- `p-pad` (18 → 34): hero cards and home tiles.
- `p-pad-sm` (14 → 22): compact cards, rows and bubbles.
- `gap-g` (14 → 28): between cards in a grid.
- `gap-in` (10 → 18): between blocks inside a card.

**Rhythm rule:** the space inside a group must be smaller than the space between groups. Typical
ladder: row items 8, blocks in a card 16, cards 20 (`gap-g`), sections 40+.

**Overflow and clipping:** a scroll container clips both axes. Any horizontal scroller (carousels,
chip rows, tab strips) gets at least `py-2` inside it, with `-my-2` outside if needed, so lifts,
hover offsets and shadows aren't cut. Swipe rows clip only the x-axis (`overflow-x-clip`).
Content that bleeds to a card edge (`-mx-5 px-5`) keeps the card's padding as its scroll padding
(`scroll-px-5`), so the first item lines up with the card title.

---

## 4. Shape (radius)

| Radius | Use |
|---|---|
| 8 | Tiny inner bits: skeleton bars, mini thumbnails |
| 10 | Form fields, form buttons and choice chips (`Forms.tsx`) |
| 12 | Inputs and thumbs nested with a 12–16px gap |
| 16 | Inner tiles, menu rows |
| 20 | List rows, small cards |
| 22 | Chat bubbles and message cards (6px "tail" corner on the sender side) |
| 26 | `widget-inner` |
| 28–30 | Standalone cards, panels, popovers |
| 34 | `widget` shell, modals, phone sheets |
| full | Buttons, chips, pills, badges, avatars, segmented controls |

**Nested corners must be concentric:** inner radius = outer radius − gap, with the fixes for roomy
padding and fixed shapes described in `AGENTS.md`. Example: a 24px card with 8px padding → 16px
inner screen.

---

## 5. Elevation and layers

| Level | Look | Use |
|---|---|---|
| 0 Flat | `shadow-[0_0_0_1px_oklch(0.2_0_0/0.06)]` | Inner cards, bubbles, rows on a tinted surface |
| 1 Raised | `shadow-soft` | Cards on the page, the selected row |
| 2 Control | `gloss-btn`, `capsule` | Buttons and chips |
| 3 Overlay | `menu-glass`, `pop-glass`, `modal-card` | Popovers, modals |

Z-index ladder (don't invent new values): content 0–10 · in-card menus 20 · dock 40 · sheet
backdrop 55 · sheet panel 60 · shell nav 65 · `Layer` modals 85 · `Pop` popovers 90 · coming-soon 200.

---

## 6. Controls

| Size | Height | Tailwind | Label | Icon | Side padding | Use |
|---|---|---|---|---|---|---|
| S | 32 | `h-8` | footnote, 500 | 14 (`h-3.5`) | `px-3` | Chips, filters, inline row actions |
| M | 40 | `h-10` | subhead, 500 | 16 (`h-4`) | `px-4` | Default buttons, inputs, search, segmented |
| L | 44 | `h-11` | callout, 500 | 16–18 | `px-5` | Primary CTA, composer, any phone action |
| XL | 52 | `h-13` | callout, 600 | 20 | `px-6` | Hero actions (Withdraw, Slide to pay) |

- Icon-only buttons are circles at the same height (`w-10 h-10`), and always have `aria-label`.
- **Tap targets:** at least 40px on desktop and 44px on phones. If the visual is smaller, extend the hit area with padding.
- **Delete / remove** of a saved thing is always `DeleteButton` (`DeleteButton.tsx`): a red vignetted capsule with a bin whose lid lifts on hover. Sizes `xs` 24, `sm` 32, `md` 44; `iconOnly` (with `aria-label`) in rows. Use it for both the trigger and the confirm. Chip "×" dismissals and menu rows stay as they are.
- One primary button per view (`bg-ink` or `bg-success`). Secondary buttons are `gloss-btn` or `capsule`; tertiary are text-only.
- Order buttons with the primary on the right on desktop. On phones, full width with the primary at the bottom.
- Disabled: 40% opacity and no shadow change. Loading: keep the width and swap the label for a spinner.

**Chips / tags / badges**

- *Chip* (interactive filter): S size, `capsule`; active is `bg-ink text-ink-foreground` or `ink-ball`.
- *Tag* (status, not clickable): `tag tag-*` or `capsule-done`, `px-2.5 py-1`, footnote 500. Text must contrast with the fill.
- *Badge* (count): min 18×18, `notif-badge`, 11px 600 tabular, centred.

**Inputs:** M or L height, `px-4`, subhead text. Label above in footnote 500 muted, 6px gap. Helper or error text below in footnote. Focus ring 2px `primary/30`. Search fields include a 16px leading icon with an 8px gap.

**Tabs:** segmented capsule (`capsule` + `ink-ball` thumb, M height) for 2–5 views; folder tabs for list filters. Counts are badges. Strips that may overflow get the right-edge fade mask.

---

- **Filters and segmented controls:** always `Segmented` (`Widgets.tsx`): a capsule track with an ink ball that glides on one shared spring (420/34), M by default and S in tight headers. Don't hand-roll a `layoutId` pill. This is the **only** active-state for tabs, filters and view switches (section filters, profile tabs, chat folders, mode switches): no underlines, no white gloss pills, no indicators sliding in from another direction. Static picks inside forms (`Chips`) use the same ink fill without the glide. The ball is measured inside its own track and only moves left ↔ right (never a framer `layoutId`, which flew in from above when the page scrolled or a sheet slid up). Content that swaps when a tab is picked uses `tabSwap` from `reveal.ts`: it slides in left → right, never up or down.

## 7. Cards

```
widget (34 radius, 8 padding)
└─ widget-inner (26 radius)  p-5 default · p-pad hero · p-4 compact
   ├─ header row:  title (type-headline) + sub (type-footnote, muted)   … actions right (S/M)
   │               16px below
   ├─ content blocks, gap-in between them
   │               20px below
   └─ footer actions (M/L), right-aligned or full width
```

- The header title and the first content line start on the same left edge. Don't add extra `px-1` to the title.
- Header actions centre on the title line, not the whole header block.
- Empty card states: centred, muted subhead, one secondary action, at least 120px tall.
- Cards in a row may stretch to equal height: a stretched `widget` grows its inner card too (built into the CSS), so there's never an empty shell band. Columns of cards stack as independent flex columns (`flex flex-col gap-5` per column), not as grid rows tied across columns, so a short card never leaves a hole beside a tall one.

---

### 7b. Container in container (the Live Activity card)

For a card that pairs a summary with the thing to do next, split it into two parts (`Widgets.tsx`):

```
<article class="nest-card glass …">   ← radius --card-r (30 / 34px)
  header  (p-pad): CountTile or icon · title · one sub line · optional ring on the right
  <Groove/>        ← engraved full-width line: dark hairline + lit hairline under it
  <NestSlot>       ← recessed inner panel, inset --nest-gap (10 / 12px) from the card edge
    secondary detail (text-sheen heading, ThumbStack, progress) + ActionPill(s)
  </NestSlot>
</article>
```

- The panel's radius is `--card-r − --nest-gap`, so its corners stay concentric with the card's.
- **CountTile** is a flip-calendar day counter for due dates: a black face with a light 3px rim (face radius 15, rim radius 18), the number, and a unit band (Days / Day / Today / Late). It stays black in both themes.
- **ActionPill** is a pill with a round chip at its end that holds the icon (height 44, chip 32, inset 6, concentric). Use `tone="primary"` for the main action; there is one primary per panel.
- **ThumbStack**: up to three rounded thumbnails with light rims, fanned at −10° / 2° / 12°.
- **`text-sheen`** is the panel heading that fades from secondary to primary label. Use it once per panel and never for body text.
- In use: the client Amount due card and Current project delivery, and the freelancer Active project cards. Use it for new summary and action cards. Don't use it for list rows or dense tables.

### 7d. Bento stage (What's new)

The bold card-in-card look from `Updates.tsx` / `updates.css`, for showcase moments (not lists):

```
painting (radius 36, image only)
└─ panel rising from below (radius 32 top corners, gap 10–16, frosted)
   └─ raised card (radius 32 − gap)
      ├─ big rounded buttons: icon · bold title · icon (radius card − gap, 54–76 tall)
      ├─ framed preview: the painting again with one sheet of words on it
      └─ strip: a recessed counter well, then painting thumbnails to flip through
```

- Older items and the Home card use the small version: glass shell (radius 30–34, 8 gap), painting on one side, the raised card on the other; facing corners are 10.
- Words never go on the painting itself: they sit on the panel, the card or the sheet.
- One Home card at a time (`WhatsNewCard`, shown until the newest update is opened or closed in this browser).

### 7c. Tools (document generators)

Tools is kept deliberately plain so it never tires the eye:

- One `Widget` holding a flat list of documents: a 40px muted tile with a small lucide icon, the name (callout), one line of description (footnote, muted), the group and a chevron. Hairline dividers, no drawings, sparkles, orbits, accent fills or hero art.
- A search field and the group `Segmented` sit above the list; Enter in search opens the first match.
- Picking a document opens its tool **in place on the page**, never in a popup: "All tools" back link and a small header, then, when the editor itself is at least 1024px wide (a container query, `@5xl`, so an open sidebar or a narrow window counts), two columns: the form in one `Widget` as numbered blocks (For, Content, Price, Terms, Look) and, beside it, a column capped at the paper's 620px holding the action bar, the style switch and the real document paper (`Paper`) as a sticky live preview, all on one edge. Narrower, one column up to 760px wide with a full-width Details / Preview `Segmented` and the action bar sticky at the foot. The action bar (`.tool-bar`, 18px = 10px buttons + 8px padding) puts the save status on one row with the buttons when it has room (`@md`) and above them when it doesn't; the status wraps, it is never cut off. The list and the tool swap with `tabSwap`.
- In one column, the action bar sticks to the foot. Saving writes a draft into Documents and opens it in the document viewer; there is no fake "generating" step.
- Layout cards (Modern, Classic, Bold) are drawn in paper colours, not theme colours, so they read in dark mode.
- Receipt and Reminder act on documents already sent: a list of open invoices / waiting documents as selectable rows, then one action block.
- **Long text boxes are `RewindField`** (Introduction, section points, Terms, the reminder message). Its text is drawn by a mirror over a transparent textarea, so: a blue caret; while typing, the other lines dim and soften; selecting text opens the AI popover (tone pills Warmer · Formal · Simpler · Confident, one at a time; Shorter · Longer · Rewrite, which stack); new words blur in word by word. Under the focused box the **rewind wheel** scrubs one timeline of keystrokes, AI edits and outside changes; its label reads `bold step · grey detail` ("8 letters back · while typing", "Shorter · AI edit", "Original restored · 2 AI edits undone"). Use it for any multi-line text people write for a client; not for one-line inputs or chat (chat text never goes to the AI).

## 8. Lists and rows

- Row: min height 56 (avatar 40–44), padding 12, gap 12 from avatar to text.
- Line 1: title (callout, 500–600) with the meta (footnote, muted) right-aligned on the same baseline.
- Line 2: preview (subhead, muted; foreground 500 if unread). Trailing badge right-aligned.
- Line 3 (optional): context (footnote, muted).
- Separate rows with **either** an 8px gap (card-like rows) **or** a 1px divider inset to the text start (flat lists), never both.
- Selected row: opaque surface + Raised shadow + a 3px primary bar on the left. Never translucent.

**Swipe rows:**

- The action tray sits behind the row and only shows while it slides (opacity follows the drag).
- Actions are M icon buttons (40), 8 apart and 12 from the edge, vertically centred.
- The row keeps its shadow while open. The list keeps at least 8px between rows, so a lifted row never overlaps its neighbours.

---

## 9. Chat (Chats, client Messages)

The thread is the product. It should read like a professional messenger, not a feed of cards.

- **Pane:** tinted surface `oklch(0.975 0.002 260)`; header and composer bars are white. Message area `px-6`–`px-8` on desktop and `px-3` on phones. Bubbles take up to 75% of the pane and never more than 620px, so lines stay readable on big screens.
- **Bubbles:** `type-body`. Padding `px-4 py-3` (`p-pad-sm` for wide screens). Radius 22 with a 6px tail corner on the sender's side (`rounded-br-md` for me, `rounded-bl-md` for them). Mine are `bg-ink`; theirs are white with a Flat ring.
- **Grouping:** consecutive messages from one sender sit 4px apart and form a group. Only the last bubble keeps the tail. Groups are 16–20px apart. Date separators have 24px around them.
- **Timestamps:** footnote, muted, under the last bubble of a group (4px gap), aligned to the bubble's side. Read receipts sit beside the time.
- **Their avatar:** 32px, beside the last bubble of their group (bottom aligned). Earlier bubbles in the group are indented by the same 32 + 8px.
- **Rich messages** (revision, invoice, file, delivery): same tail rules, width `min(440px, 85%)`, padding 16–20, header row = tag (footnote 500) + time on the right, title in callout 500, actions S/M.
- **System events** (project updates): centred, `max-w-[560px]`, footnote, `bg-accent/70` pill with an icon. No tail, no avatar.
- **Encryption notice** (`EncryptionNotice`): the first item of every live conversation (or above the first encrypted message when older plain ones exist). Centred footnote on `bg-muted/70` with a lock; tapping opens a `Pop` with who can read the chat and the security code. Messages this browser can't open yet show as a muted italic bubble with a lock.
- **Header:** 64–72px tall. Avatar 40, name `type-headline`, status footnote muted, actions M on the right.
- **Composer:** mode chips S above the field (8px gap). Field L (44+) with `type-subhead`/`type-body` text. Attach and emoji as M icon buttons. Send is the `SendOrb` (40px), see §9b. Footer padding 12/16.
- **Scroll:** opens at the newest message. New messages scroll into view smoothly. The page itself never scrolls behind the thread on desktop.

---

### 9b. Chat layout and composer

- **The conversation is the primary column.** On desktop it takes the wide left column. Supporting panels sit in the narrow right column: the thread list in freelancer Chats, the profile and shared files in client Messages. Phones show one column.
- **Every chat uses `Composer` (`Composer.tsx`)**, modelled on Claude and ChatGPT:
  - A 26px-radius surface with a hairline rim and a soft green focus glow.
  - A text field (`type-body`) that grows from about 56px to 8 lines.
  - A toolbar row under the field: attach, emoji, optional `ComposerChip`s for the message type, a keyboard hint (xl screens and up) and the send button.
  - **Send button = `SendOrb` (`SendOrb.tsx`)**, shared with Lee's bar and chat. Empty: a clear glass orb with a slowly turning iridescent rim and a muted arrow. With text: it fills with the brand liquid (lime → mint → green) and the arrow turns forest ink. On send the arrow lifts off and the liquid drains. While Lee replies it stays full with a square (Stop).
  - **Typing light:** the field's textarea has `qk-caret` (green caret; in an empty focused field a lit caret with a mint bloom behind the placeholder, placed by `--qk-x`/`--qk-y`), and the form has `qk-type` + `<KeyLight />` (each keystroke lights the rim with the brand gradient, fading when typing pauses). All of it stops under reduced motion.
  - Enter sends; Shift+Enter adds a line. Quick replies go in `above` as S-size capsules.
- Don't build a one-off chat input.

## 10. Navigation

- **Tablet and up: the side menu** (`SideNav.tsx`, §12), in the workspace, the client portal and the founder console. Only working destinations go in it. Account settings live in the profile menu.
- **Phones:** the bottom tab bar (four favourites plus "More").

## 11. Overlays

- **Modal** (`Layer` + `modal-scrim` + `modal-card`): radius 34, padding 24 (`p-6`). Title in `type-title-2`, body subhead, footer actions L. Widths 440 / 560 / 720 / 880. On phones, a bottom sheet with 8px side margins.
- Use `menu-glass` for temporary actions and alerts (4px blur, 65% light or 76% dark tint). Add `data-picker` for suggestions and emoji (5px blur, 54% light or 68% dark tint). Small desktop menus use MenuLens to bend the backdrop at the rim in Chromium. Dialogs and Quick actions use painted highlights on the tiles and share one blurred backdrop. CSS highlights provide the gloss elsewhere. Keep blur constant during motion. Reduced transparency and increased contrast use solid surfaces.
- **Popover** (`Pop`): `menu-glass`, radius 28, padding 10. Rows are 44 tall with radius 18 (concentric), label callout and hint footnote.
- **Form modal / wizard** (`Forms.tsx`) uses `menu-glass form-glass` over a single blurred scrim (radius 28, sizes `sm` 520 / `md` 620 / `lg` 760) with a hairline header (ink 36px tile with radius 10, title in callout 600) and a hairline footer. Each step shows **one or two questions**: open it with `Question` (title-2 heading + one subhead line), then the fields, 24px apart (`space-y-6`). `StepRail` is a thin segmented progress bar with "2 / 7 · Step" under it. Inputs are `fieldCls` (`form-field`: 48 tall, radius 10, 1px border, solid surface, ink border and ring on focus, body text); text areas `areaCls`. Labels are callout 500 in foreground with an optional footnote hint on the right. Choices are `Chips` (44 tall rectangles, radius 10, selected = ink), the main choice of a step is `Options` (cards with title, hint and a radio dot), suggestions under a field are `QuickPicks` (32 tall), numbers with a range are `Slider` (big value, ink-filled track, quick picks; `TermsSlider` for payment terms), on/off is `ToggleRow`. Buttons in forms are `InkBtn`/`GhostBtn` (44 tall, radius 10). Enter in a one-line field goes to the next step, shown by `EnterHint` beside Next. No pill-shaped inputs or capsule chips in forms.
- **Every form uses this kit**, not only the wizards: add/edit dialogs (Add a lead, Add payment method, Request withdrawal), the in-page Tools generator, side sheets (lead notes), inline quick-adds inside cards (plan a post, request a change, QuickDock task), the client e-sign and revision sheets, and login/signup (`Auth.tsx` `Field`/`Input` wrap `Label`/`fieldCls`). Dialogs with fields are `Modal` with Cancel (`GhostBtn`) on the left and the action (`InkBtn`) on the right in the footer. Wrap a set of buttons (`Chips`, `Options`, `Segmented`) in `Label group` so the label isn't a click target. Search bars and chat composers are separate controls and keep their own look.
- **Locked section:** `SectionGuard` shows a centred `metal` lock tile, `type-title-2` heading, one callout line and a gloss "Back to home" button. Never hide a section silently when someone deep-links to it.
- **Toast:** bottom centre above the dock, `capsule`, M height, one line plus an optional action. Auto-dismiss after 3–4s.
- **Deleting a saved thing:** always `removeWithUndo` (`UndoToast.tsx`): the glossy confirm (`ask`, danger), then a `menu-glass` capsule bottom-left of the page (above the tab bar on phones) saying what went, with **Undo** (also ⌘Z) for 6s. Server deletes pass `commit`, which runs only after the toast leaves. Quick removals (a to-do) pass `ask: false`. Lines inside a form being edited stay instant.
- **Product tour** (`Tour.tsx`, steps in `data/tours.ts`): first visit to a page or sheet that has a tour. First a small **ask card** (`pop-glass`, radius 28, bottom-left beside the dock on desktop, above the tab bar on phones): a still `hello` Lee, "Want a quick tour?" in headline, "N stops around X, about N seconds" in subhead, then "Not now" (text) and "Show me" (ink, M). It doesn't dim, take focus or block the page. "Show me" dims the screen (`tour-spot`: the lit hole's own shadow, a 2px light rim, no blur) and walks the spot from element to element with a **tip card** (`pop-glass`, radius 28, `p-5`, 340 wide) placed under the element, else above, else beside, never off screen: "2 of 5" footnote and "Skip tour" on top, title in headline, one subhead line of help, then dots, Back (`gloss-btn`) and Next / Done (ink). Esc or a tap on the dim skips; ← → step; Tab stays in the card. Any answer counts: it never asks on that page again (per person, `lib/tour.ts`). Profile menu → "Take the tour" replays the one for where you are. 3–5 steps; each step targets `data-tour="…"` and is skipped when that element isn't on screen. Z 90, like `Pop`.
- **One-control hint** (`RefreshHint` in `Tour.tsx`): for a single new control that doesn't need a tour. A `pop-glass` card (radius 28, `p-4`, 300 wide) just under the control with a glass caret pointing at it: headline title, one subhead line, "Got it" (ink, M). It shows once, on Home, after the Home tour has been answered and with nothing else open; it doesn't dim or take focus. "Got it", Esc or using the control puts it away for good (saved with the tour marks). Z 90.

---

## 12. Layout

- **App frame** (`AppFrame.tsx` + `frame.css` + `SideNav.tsx`, tablet and up), matching the client page, used by the workspace, the client portal and the founder console: a floating side menu (`SideNav`): the dock's glass with a double rounded rim, GlossLine icons, the Quicklee lockup (the studio's own mark in the client portal, with "Powered by" Quicklee below) and a fold button, folded by default below 1280px (below 700px of height, which includes zooming in, its card gives way to the sections; no blur or held animations inside the menu, so zooming always redraws it), and one `--surface` panel with 28px corners, 12px from the edges, holding the page and the top bar. Phones are unchanged. A client's page and a project's page use the same `SideNav` (`page` prop), with GlossLine icons in the menu and on list rows; lucide stays for small button and inline icons. Loading parts use `BlockSkeleton`, whole sections their own `Skeleton` layout.
- **Page frame:** sections sit in the sheet with fluid side padding, content capped at 1760px. Home pages cap at 1960px.
- **Grids:** 12 columns; preferred splits 7/5 and 8/4 (asymmetry, Fukinsei). 3-up for equal items. `gap-g` between cards. Single-column mobile grids use `grid-cols-[minmax(0,1fr)]`.
- **Headers:** every section starts with `SectionHead`. The page title sits at the same height on every section.
- **Full-height tools** (chat, editors) fit `100dvh` minus the header and scroll inside themselves.
- **Breakpoints:** phone < 640, tablet 640–1023, laptop 1024–1599, desktop 1600–2199, large ≥ 2200. Layout changes at those points; type and spacing scale fluidly in between.

---

## 13. Motion

- Animate only `transform` and `opacity` (see the performance rules in `AGENTS.md`).
- Tap feedback 100–150ms (`whileTap` scale 0.95–0.97). Anchored menus use `menuMotion` (240ms in, 120ms out). Static lists use `menu-rows` for a 16ms stagger capped at the fifth row. Live search results appear immediately. Sheets and drawers use a spring (stiffness 300–420, damping 30–36).
- Items enter with an 8–12px rise and a fade, staggered by at most 50ms. Exit faster than enter.
- **Card reveal is one animation everywhere:** `reveal(i)` from `portal/reveal.ts` (fade, 12px rise, 0.985→1 scale, 0.5s, ease `[0.22, 1, 0.36, 1]`, 40ms stagger capped at 8 items). `Widget` uses its CSS twin `.rise-in`. Don't write a new `initial`/`animate` for a card or list row.
- Filtered lists put `key={filter}` on the list so a filter switch re-reveals every item the same way. Never wrap cards in `AnimatePresence mode="popLayout"` or put plain `layout` on the list.
- `html`/`body` clip sideways (`overflow-x: clip`) and keep a stable scrollbar gutter, so nothing can widen or shift the page.
- Sheets scroll without a visible scrollbar, so a list that grows past one screen never narrows the cards.
- `Segmented` keeps every option reachable when it overflows: the picked option scrolls into view, the wheel scrolls it sideways, arrow keys/Home/End move between options, and the edges fade.
- **A label that changes inside its button** ("Copy" → "Copied") rolls in place with `RollLabel` (260ms, the old words up, the new ones from below, the button's width kept). Say it only after it happened: copy with `copyText` (`lib/copy.ts`), which resolves false when nothing reached the clipboard, and then say how to copy by hand.
- **A figure that changes** carries on from the one on screen (`CountUp`); it never restarts from ₹0.
- **Charts draw in once**, when they mount: `viz-draw` (lines trace), `viz-rise` / `viz-drop` (bars grow from their baseline), `viz-grow` (horizontal bars), `viz-fade` (fills and labels). New data doesn't replay it.
- **A signature given just now** writes itself on (`doc-sign-on` with `useJustSigned`), on the paper and, on phones, in the "Signed" card. Reopening the document shows it still. Line drawing and this reveal are the exceptions to transform and opacity only. Any entrance on document paper is switched off under `.print-root`, or the PDF would replay it.
- **Dock panels genie into their icon.** Quick-dock panels (to-do, calculator, meetings) pour through a curved funnel into their own dock button on close and back out on open (`GenieHost` + `lib/genie.ts`: snapshot → WebGL mesh of 96 rows under the dock, 500ms, turns around mid-way). Shift-click a dock button, or set `localStorage["quicklee:genie-slow"] = "1"`, for the 1850ms slow motion. Reduced motion gets a 150ms fade. Keep it to panels that belong to an icon; other overlays keep their own motion.
- Recipes and which library suits what: `.claude/skills/motion-toolbox/SKILL.md`.
- Respect `prefers-reduced-motion`: no loops, no parallax.

---

## 14. Accessibility checklist (every component)

- Contrast: text 4.5:1, large text and icons 3:1, including on tinted tags.
- Every icon-only control has an `aria-label`. Selected states use `aria-current` or `aria-pressed`.
- Focus is visible (ring), the order follows reading order, and Escape closes the top layer only.
- Tap targets meet the sizes in section 6. Nothing relies on hover alone.

---

## 15. Before you ship a component

- [ ] Uses type roles (or legacy sizes inside `.ui-scale`); no half-pixel sizes in new code
- [ ] Spacing is on the 4px grid, with smaller gaps inside groups than between them
- [ ] Nested radii are concentric
- [ ] Control sizes match S/M/L/XL; tap targets are big enough
- [ ] Nothing is clipped: shadows, hover lifts, focus rings, first and last carousel items
- [ ] Checked at 390, 1440 and 2560 wide
- [ ] Reuses the kit (`Segmented`, `Composer`, `ActionPill`, `Widget`…) instead of a one-off copy
- [ ] Nothing animated by CSS `transition` is also moved by framer-motion (`layout`, `whileHover`), or the two fight and bounce
- [ ] Checked in light **and** dark theme (§16): every text, fill, stroke, hover and focus state is visible in both
- [ ] Empty, loading and long-text states look intentional

## 16. Dark theme

The theme is the `dark` class on `<html>`, switched by the toggle in the top-left corner (`ThemeToggle.tsx`) and stored by `lib/theme.ts` (applied before first paint, so a reload never flashes). The palette follows Apple's dark mode:

| Role | Light | Dark |
|---|---|---|
| Page (`--background`) | grey 0.972 | near-black 0.155 |
| Surface (`bg-surface`): cards, bars, rows | white | #1C1C1E |
| Raised (`bg-surface-2`): bubbles, chips, thumbs on a pane | white | #2C2C2E |
| Pane (`bg-pane`): well behind a list or thread | 0.975 | 0.175 |
| Label / secondary label | ink / 54% grey | white / 72% grey |
| Ink (`bg-ink`, `text-ink-foreground`) | black pill, white text | **inverts**: pearl pill, dark text |
| Primary | green 0.62 | brighter system green 0.7 |
| Hairline (`var(--hairline)`), `border` | black 7% | white 8–10% |

Rules:
- **Never hard-code a light colour** (`bg-white`, `oklch(0.9x …)`, `oklch(0.2 0 0 / …)` hairlines). Use a token: `bg-surface`, `bg-surface-2`, `bg-pane`, `bg-skeleton`, `var(--hairline)`, or the shadcn tokens. White is only for things that are white in both themes (the switch thumb, a picture of a website).
- A new utility with light-only values gets a `.dark .name { … }` counterpart in the dark block of `styles.css`.
- Things that are dark in both themes (wallet, notch, printer slot) add `ink-fixed` so `bg-ink` stays black.
- A black PNG glyph gets `glyph` (and its dark-fill parent `on-ink`) so it flips to white where needed.
- SVG colours go in `style={{ stroke: "var(--…)" }}`, not as a fixed attribute.
- Glass in dark mode keeps its rim and sheen with white at low alpha (7–14%), and shadows go deeper (black 40–85%).
- The switch itself is one View Transition: a circle grows from the toggle knob (0.72s, iOS ease). Browsers without View Transitions ease colours for 0.45s; reduced motion switches instantly.

## 17. Gifts & moments (client portal only)

Physical, colourful objects the studio hands the client, inspired by wrapped gifts and letter folders. They make the portal feel like a relationship, not a dashboard. Kit: `Gifts.tsx` (`GiftBox`, `MiniGift`, `Envelope`, `WaxSeal`, `Confetti`, `Halftone`, `Celebrate`, `useHold`/`HoldRing`), styles in the "Gifts & moments" block of `styles.css`.

- **Only at emotional peaks.** Welcome kit (first visit), Moments (a gift per finished phase), approval (wax seal + "Thanks" envelope), payment ("Thanks" envelope). Never on lists, forms, settings or the freelancer workspace. The only freelancer surface is the kit editor (`WelcomeKitPanel`) in Clients → Portal.
- **One celebration per action.** A `Celebrate` replaces the toast for that action; don't stack a toast on top. It leaves by itself (~4s) and dismisses on tap.
- **Wraps:** `gift-lilac` (hearts), `gift-peach` (suns), `gift-lime` (stars), `gift-sky` (dots), `gift-rose` (hearts). Each sets `--g-a/--g-b/--g-c` (light → deep), `--g-rib`, `--g-bow`, `--g-ink` (text on the wrap) and `--g-pat` (SVG mask, tinted with `--g-c`). Use `--g-ink` for text on a wrap; never grey.
- **Objects keep their colours in both themes** (like the wallet and the notch); only their shadows deepen in dark. The welcome kit stage (`kit-stage`) is a dark room in both themes.
- **Size** with `size` (sets `--s`); radius, ribbon, bow and pattern scale from it. Use a `min()/clamp()` string for responsive boxes.
- **Motion:** transform/opacity only; unwrap = ribbons and bow lift off, lid flies, card rises. `anim-breathe` is the only loop (gifts ready to open). Confetti is CSS, one-shot, hidden under reduced motion; framer parts snap to their end state under reduced motion.
- **No blur** on gifts (they scroll). Frost comes from gradients and inner highlights.

## 18. Brand and Lee

Quicklee's mark is **Lee**, a pixel squirrel, and a custom pixel wordmark. The concept and the logo rules are in `BRAND.md`. Kit: `src/components/brand/Brand.tsx` (`Lee`, `Wordmark`, `Lockup`). Motion is in the "Lee" block of `styles.css`.

**Lee is a character, not a logo stamp.** He acts out what the product is doing, the way a terminal mascot shows a tool's state. Each pose has one meaning. Don't use a pose for anything else:

| Mood | Looks like | Means | Used in |
|---|---|---|---|
| `idle` | Blinks, flicks tail and follows the pointer in chat | Ready | Lockup, centered launcher, chat header |
| `hello` | Tail wave, ear twitch, small hop | First contact | Hovering over Lee, greetings |
| `dash` | Leans in, bobs, speed lines | Loading | Boot loader, Coming soon |
| `thinking` | Pupils glance left and right, three dots | Preparing a reply | While awaiting a response |
| `searching` | Pupils sweep low, sniffs | Looking something up | Typing in the composer |
| `done` | ^ ^ eyes, one hop, sparkles | Answer ready, task complete | Default mood of a finished answer |
| `celebrate` | Jumps, confetti pixels | Happy reaction | Petting Lee, completing an action |
| `snoozing` | Closed eyes, breathing, Zz | Nothing happening for a while | Assistant idle for 60s (any input wakes him) |
| `oops` | Pupils down, sweat drop, small shake | Couldn't do it | Answers Lee can't give |

Rules:
- **One moving Lee per view.** Quick actions open above the centered bar. On send, Lee moves to the center of the chat header and shows the reply mood for about two seconds. The menu opens searchable history. Wide screens share space with the workspace, tablets overlay the panel and phones use the full screen.
- **Sizes:** 24px minimum (BRAND.md). In a control he uses the normal control style (`gloss-btn`, `ink-ball` when active), like the icons beside him. Below 24px, use the app icon.
- **Keep him clean.** Below 48px Lee is drawn flat (crisp pixels) automatically; at 48px and up he gets the subtle gloss (`GlossDefs`: rounded pixels, top-left light, pupil catch-lights). `flat` overrides. No glow, outline, shadow or tile behind him: he sits directly on the surface, like a terminal mascot.
- **Motion stays pixel-true:** every animation is stepped (`steps(1)`), moves by whole or half cells, and uses only transform and opacity. No rotation. Stepping also keeps the gloss filter cheap: it only redraws when a pose changes. Reduced motion and open sheets/layers stop the loops.
- **Wordmark colour follows the theme:** Forest on light, the Spark → Mint gradient on dark (`--qk-w1..3`). Pass `tone="dark"` on surfaces that are dark in both themes. Never put the gradient on a light surface.
- **Brand colours are for the mark only.** The app UI keeps its palette (§16): don't recolour buttons, tags or charts in Spark/Mint. The one exception is `--brand-gradient` on loading bars next to Lee.
- **Lee's voice** (assistant copy): short, warm and specific. He talks about foraging, digging and stashing only in the working status line (`leeVerbs` in `data/assistant.ts`), never in answers. Answers stay plain.

---

## 19. Icons (GlossLine)

Every icon follows the **GlossLine** system: `.claude/skills/glossline-icons/SKILL.md` (the full spec and renderer rules). A dark glossy solid behind, a frosted glass pane in front, a few fat round ink strokes on top.

- **Glass icons** for section icons and anything shown at about 24px and up: the dock, phone tab bars, the All sections grid, project cards, Ask Lee result cards. Use `<GlossIcon name="…" />` (`src/components/brand/GlossIcon.tsx`). It ships a light and a dark rendering and CSS picks the one that suits the surface (light UI, dark UI, ink fill). Never invert, tint or filter them, and never put them on a coloured tag tile.
- **Section map:** Home `home`, Projects `folder`, Leads `analytics`, Chats/Messages `chat`, Marketing `megaphone`, Clients `briefcase`, Documents `documents`, Money/Payments `wallet`, Tools `wand`, Team `users`, Settings `settings`, Connections `connections`. Quick dock: Meetings `calendar`, Calculator `calculator`, To-do `todo` (26px in the 44px buttons; the active ink button adds `on-ink` so the dark rendering shows).
- **New glass icon:** from `client/`, write a JSON spec in `scripts/glossline/specs/<name>.json` (the source of truth, per the skill), render with `python3 scripts/glossline/glyph.py scripts/glossline/specs/<name>.json --out <tmp>` once per theme (`--themes light`, `--themes dark`), copy the two SVGs to `public/glossline/`, and add the name to `glossIcons`. Never edit `glyph.py`.
- **Small UI icons** (buttons, inputs, rows) stay lucide, drawn to the GlossLine Line spec: one weight (1.75), round caps and joins, set once in `styles.css` (`svg.lucide`). Don't pass `strokeWidth`; only emphasis ticks are heavier (any `strokeWidth` ≥ 2.5 renders at 2.6).

## 20. Living avatars (workspace users only)

The signed-in workspace user's avatar is a small 3D clay character in the top bar (and the profile menu, and My profile). It is built part by part in SVG and acts out what the user is doing. Full spec, anatomy and how to add parts: `.claude/skills/avatars/SKILL.md`. Code: `src/components/avatar/`.

- **Who:** freelancers, agency owners and teammates. **Never in the client portal**: `ClientTopPill` keeps the letter badge.
- **Moods have one meaning each:** idle (blinks, eyes follow the pointer), hello (pointer over it, a poke), typing (any field), thinking (search open), paying (Money sheet), celebrate (money moved), sleepy (no activity for the nap time, or the tab hidden: closed eyes, nodding, Z z z), wake (first activity after a nap), sneeze (three quick pokes). Trigger them with `useAvatarContext` or `avatarEngine.pulse`, not by passing `mood` from a feature.
- **Look:** handsome and cool, never babyish: grown-up proportions (smaller head on a longer neck, a defined jaw), almond eyes with calm, slightly lowered lids, low straight brows and a half-smile at rest. The big expressions are kept for moods.
- **Colour:** vibrant on purpose (three-colour outfit palettes, contrasting backdrops, detailed fabric) and the same in both themes, like gifts and the wallet. Only the ring around the top-bar button follows the theme.
- **Size:** 40px in the top bar (face framing; effects scale up below 56px), 52px in the profile menu, bust framing from 56px up, the stage at up to 300px.
- **Motion:** transform/opacity only; the pointer parallax is two CSS variables; thumbnails are `still`; at most two live avatars per view; nothing loops under reduced motion.
- **Every character has its own face:** face shape, eye shape, brows, nose and lips are options (My profile → Face), and no two library characters share a combination. Faces stay grown-up at rest: no pink blush, small pupils, no open grin.
- **Characters are original.** Take finish and colour from references, never a recognisable character.


## 21. Empty states and load failures

Use [StateArt and the scene guide](STATE_ART.md) for illustrated empty pages, unmatched searches, missing routes and failed sections. Keep recovery actions visible and inline feedback compact.


## 22. Seasonal scenes (workspace home and /demo only)

One canvas behind the first screen of the home page (`components/season/SeasonScene.tsx`, drawn by `lib/season-engine.ts`). Dates, greetings and what goes together: `data/season.ts` (Holi, Eid and Diwali dates are listed to 2030). The founder console's Seasons page picks what shows.

- **The cards are the scenery.** Snow, petals and leaves land on their top edges, rain splashes there, diyas stand on the top row. A new scene should touch the page too, not only fall past it.
- **It answers the pointer:** snow sweeps off, rain parts around it, lights swing, kites dodge, fireflies gather. Clicks count only on empty space.
- **Text stays clean:** the canvas is behind everything, and nothing is drawn behind a card. Hanging pieces stay short over the greeting.
- **Light:** the engine loads after the page has settled, draws at most 60 times a second, halves itself on slow devices, and stops when the tab is hidden, the canvas is scrolled away, or a section or dialog is open. Reduce motion shows no scene.
- Every scene needs colours for both themes (snow is blue-white on light surfaces). Never put anything on Lee.
