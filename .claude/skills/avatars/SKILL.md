---
name: avatars
description: Build, extend or fix Quicklee's living profile avatars, the 3D clay characters that sit in the top bar and react to what the user does (nap when idle, get excited while typing, money mode on payments, cheer, sneeze when poked). Use when the user asks to add or change an avatar, a character, a hair style, outfit, hat, expression or mood, the avatar picker in "My profile", or anything about how the avatar behaves.
---

# Quicklee avatars

The user's avatar is a small character, not a picture. It is drawn part by part in SVG (backdrop, body,
clothes, neck, ears, head, eyes, lids, brows, nose, mouth, cheeks, hair, hats, glasses), lit like a soft
clay 3D render, and it acts out what the user is doing. Treat it like Lee (DESIGN_SYSTEM.md §18): every
expression has one meaning.

## Where the code lives (paths from `client/`)

| File | What it holds |
|---|---|
| `src/data/avatars.ts` | Types, colour tables (skins, eyes, hair colours, paints, outfit palettes, backdrops), option lists, the 15-character `avatarLibrary`, `defaultProfile`, `normalizeAvatar`, `pickMood` (pure, tested in `src/test/avatars.test.ts`) |
| `src/components/avatar/parts.tsx` | Drawings: `HAIR`, `HEADWEAR`, `OUTFITS`, eyewear, facial hair, extras, the `Clay` shading helper |
| `src/components/avatar/Avatar.tsx` | `Avatar`: the composed character, face per mood, FX (Zz, coins, sparkles, confetti, "Achoo!"), poke and hover |
| `src/components/avatar/engine.ts` | The mood engine (activity, typing, tab hidden, contexts, pulses), the gaze loop (eyes follow the pointer) and key hops |
| `src/components/avatar/MyAvatar.tsx` | `MyAvatar`: the signed-in user's avatar from the profile store, live |
| `src/lib/profile.ts` | `profileStore` (localStorage, per account), `useProfile`, `updateProfile` |
| `src/components/portal/Profile.tsx` | The **My profile** sheet, kept minimal on purpose (Quicklee is a SaaS, not a social app): a summary row, a character picker (creatures only; the people presets are no longer offered, though a profile that already has one keeps it; no part-by-part customization), name, headline and an "Animated avatar" toggle. Don't add customization, streaks or badges back |
| `src/styles.css` → "Avatars" block | Parallax, breathing, blinks, mood motion, FX keyframes, reduced motion |

## Who gets an avatar

- **Workspace users only**: freelancers, agency owners and teammates. It is in the freelancer `TopPill`
  (and its copy in every sheet header), the profile menu, the Home greeting name and the My profile sheet.
- **Never in the client portal.** `ClientTopPill` keeps the letter badge. Don't pass `profile` to
  `ProfileMenu` there, and don't add a `profile` sheet to `clientSheets`.

## Anatomy (viewBox 0 0 200 200, everything clipped to the r=100 circle except FX)

| Part | Where | Notes |
|---|---|---|
| Backdrop | circle r100 | radial gradient (light top-left → deep), bokeh dots that move against the pointer |
| Torso | `M8 250 L14 214 C16 176 48 151 100 151 C152 151 184 176 186 214 L192 250Z` | runs past the circle bottom so jumps never show a gap |
| Neck | x 88–112, y 108–150 | slimmer, longer neck in darker skin (`shade`), chin shadow, two faint neck lines |
| Head | `HEAD` path with cheekbones, jaw and chin | top y 42, sides x 59 / 141, chin y 136. Drawn inside `HEAD_SCALE` (0.93 about the chin) so heads sit on shoulders like grown-ups, not bobbleheads. Facial hair follows this jaw |
| Ears | ellipses at (59, 92) and (141, 92) | hidden under hijab and headphones |
| Eyes | centres (83, 92) and (117, 92) | almond sclera (`ALMOND`, mirrored with `flipX` for the right eye), iris r 4.9 with the `-iris` depth gradient and a limbal ring, two catch-lights, a lash line and lid crease. The lid is a skin rect clipped to the almond that **rests at scaleY .22** (a calm, confident look) and blinks to 1; typing, wake and paying open it fully |
| Brows | centred (83, 80) and (117, 80) | filled, tapered `BROW` shapes in hair colour, sitting low and straight; moods move and rotate them (`BROWS`) |
| Nose | (100, 104) | bridge stroke, base curve, nostrils and a tip highlight |
| Mouth | (100, 119) | one shape per mood; idle is a confident half-smile with a lower lip, open smiles show top teeth. `lashes` adds a lip tint |
| Cheeks | (75, 108) and (125, 108) | blush, stronger on happy moods |

### Layer order (back to front)

backdrop → bokeh → head-back (hijab back, long/bob/afro back hair, buns, ponytail) → body (outfit `under`,
neck, outfit `over`) → head (hijab drape, ears, earrings, head, hair shadow, hijab frame, face: cheeks,
freckles, bindi, facial hair, eyes, brows, nose, mouth, eyewear) → hair front → headwear → rim → FX.

### The 3D illusion (parallax)

The engine writes `--ax` / `--ay` (−1…1, toward the pointer) on the avatar's wrapper. Each layer moves a
different amount, so the head seems to turn:

| Group | Moves (user units at full tilt) |
|---|---|
| `.av-deco` (bokeh) | −3 (against the pointer) |
| `.av-p-body` | 1.5 |
| `.av-p-head` | 4 |
| `.av-p-ears` | −2.5 relative to the head |
| `.av-p-face` | +2.2 relative to the head |
| `.av-p-hair` | +1 relative to the head |
| `.av-look` (irises) | +2.6 relative to the face |

`depth` (big stage only) also shifts and leans the whole wrapper toward the pointer (2D only: a perspective tilt rasterizes the SVG with jagged edges). Keep these numbers when
adding parts: features on the front of the face move with `.av-p-face`, anything on the dome of the head
with `.av-p-hair`.

### Clay shading recipe

Every solid part is `Clay`: base fill, then the same path with the shadow gradient (`av-sh`: transparent
centre → deep violet `#1a0b2e` at 34% on the rim), then the highlight gradient (`av-hl`: white 60% at the
top-left → 0). Shadows are tinted violet, not grey, so colours stay rich. Add on top: a blurred hair
shadow on the forehead, a chin shadow on the neck, glossy strands (`shine`) on hair, specular streaks on
shiny fabric (raincoat, bomber).

## Faces (every character their own)

Each character has its own face, not one template in different clothes. Five options in
`AvatarConfig`, drawn in `Avatar.tsx` (jaws in `parts.tsx`):

| Option | Ids | Drawn by |
|---|---|---|
| `jaw` | sculpted, square (chin cleft), oval, heart, long (chin y 140) | `JAWS` (shared dome to the ears, so hair/hats/ears fit all) + `CONTOUR` (cheekbone shadow, chin light) |
| `eyeShape` | almond, hooded, fox (liner flick only with `lashes`), deep (brow-bone shadow), soft | `EYES`: top lid line, lower curve, crease, lower lash, and the lid's **rest** (`--lid`, .18–.36) |
| `brows` | straight, thick, arched, angled, fine | `BROW_ART`; moods still move them with `BROWS` |
| `nose` | straight, strong, aquiline, broad, fine | `Nose` |
| `lips` | classic (half-smile), full, smirk, firm | `RestMouth`: only the idle mouth; the other moods keep their own mouths |

Facial hair is clipped to the jaw (stubble to the head, a beard to the head grown 5% / 9%).
No two library characters share a face (tested). A profile saved before faces existed takes the
face of the character whose hair, clothes and colours it matches (`normalizeAvatar`).

## Creatures (non-human, the default for new accounts)

`src/components/avatar/creatures.tsx` draws original **flat, graphic** characters on a **transparent
background** (no backdrop, bokeh, shadow or glass rim; `.av-flat` also drops the top-bar ring). Two families:

- **Shapes**: Volt (bolt), Dew (drop), Luna (moon), Blaze (burst), Noodle (thick squiggle), Jelly (bean),
  Fern (leaf), Nimbus (cloud). One flat fill in the palette's main colour, a darker outline and a small
  offset edge (`tone(main, -0.32)`), and big white googly eyes whose pupils follow the pointer. No mouth
  at rest; every other mood shows one.
- **Blocks**: Beam, Stack, Wonk, Meh, Grit, Chomp. A flat rounded square with white block eyes and square
  pupils, optional black bar brows, and a resting mouth that is its attitude (smile, deadpan, smirk,
  unbothered, fierce, grin). Moods replace the mouth and eyes.

A config with `creature` set draws it; the person fields stay as a fallback. `creatureLibrary` holds the
presets, `everyAvatar` is creatures then people (picker, `matchPreset`), and `presetFor` / `defaultProfile`
start new accounts on a creature. Saved people stay people. No clay shading, gloss or gradients on
creatures: flat colour only. Inspiration is the genre (flat shapes with googly eyes, block faces), never
another library's exact characters.

To add one: the id in `creatures` + `creatureLabels`, the art in `CREATURES` (a `shape` with eye points,
radius and mouth point, or a `block` with eye boxes, brows and resting mouth), a preset in
`creatureLibrary` (unique id and name across `everyAvatar`; tested).

## Colour rules (vibrant on purpose)

- Outfits use a three-colour palette `[main, second, accent]` from `palettes`, e.g. `sunshine` =
  yellow / purple / teal. Main is saturated, second contrasts in hue, accent is for stitches, prints,
  buttons and piping.
- **Detail every outfit** like a toy render: ribbed collars, drawstrings with metal tips, zippers with
  teeth, stitches in contrast thread, pockets, buttons, prints, folds at the armpits and waist.
- Backdrops are two-stop gradients that contrast with the outfit's main colour.
- Avatars keep their colours in both themes (like the wallet and gifts); only the ring around them follows
  the theme.
- Characters are **original**. Take inspiration in finish and colour only. Never draw an existing cartoon
  or brand character, even renamed.

## Moods (engine → face)

| Mood | When | Face and motion |
|---|---|---|
| `idle` | default | soft smile, blinks (sometimes double), eyes follow the pointer, breathing |
| `hello` | pointer over the top-bar avatar; one or two pokes | brows up, open smile, small head tilt |
| `typing` | a key in any input, textarea or contenteditable (1.5 s) | sparkly eyes looking down at the keys, big grin, hops on each key, sparkles |
| `thinking` | search is open | eyes up-right, one brow up, smirk, thought dots, head tilt |
| `paying` | the Money sheet is open | ₹ coin eyes that flip, sly brows, toothy grin, floating coins, sway |
| `celebrate` | `avatarEngine.pulse("celebrate")` after money moves (withdrawal) | ^ ^ eyes, laugh, jumps, confetti |
| `sleepy` | no activity for the nap time (profile setting, 1 min default) or the tab is hidden | closed eyes, droopy brows, small "o" mouth, sleep bubble, nodding head, floating Z z z |
| `wake` | first activity after `sleepy` (1.5 s) | wide eyes, "!" pop, startle |
| `sneeze` | three quick pokes | "ah…" (head back, half-closed eyes) then "ACHOO!" (snap forward, squeezed eyes, spray) |

Priority: pulse > sleepy > paying > typing > thinking > idle (`pickMood`). With "Living avatar" off it
stays `idle`. Under reduced motion nothing loops and the eyes stay centred; expressions still change.

## How to add things

- **A character:** add an entry to `avatarLibrary` in `src/data/avatars.ts` (only existing option ids;
  the test checks this). Give it a name, a one-line vibe and a palette that clashes nicely with its backdrop.
- **A hair style / hat / outfit:** add the id to its list in `avatars.ts`, then the drawing in
  `parts.tsx` (`HAIR`, `HEADWEAR`, `OUTFITS`). Use `Clay` for solid parts, keep within the anatomy
  above, put back parts in `back` and front parts in `front` (hair) or `under` / `over` (outfits). Tall hair
  must have a tucked version under hats (`tuckUnderHat`).
- **A face option:** add the id to its list in `avatars.ts` (labels too), draw it in the table
  above's place, and give at least one library character the new option (the test checks this).
- **Keep them handsome and cool.** Adult proportions (smaller head, longer neck, defined jaw), calm
  half-closed lids, low straight brows, a half-smile rather than a grin at rest. Styles to lean on: fade,
  slick back, man bun, waves; leather jacket, aviators, gold chain (`chain`), lashes and lip tint
  (`lashes`). Avoid big round baby eyes, rosy circle cheeks and wide open smiles at rest.
- **A mood:** add it to `AvatarMood`, the priority in `pickMood`, a face (eyes, brows, mouth) in
  `Avatar.tsx`, motion in the CSS block, a caption in `moodCaption`, and a row in this table.
- **Trigger a mood from a feature:** `avatarEngine.pulse("celebrate")` for one-off moments;
  `useAvatarContext("pay", open)` for a context that lasts while something is open.

## Performance rules

- Only transform and opacity animate. Gaze writes two CSS variables per frame and stops when the eyes
  settle; avatars inside the page behind an open sheet are skipped.
- Thumbnails (the character picker) are `still`: no loops, no gaze. At most two live avatars per view
  (top bar plus the profile summary).
- One blur filter per avatar (soft shadows). No `backdrop-filter`, no per-frame React renders.


## Checklist

- [ ] Reads at 40 px (top bar) and at 300 px (stage); FX scale up below 56 px
- [ ] Every mood checked (trigger with `avatarEngine.pulse(mood)`)
- [ ] Light and dark theme; reduced motion
- [ ] Client portal still shows the letter badge
- [ ] `bun run test` passes (preset ids, `pickMood`)
