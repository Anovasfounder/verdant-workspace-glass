# Quicklee launch film (motion graphics)

29 seconds, 1920 x 1080, 60 fps, cut to a 120 BPM track: the tap lands at 16 s, "Now live" at 26 s.

- App pictures are captures of the Quicklee demo with sample names and amounts. Colours, 3D moves, typing, taps, "Sent." and the ₹24,000 badge are animation on top.
- `voice.py` tightens `../voice/Quicklee-Voice-Ezra.mp3` (an ElevenLabs AI voice). Music is `../launch-bw/music.mp3` (ElevenLabs). Both came from the free plan, so check its terms before publishing. Effects are made in `mix.py`.

Rebuild: `voice.py`, `mix.py`, four `node render.cjs N 1740 4` (N = 0 to 3), `join.py`, `encode.sh`. Needs `f/`, `o/` and `t/` folders, Playwright, ffmpeg, and Python with numpy, scipy and Pillow.

`Quicklee-Launch-Glossy.mp4` is the current film: glossy, lightly grained lettering, and "Now live" re-recorded (`now-live.mp3`) with the right "live". `Quicklee-Launch-Motion-v1.mp4` is the version before that.
