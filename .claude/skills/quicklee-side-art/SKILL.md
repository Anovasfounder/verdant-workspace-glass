---
name: quicklee-side-art
description: Use when creating or updating Quicklee login, signup, recovery, invitation layouts, update banners, announcement cards, or any container with a decorative side image. Applies the image-only watercolour style.
---

# Quicklee side artwork

Keep each decorative panel to one uninterrupted illustration. Place branding, copy, badges, controls and interactive content in the adjacent content area. Leave functional sidebars and user media intact.

Use [Kayaks on the water](https://www.inspora.design/posts/kayaks-on-the-water) for visual direction and inspect `client/public/art/water.webp` locally. Preserve the translucent overlapping washes, pooled pigment, irregular paper edges, fine ripples, and small warm focal accents against cool blues. For a new subject, carry that painting technique into an original scene. Keep the subject near the crop centre. Exclude lettering, UI, gradients over the image, logos, floating cards and unrelated effects.

Reuse `client/src/components/brand/SideArt.tsx`. AuthShell already handles all account screens. For an update banner, give SideArt a sized grid cell beside the announcement and pass sizes matching its width. Use a dedicated wider composition if the crop loses the subject. Store new optimized artwork under `client/public/art/` and pass its public path as src. Keep decorative alt text empty.

Check wide and narrow layouts in both themes. Preserve the form-first mobile layout when space runs out. Keep theme controls clear of the artwork and verify that no essential information disappears with the image.

## Interaction

Follow the reference recording's gentle motion. In the default lake scene, Kayaks.tsx moves two boats along separate paths, turns the paddles and emits expanding rings at blade contact and under the pointer. Keep the wash still. For a different scene, separate its moving subjects from the painted background and choose a similarly quiet reaction to pointer movement and taps. Avoid whole-image zooms or warps. Supplying a custom src replaces the lake, so pair it with its own appropriate motion.

Use elapsed time, a single requestAnimationFrame loop per visible scene and bounded reusable effects. Avoid React state updates per frame. Pause offscreen and in hidden tabs. Respect reduced motion with a complete still composition. Check long-running paths for collisions, test pointer response and measure frame timing while the form is in use.

## Water background prompt

A square overhead watercolor study of an EMPTY pool of water on warm white paper. Absolutely NO kayaks, people, objects, ripples or lettering. A large roughly oval irregular wet-on-wet wash in the middle, spanning 90% of the paper width and height, airily fading into unpainted warm white margins all around. Luminous very PALE periwinkle blue in the centre, with small intense ultramarine and indigo pigment blooms on the upper right and middle left. Expressive transparent watercolor layering, cauliflower edges, pigment granulation, delicate tiny abstract ink squiggles scattered sparsely. Two small patches of grassy moss green foliage with loose dark ink scribbles just at the top and bottom edges of the wash. Minimal airy contemporary watercolor sketchbook painting, straight down view, flat paper. No horizon or shadows. Preserve plenty of light in the middle.

## Night artwork

Pair the daylight wash with `client/public/art/water-night.webp`. Keep the moving subjects mounted when switching themes. Login and signup follow the device colour scheme and omit the theme switch. Preserve the separate rounded frames, double borders and outer margins.

Edit this square watercolour into its night-time companion. Preserve the exact overhead composition, edges, position of each pigment bloom, scribble and top and bottom shore. Replace warm white paper throughout with near-black midnight navy textured paper. Transform pale water to rich deep Prussian blue and indigo, with soft luminous moonlit peacock blue and turquoise wet-on-wet blooms, a subtle silvery blue glow across the centre, and dark emerald foliage. Keep the centre medium-dark for bright moving boats to be added separately. Handpainted, quiet, refined, visible granular pigment. NO boats, people, lettering, moon disc, sky, stars, or added objects.
