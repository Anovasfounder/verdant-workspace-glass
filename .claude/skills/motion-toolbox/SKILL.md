---
name: motion-toolbox
description: Pick and apply motion, canvas, 3D, GIF and video techniques in Quicklee, drawn from anime.js, Motion, Ola, Konva, Lottie, LUME, Manim, Blender, gifenc, Remotion and affectUI. Use when adding or fixing an animation, a number that changes, a chart that draws in, a signature or line that draws itself, a canvas scene, a GIF, a 3D asset or a product video, or when someone suggests adding one of those libraries.
---

# Motion toolbox

What each library is good at, what Quicklee already took from it, and when to install it. Read
`client/DESIGN_SYSTEM.md` §13 (motion) first: it wins over anything here, and over the affectUI skill.

**Default: take the technique, not the package.** The app already ships framer-motion and CSS, and they
cover almost everything below. Add a library only for the case in its "Install when" column.

## Already in the app

| Where | What it does | Idea from |
|---|---|---|
| `client/src/components/portal/useCountUp.ts` (`CountUp`) | A changed figure carries on from the one on screen, never back through ₹0 | Ola (retarget in flight), affectUI number ticker |
| `client/src/components/admin/Charts.tsx`, `viz-*` in `admin.css` | Lines trace, bars grow from their own baseline, in reading order | anime.js `createDrawable`, Motion `stagger`, Manim `Create` and `lag_ratio` |
| `useJustSigned` in `DocPaper.tsx`, `.doc-sign-on` in `paper.css` | A signature given just now writes itself on, once | Manim `Write`, Lottie trim paths |
| `client/src/components/portal/RollLabel.tsx` | A button's words roll up to the new words ("Copy" → "Copied"); the button keeps its width | D3motion "local rolling text" |
| `client/src/lib/copy.ts` (`copyText`) | Resolves only once the text is really on the clipboard, with a fallback | D3motion "only show real success once it succeeds" |
| `client/src/components/landing/Showcase.tsx` | Scripted cursors on a shallow arc, one person acting at a time, pause button | D3motion "cursor direction" |

Use these before writing a new one.

## Recipes

**A value that changes.** Animate from what is on screen, not from the start. For a dragged or
pointer-following value use framer-motion's `useSpring` or `useFollowValue`; both steer the running
animation and keep its speed. Money never overshoots: use an ease-out, or a spring with `bounce: 0`.

**A line that draws itself.** Put `pathLength={1}` on the path, then
`stroke-dasharray: 1` and animate `stroke-dashoffset` from 1. No measuring. With round caps a fully
hidden line still shows a dot at its start: keep it hidden until it begins, or use a butt cap until then.
Don't combine it with `vector-effect: non-scaling-stroke`, which measures dashes in screen pixels.

**Bars.** `transform-box: fill-box`, origin on the baseline, `scaleY` from 0. A bar that shows a loss
grows downward from its top edge.

**Stagger.** Cap the total, not only the step: `min(40ms, 320ms / (n - 1))`. For cards in a list use
`reveal(i)`. For a grid, framer-motion's `stagger()` takes `from: "center"` and `grid: [columns, rows]`.

**An entrance that should happen once.** Remember the state when the view opened and animate only if it
changed since (`useJustSigned`). Reopening must not replay it.

**Anything on document paper.** `printDoc()` clones the paper, and a clone restarts CSS animations. Turn
new ones off under `.print-root`, or the PDF can print half of them.

**Canvas** (`client/src/lib/season-engine.ts` is the model). Draw shapes once to an offscreen canvas and
stamp them; ask for one frame however many things changed; cap the pixel ratio; stop when hidden or off
screen. These are Konva's `cache()` and `batchDraw()` and Lottie's `freeze()`.

**Explaining a process** (landing, films). Manim's order: show the object, change one thing, pause, then
the next. Keep the parts that stay the same on screen and move them, rather than fading everything.

**Feedback inside a button.** Change the words only after the thing they claim has happened: await it
(`copyText`, a server action), then roll the label with `RollLabel`. Never set "Copied" or "Sent" before
the promise resolves. Keep the button's width (RollLabel lays every label out in one cell), roll only the
words, not the button or the card, and pick one response: don't add a bounce, glow and toast on top.

**A scripted demo with cursors** (landing, films). Aim at the real button's centre and settle on it a
moment before the press. Travel on a shallow arc, at most 8% of the trip sideways, zero at both ends.
Press by scaling the arrow around its tip, never the moving wrapper. Show one actor at a time: hide a
cursor that is only waiting. Anything that moves for more than 5 seconds needs a pause button, and a step
picked while paused shows that step without starting again. Drive it from one clock so jumping to a
step is just setting the time.

**The freeze test.** Before adding polish, stop the animation at 0%, 35%, 70% and 100%
(`document.getAnimations()` or the demo's own clock). Every frame should have one clear subject. Fix
overlaps and empty gaps first.

**Every one of these:** colours from tokens, light and dark checked, and `reduceMotion()` /
`useReducedMotion()` from `@/lib/motion-pref` for JavaScript motion. CSS keyframes are handled globally in
`styles.css`.

## The libraries

| Library | Licence | Good for | Install when |
|---|---|---|---|
| [Motion](https://github.com/motiondivision/motion) | MIT | React springs, gestures, layout | Already here as `framer-motion` 14 |
| [anime.js](https://github.com/juliangarnier/anime) | MIT | Timelines, SVG drawing and morphing, text splitting | A page outside React, such as `launch-film/xcut/index.html`. Not beside framer-motion |
| [Ola](https://github.com/franciscop/ola) | MIT | Smoothing a changing number | Never: `useFollowValue` does it |
| [Konva](https://github.com/konvajs/konva) | MIT | Selecting, dragging and resizing objects on a canvas | The product gets a real editor, e.g. pinning notes on a design or placing fields on a PDF |
| [Lottie](https://github.com/airbnb/lottie-web) | MIT | Playing After Effects exports | Someone hands over a `.json` animation. Load it with `import()`; use the light SVG build, because the CSP blocks expressions (they need `eval`) in production |
| [LUME](https://github.com/lume/lume) | MIT | 3D scenes as HTML tags | Not now: it brings Solid and three.js for what CSS 3D already does here |
| [Manim](https://github.com/ManimCommunity/manim) | MIT | Rendering maths-style explainers to video (Python) | A film needs an animated diagram. It never runs in the app |
| [Blender](https://github.com/blender/blender) | GPL | 3D models and renders | A film or landing visual needs real 3D. Run `blender -b scene.blend -P script.py`. Not installed on this Mac as of December 2026. Renders are yours to use; don't copy its source into this repo |
| [gifenc](https://github.com/mattdesl/gifenc) | MIT | Making a GIF inside the browser, from a canvas | A user needs to download a GIF. See below |
| [Remotion](https://github.com/remotion-dev/skills) | Own licence | Videos written in React | A film should reuse real app components. Free for individuals and organisations of up to 3 people; check the terms beyond that. Full skill: `remotion-best-practices` |
| [affectUI](https://github.com/flohoeller/affectui) | MIT, some items paid | Ideas for AI chat, approvals and agent screens | Read its item notes for behaviour, then build with Quicklee's kit. Full skill: `affectui` |

If the `remotion-best-practices` or `affectui` skill is missing on a machine, get it from the repo linked above.

## GIFs

From a video, use ffmpeg. On a three-second clip of the Lee film (480 px, 15 fps, 128 colours) it made a
smaller file than gifenc (770 KB against 979 KB) and kept the soft gradients clean; gifenc left blotches.

```bash
ffmpeg -ss 3 -t 3 -i in.mp4 -vf "fps=15,scale=480:-1:flags=lanczos,split[a][b];[a]palettegen=128:stats_mode=diff[p];[b][p]paletteuse=dither=none" out.gif
```

In the browser, use gifenc with `quantize`, `applyPalette` and `writeFrame`. Pass it whole arrays:
`getImageData().data` is fine, but `subarray` or an offset view is not. gifenc reads the entire
underlying buffer and ignores the offset, which turned that same clip into a 45 MB file. Copy with `slice()`.

## Before you finish

- Watch it in Chrome at the middle frame, not only the end: pause it with `document.getAnimations()`.
- Check reduced motion, a second visit, and the PDF if it touches a document.
- `next dev` can show a blank `/demo` because of Trusted Types. If it does, check against `next build && next start`.
