# Quicklee Christmas film: Santa is a freelancer

23.8 seconds, 1920×1080 at 60 fps. Santa has one deadline, two billion clients, and every one of them has changes. Then he gets Quicklee.

- `scene.js` is the 3D room and Santa, built with three.js. After a change, run `npm i three esbuild` in this folder and `npx esbuild scene.js --bundle --minify --outfile=scene.bundle.js`.
- `film.js` and `film.html` hold the shots, captions and flat scenes. Every time in them is a film second.
- `score.py` writes the music and `mix.py` places the voice, music and effects. If you move a shot, move its sounds here too.
- `python3 score.py`, then `bash build.sh`, renders `Quicklee-Christmas-Santa.mp4`. It needs node with Playwright, python3 with numpy and mido, ffmpeg, and the Ubuntu packages `fluidsynth` and `fluid-soundfont-gm`.

The tune is Jingle Bells (1857, public domain), arranged here and played with the MIT-licensed FluidR3 instruments. The voice (Asher) and the three effects come from ElevenLabs on its free plan. Check its licence terms before publishing. The clients and files on screen are made up.
