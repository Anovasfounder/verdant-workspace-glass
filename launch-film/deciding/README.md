# The hardest part: opening 10 seconds

A look test for the next Quicklee film. 1920 × 1080, 60 fps, with original music and effects. The rest of the film is still a proposal in [PLAN.md](PLAN.md).

| Time | Beat |
|---|---|
| 0–3 s | "The hardest part isn't the work." One finished job becomes a wall of them. |
| 3–4.5 s | "It's getting paid." The switch turns on, then slips back off. |
| 4.5–6.5 s | "So you chase and chase and chase." Invoices, files and messages pile up. |
| 6.5–8 s | The pile falls into a browser tab: "What if one tab was enough?" |
| 8–10 s | The tab's square bursts into pixels that build Lee and the wordmark. |

## Files

- `index.html` is the film. Open it in a browser to loop it without sound. `seek(t)` draws the exact frame at `t` seconds.
- `sound.py` makes the score and effects. It is 120 BPM, so each beat is half a second and lines up with the picture.
- `build.sh` renders both exports: `bash build.sh WORK_DIR`, with an empty working folder. The MP4 stays out of git; the smaller WebM is committed.

## Sources

The logo is the brand's own lockup file, and pixels only ever move or scale, never rotate. Kite Labs, Menon Realty and Rao Jewels are Quicklee's demo clients; the messages are illustrative. Geist is under the SIL Open Font License (`Geist-LICENSE.txt`). Nothing from the reference video or its soundtrack is used.
