# Lee Deep · Who needs a follow-up?

23 seconds at 60 fps. Lee Deep brings project reviews, unpaid invoices and other follow-ups together. The demo follows one finding into the Money report. No client message is sent.

The screenshots in this folder are from Quicklee’s light-mode /demo workspace. The launcher, menu, full-page reports, ten analysis states, findings and money detail are real demo views. The animation edits the timing and framing, including a cut to full page. The pointer, clock, glass keys, emphasis on the overdue invoice, typography and sound are editorial additions. The invoice amount and age are sample data.

## Rebuild

Run the following in this folder on macOS with Xcode Command Line Tools and FFmpeg with libx264. This replaces the Lee exports. Keep the parent build script and wordmark and the v3 synthesis header alongside the project.

```sh
bash render.sh
bash score.sh
bash export.sh
```

The PNG assets are included. To regenerate studio artwork use node studio.cjs. The Lee poses and GlossLine icons come from the app through bun art.tsx. The optional capture script uses a temporary Chrome profile against a local demo on port 3826. It advances the report timers individually to photograph each state.
