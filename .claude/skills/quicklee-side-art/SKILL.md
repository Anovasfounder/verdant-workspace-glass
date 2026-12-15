---
name: quicklee-side-art
description: Use when creating or updating Quicklee login, signup, recovery, invitation layouts, update banners, announcement cards, or any container with a decorative side image. Applies the image-only watercolour style.
---

# Quicklee side artwork

Keep each decorative panel to a single still image. Place branding, copy, badges, controls and interactive content in the adjacent content area. Leave functional sidebars and user media intact.

Use [Kayaks on the water](https://www.inspora.design/posts/kayaks-on-the-water) for visual direction and inspect `client/public/art/kayaks.webp` locally. Preserve the translucent overlapping washes, pooled pigment, irregular paper edges, fine ripples, and small warm focal accents against cool blues. For a new subject, carry that painting technique into an original scene. Keep the subject near the crop centre. Exclude lettering, UI, gradients over the image, logos, floating cards and animation.

Reuse `client/src/components/brand/SideArt.tsx`. AuthShell already handles all account screens. For an update banner, give SideArt a sized grid cell beside the announcement and pass sizes matching its width. Use a dedicated wider composition if the crop loses the subject. Store new optimized artwork under `client/public/art/` and pass its public path as src. Keep decorative alt text empty.

Check wide and narrow layouts in both themes. Preserve the form-first mobile layout when space runs out. Keep theme controls clear of the artwork and verify that no essential information disappears with the image.

## Original kayak prompt

Square, standalone original fine-art watercolor on warm ivory cold pressed paper, straight overhead view of two tiny slender kayaks in a luminous blue lake. Hand-painted watercolor travel sketch, contemporary minimal and airy. Water is a large irregular organic pool of transparent overlapping wet-on-wet washes with richly granulating ultramarine and intense cobalt blooms at upper right blending to cornflower blue, pale periwinkle and watery white lower left. Visible pigment pooling, cauliflower edges, dry-brush flecks, authentic paper tooth. The paint dissolves into unpainted warm ivory paper around all four edges with a narrow breathing margin. Small moss and leaf green dabs suggesting bits of shore at top left and bottom right. Focal pair close to center, one vermilion orange kayak slightly left and below center and one sunflower yellow slightly right and above center, each about 12 percent of image height, roughly parallel tilted diagonally toward upper left, each with a single tiny seated paddler, double-ended paddle, subtle indigo cast shadow and delicate broken concentric ink ripple lines. Calm, quiet, abundant space between details. No horizon, typography, logo, border, watermark, interface, lettering or other objects. Full image is the painting.
