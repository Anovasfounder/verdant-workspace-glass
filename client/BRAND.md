# Quicklee: the logo and its mascot, Lee

The brand concept, as supplied by the owner. How the product uses it: `DESIGN_SYSTEM.md` §18.
Code: `src/components/brand/Brand.tsx`. Files: `public/brand/`.

## 1. The one-line idea

**Quicklee is a squirrel that turns waiting into motion.** The platform removes the gaps between freelancers, agency owners and clients. The mascot is the animal best known for short, sudden bursts of speed.

## 2. Why a squirrel

- **Burst speed, not marathon speed.** Tree squirrels sprint at roughly 20 mph. What makes them look fast is that they go from still to moving instantly and change direction mid-stride. That matches how Quicklee should feel: you hand off a task and it moves right away.
- **Organised by nature.** Squirrels collect, store and find things again later. That is what a CRM does with clients, leads, files and follow-ups.
- **Friendly, not corporate.** A squirrel is everyday and approachable. Clients, freelancers and agency owners can all warm to it, so the brand feels human, not like enterprise software.
- **Name and animal match.** "Quick" carries the speed. The mascot's name, **Lee**, comes from the end of the name, quick-*lee*. The brand name contains the character's name.

## 3. Anatomy of Lee

Lee is drawn on a **17 × 15 pixel grid**. Every part has a job:

| Part | What it does |
|---|---|
| **Question-mark tail** | The tail curls up like a "?". It stands for the open questions between client and agency that Quicklee answers, and it is the most recognisable part of the silhouette. |
| **Upright ears** | Alert and listening, like an assistant waiting for the next task. |
| **Big two-tone eyes** | White eyes with dark pupils give Lee a clear gaze. Moving the pupils lets Lee show different moods (thinking, done, error) without redrawing the body. |
| **One buck tooth** | The small detail that says rodent and not cat or fox. It also makes Lee a little cheeky. |
| **Pale belly patch** | Gives the body volume and a calm centre, and keeps the figure readable at small sizes. |
| **Planted feet** | Lee stands square, ready to go. Calm, but about to move. |

## 3b. Finish: glossy

Keep it clean. Lee is drawn **flat** (crisp pixels, no effects) everywhere he is small: the favicon, the app icon, the lockup, buttons and chat. At large sizes (48 px and up, e.g. the loader or a hero) he may use the **glossy** finish: rounded pixels lit from the top left with a catch-light in each pupil. Never a glow, outline or drop shadow. The app icon is flat Lee on a plain Forest tile.

## 4. Why pixels

- **Native to software.** Pixel art signals a digital, made-by-builders product, the same way the best developer tools use small terminal mascots to show what is happening.
- **Built to animate.** A grid makes poses and frames easy and consistent: idle, dash, thinking, done, hello, searching, celebrate, snoozing, oops. So the mascot can also act as interface feedback.
- **Sharp at every size.** Pixel shapes stay crisp from a 16 px favicon up to a billboard. The SVGs use `shape-rendering="crispEdges"` so edges never blur.
- **Feels new, not retro.** Gradients, glass and grain on top of the pixel grid keep it modern.

## 5. The wordmark

The "quicklee" wordmark is a **custom pixel typeface drawn for this logo**, not a stock font. That makes it ownable, and the files have no font licence to depend on.

- Lowercase, so it feels approachable and fast.
- It uses the same grid as Lee, so the mascot and the type look like one family.
- Small details: the **q** descender drops below the line like a foot pushing off, and the **l** ends in a small kick to the right, the way a sprinter's back foot leaves the ground.
- In the lockup, the bottom of the letters lines up with Lee's feet, so they share one ground line.

## 6. Colour: Spark Lime system

| Name | Hex | Role |
|---|---|---|
| Spark | `#E2FF7A` | Tail highlight and wordmark gradient start. Energy. |
| Lime | `#7FD65C` | Tail shadow. |
| Mint | `#7CF5B0` | Body highlight. Freshness and growth. |
| Emerald | `#0E9F6E` | Body shadow. Trust and money. |
| Belly | `#E6FFC7` | Soft centre. |
| Forest | `#0B1A12` | Dark background and the dark wordmark. |
| Ink | `#06140C` | Eyes, nose and details. |

**Why green:** green means *go*. It is the colour of progress, growth and money moving, which is the outcome agencies and freelancers want. The gradient runs from top-left (Spark) to bottom-right (Emerald), so the light seems to come from where Lee is heading.

## 7. Files (`public/brand/`)

| File | Use |
|---|---|
| `quicklee-icon.svg/.png` | Mascot only, transparent background. Avatars, stickers, social, in-app. |
| `quicklee-social.jpg` | 1200 × 630 picture shown when the homepage or pricing page is shared (`SOCIAL_IMAGE` in `src/lib/site.ts`). Source: `launch-film/social-preview`. Not used on client links. |
| `quicklee-icon-app.svg/.png` | Mascot on a rounded dark tile. App icon, favicon base (`public/favicon.ico`), apple-touch icon (180 px PNG). |
| `quicklee-wordmark-dark.svg` | Wordmark in Forest, for **light** backgrounds. |
| `quicklee-wordmark-light.svg` | Wordmark in a Spark-to-Mint gradient, for **dark** backgrounds. |
| `quicklee-lockup-dark.svg` | Mascot + wordmark, for **light** backgrounds. |
| `quicklee-lockup-light.svg` | Mascot + wordmark, for **dark** backgrounds. |

In the app, use the React components instead of the files: `<Lee>`, `<Wordmark>`, `<Lockup>` from `src/components/brand/Brand.tsx`. They switch the wordmark between Forest and the gradient with the theme.

## 8. Usage rules

- **Clear space:** keep at least the width of Lee's ear (2 pixel-cells) clear on every side.
- **Minimum size:** icon at 24 px or larger, lockup at 120 px wide or larger. Below that, use the icon alone.
- **Scale in whole steps** (1×, 2×, 3×…) when you can, so pixels stay square and even.
- **Don't** stretch it, rotate it, add glows, outlines or drop shadows, recolour it outside the palette, or put the gradient wordmark on light backgrounds (the contrast is too low; use the dark version).
- **Do** use Lee's poses for product states (loading = dash, AI working = thinking, success = done) so the mascot always means something.

## 9. Originality note

Lee, the pixel wordmark and every graphic here were drawn from scratch for Quicklee. No existing logo, character or font was traced or copied. A quick market scan found no SaaS brand using a pixel squirrel mascot like this. The only exact "QUICKLEE" trademark found was a US registration for toys and sporting goods (1987), cancelled in 1993. A web scan is **not legal clearance**: before you file or invest heavily, have a trademark attorney run a full search (USPTO, plus WIPO/EUIPO if you'll sell internationally) in software classes 9 and 42.
