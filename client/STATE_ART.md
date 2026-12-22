# Quicklee state illustrations

![Five resting poses in light and dark themes, from the project box to the separated plug ends](docs/state-art.png)

Use [StateArt](src/components/brand/StateArt.tsx) in the empty branch of a page or a roomy panel. Keep the heading, explanation and action in ordinary HTML. Someone who skips the picture should know what happened and what to do next.

| Scene | When to use it | What moves |
| --- | --- | --- |
| `projects` | No active, shared or archived projects | A landscape print peeks out of a packing box. |
| `documents` | No proposals, contracts or invoices | A signed page slides out of a sealed envelope. |
| `search` | A query has no matches, or a route is missing | A brass telescope sweeps past a crescent moon. |
| `meetings` | No upcoming or past calls | Clock bells rock gently and the hand ticks. |
| `activated` | Confirmed plan purchase or labelled demo | A teal pass lifts and a check mark stamps into place. |
| `declined` | Failed checkout attempt | A clay pass wobbles and a cross appears. Use the clock while confirmation is pending. |
| `failure` | A section or page failed to load | Two plug ends approach and fall apart. |

## Plan checkout

[Success preview](docs/plan-success.png) · [Failure preview](docs/plan-failure.png)

Use the matching purchase ID to confirm activation. Keep cancellations neutral. Hold the pending state until the matching plan is active or the user closes it. Let the user review a failed attempt before starting another checkout. Keep demo and test labels visible.

## Choose the branch

Check for pending data and failure before checking the length. If a filter hides existing items, use the telescope and offer to clear the filter. For a new collection, show the relevant object and the first available action. Avoid suggesting an action the user lacks permission to take. Preserve retry handlers and focus behavior. Keep inline validation, toasts, table cells and repeated board columns compact.

```tsx
import { StateArt } from "@/components/brand/StateArt";

<StateArt scene={documents.length ? "search" : "documents"} />
```

Use the default 168px width inside panels and `large` for a 240px page illustration. Both shrink with the container. The SVG is decorative and ignores pointer input.

## Draw a new scene

1. Describe the missing object and one physical action. For an empty file tray, a curled sheet could settle against its lip. Avoid motion that implies a transfer is underway.
2. Draw a legible still at 240 × 160. Plant the object near y=138. Use uneven curves, a lit edge, overlapping surfaces and one warm accent. Reuse the shared pigments, grain and ground shadow. Keep the background transparent and the copy visually stronger.
3. Add a component receiving `Paint` and register it in `scenes`. Use instance-specific IDs for extra SVG definitions. Group the moving parts behind the foreground edge and clip any overshoot.
4. In [the CSS module](src/components/brand/StateArt.module.css), animate a hinge, slide or sweep inside the existing motion guard. Pause briefly, then settle within five seconds. Leave the whole frame still. Keep the resting pose readable with animation disabled.
5. Inspect start, extremes and rest in both themes. Check 320px layouts, multiple copies, device reduced motion and Quicklee’s Accessibility switch. Verify that retry, navigation, search and creation still work where relevant.

For future edits invoke [`$quicklee-state-art`](../.agents/skills/quicklee-state-art/SKILL.md) with the screen and state to illustrate.
