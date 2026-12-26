# Quicklee launch video, black and white

29.5 seconds, 1920×1080 at 60 fps. No voice: short lines, the real app screens and one track at 120 beats a minute. Scenes change on its beats.

- `film.html` draws any moment with `seek(seconds)`. Open it with `?t=7` to see second 7.
- `render.cjs START END` saves frames to `f/`; `join.py` averages them into `o/` (make both folders first).
- `mix.py` adds the low hits to `music.mp3`. Then join frames and sound with ffmpeg.
- `cap2.cjs` and `cap3.cjs` photograph the demo at `localhost:3123`.

The screens are Quicklee's own demo with made-up clients, turned grey. "Signed" and "Sent" are drawn for the film, and a "0%" growth badge was removed from the Money screen. The music and hits were made with ElevenLabs on its free plan. Check its licence terms before publishing.
