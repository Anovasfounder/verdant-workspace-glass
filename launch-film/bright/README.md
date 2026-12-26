# Quicklee launch film (bright)

35.6 seconds, 1920 x 1080, 60 fps. One client, Asha, from an unsigned contract to payment.

- Every app picture is a capture of the Quicklee demo in light mode, with sample names and amounts. The typing, taps and slides are animated on top.
- Voice: "Ezra Holt", an ElevenLabs AI voice (`../voice/`), made on the free plan. Check the plan's terms before publishing.
- Music: original, written in `score.py`, played with the FluidR3 GM instrument samples. Effects are made in `mix.py`.

Rebuild: four `node render.cjs N 2136 4` (N = 0 to 3), then `join.py`, `score.py`, `mix.py` and `encode.sh`. Needs `f/` and `o/` folders, Playwright, ffmpeg, FluidSynth, and Python with mido, numpy, scipy and Pillow. `film.html` plays on its own in a browser, without sound.
