# The hardest part: opening, version 3

A look test for the next Quicklee film: 8.8 seconds, 1920 × 1080, 60 fps. One sheet of glass stays on screen from start to finish, over the website's own meadow. There is one cut per voice (Tyler, Asher, Bunty) until the owner picks. The rest of the film is still a proposal in [PLAN.md](PLAN.md).

| Time | Beat |
|---|---|
| 0–2 s | Day. "The hardest part isn't the work." |
| 2–3.5 s | Dusk. "It's getting paid." The glass becomes INV-014, 6 days late. |
| 3.5–5.7 s | "So what if one tab was enough?" |
| 5.7–7.3 s | The glass opens onto the real Home screen and the day comes back. |
| 7.3–8.8 s | The Quicklee logo. |

The music is a stand-in: a piano piece played at 1.2 times its speed.

## Files

- `index.html` is the film. Open it in a browser to loop it without sound. `seek(t)` draws the exact frame at `t` seconds.
- `assets.js` holds the pictures, so the film also works from disk: the meadow by day and at dusk (`client/public/landing/meadow`), the Home screen (`landing/watch/s0.webp`) and the logo.
- `cues.js` says when each line starts and when each word is spoken. The film and the mix both read it.
- `sound/` holds the recordings made with ElevenLabs: three voices, music, an ambience and three effects. `mix.py` places them to picture and lowers the music under the voice.
- `build.sh` renders one cut: `bash build.sh WORK_DIR VOICE`, with an empty working folder. The MP4s stay out of git.

## Before publishing

The recordings were made on ElevenLabs' free plan. Check its licence terms first: commercial use normally needs a paid plan, and the audio may have to be made again on it.

Kite Labs is a Quicklee demo client. Geist is under the SIL Open Font License (`Geist-LICENSE.txt`). Nothing from the reference video or its soundtrack is used.
