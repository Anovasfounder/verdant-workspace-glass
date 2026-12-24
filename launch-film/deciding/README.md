# You did the work: opening, version 4

An 11.2-second opening for the next Quicklee film: 1920 × 1080, 60 fps, voiced by Asher. Each spoken line gets its own scene, and each object turns into the next one. The music runs at 120 beats a minute and the scene changes sit on or near its beats. The rest of the film is still a proposal in [PLAN.md](PLAN.md).

| Time | Line | Picture |
|---|---|---|
| 0–1 s | "You did the work." | Finished pieces of a client project |
| 1–2.3 s | "You sent the invoice." | INV-015, ₹24,000 |
| 2.3–4 s | "And then… nothing." | The invoice in a chat: seen, typing, then no reply. The music stops. |
| 4–6 s | "So Lee writes the reminder." | The reminder types itself. The music returns. |
| 6–7.2 s | "You just hit send." | The Send button becomes the last word |
| 7.2–8 s | | The client's payment screen |
| 8–10 s | "Paid." | The invoice is stamped |
| 10–11.2 s | "Quicklee." | The logo |

## Files

- `index.html` is the film. Open it in a browser to loop it without sound. `seek(t)` draws the exact frame at `t` seconds. The word timings are in it.
- `cues.js` holds the film's length and where each spoken line sits. The mix reads both.
- `pay.webp` is the real client portal (`client/public/landing/portal/light`). The invoice is redrawn from the app's own, so it stays sharp. The reminder card and the work samples are drawn for the film.
- `sound/` holds the ElevenLabs recordings. `mix.py` places them, evens out the voice and lowers the music under it.
- `build.sh` renders the film: `bash build.sh WORK_DIR`, with an empty working folder. The MP4 stays out of git.

## Before publishing

The recordings were made on ElevenLabs' free plan. Check its licence terms first: commercial use normally needs a paid plan, and the audio may have to be made again on it.

Asha Foods is a Quicklee demo client. Geist is under the SIL Open Font License (`Geist-LICENSE.txt`). Nothing from the reference video or its soundtrack is used.
