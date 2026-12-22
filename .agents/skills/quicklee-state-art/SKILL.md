---
name: quicklee-state-art
description: Create, choose, or refine low-contrast animated illustrations for Quicklee empty pages, no results, missing routes and recoverable load failures. Excludes decorative side panels, avatars, icons and inline validation.
---

# Quicklee state art

Read [the scene guide](../../../client/STATE_ART.md) and inspect the live state branch before editing. Check what the user can do next and distinguish an empty collection from a filtered result or a failed request.

Reuse the matching scene from `client/src/components/brand/StateArt.tsx`. Keep copy and actions outside the decorative SVG. If none fits, sketch an object from the task with one meaningful moving part. Draw its resting pose first. Use the shared pigments, grain and shadow. Add the scene to the registry and animate its parts in the adjacent CSS module. Update the guide with the new use case.

Inspect the first frame, motion extremes and rest at actual size in both themes. Check narrow screens, both reduced-motion controls, and two instances on one page. Exercise the original action and confirm the art disappears when content returns.
