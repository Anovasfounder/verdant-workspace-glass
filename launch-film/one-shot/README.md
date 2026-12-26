# One-shot launch film (first 10 seconds)

One camera move with no cuts: a light becomes the Quicklee wordmark, one pixel of it becomes the "Nisha opened PRO-007 3x" alert, and the camera flies through its Nudge button into the app.

- App screens and the alert are captures of the Quicklee demo workspace, with sample names and amounts. A thin edge light was added around the big screens.
- Music and one glass sound: ElevenLabs free plan, so check its licence terms before publishing. Other effects are made in `mix.py`.

Rebuild: `npm install`, then `npx esbuild src.js --bundle --outfile=b.js`. Run four `node render.cjs N 630 4` (N = 0 to 3), then `join.py`, `mix.py`, and encode with ffmpeg. Needs Playwright.
