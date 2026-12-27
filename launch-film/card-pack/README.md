# Card pack: "What's inside?"

12 seconds, 1080 x 1350, 60 fps, loops with no visible join. A foil pack rips open, six feature cards flip to the front one by one, line up, and get wrapped and sealed back into the pack.

- `film.js`: all keyframes are in `K` at the top. `mix.py` reads the same block, so the sound follows any timing change.
- `objects.js`: the 3D object on each card, made with three.js. After a change run `NODE_PATH=... sh build.sh path/to/esbuild` (needs three 0.188).
- `node render.cjs DIR` writes 720 frames (about 4 minutes), `python3 mix.py out.wav` makes the sound, ffmpeg joins them.
- `sound/` was made with ElevenLabs sound effects; `air` and `thud` come from `../zip-loop/sound`.
- Card text was checked against `client/CLAUDE.md` in December 2026. Check it again before reusing it.
