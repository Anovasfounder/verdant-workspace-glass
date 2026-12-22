# The hardest part: opening, version 2

A calmer look test for the next Quicklee film: 13.6 seconds, 1920 × 1080, 60 fps. One sheet of glass stays on screen from start to finish, over the website's own meadow. The rest of the film is still a proposal in [PLAN.md](PLAN.md).

| Time | Beat |
|---|---|
| 0–3 s | Day. "The hardest part isn't the work." |
| 3–6 s | The light falls to dusk. "It's getting paid." The glass becomes INV-014, 6 days late. |
| 6–8.6 s | "What if one tab was enough?" |
| 8.6–11.3 s | The glass opens onto the real Home screen and the day comes back. |
| 11.3–13.6 s | The Quicklee logo. |

## Files

- `index.html` is the film. Open it in a browser to loop it without sound. `seek(t)` draws the exact frame at `t` seconds.
- `assets.js` holds the pictures, so the film also works from disk: the meadow by day and at dusk (`client/public/landing/meadow`), the Home screen (`landing/watch/s0.webp`) and the logo.
- `sound/` holds the recordings made with ElevenLabs: voice (Tarun), music, two ambiences and three effects. `mix.py` places them to picture and lowers the music under the voice.
- `build.sh` renders both exports: `bash build.sh WORK_DIR`, with an empty working folder. The MP4 stays out of git; the smaller WebM is committed.

## Before publishing

The recordings were made on ElevenLabs' free plan. Check its licence terms first: commercial use normally needs a paid plan, and the audio may have to be made again on it.

Kite Labs is a Quicklee demo client. Geist is under the SIL Open Font License (`Geist-LICENSE.txt`). Nothing from the reference video or its soundtrack is used.
