# Quicklee Christmas film, second version: Santa just quit

25.8 seconds, 1920×1080 at 60 fps. The film opens on Santa's empty chair, shows why he quit, and brings him back once he has Quicklee. It is one continuous camera move with no hard cuts.

- `lines.py` places each line of the voice. Run it after a change to rewrite `cues.js`, which the picture and most sounds follow. The music is placed by hand in `score.py`.
- `scene.js` is the 3D studio and Santa, built with three.js. After a change, run `npm i three esbuild` in this folder and `npx esbuild scene.js --bundle --minify --outfile=scene.bundle.js`.
- `film.js` and `film.html` hold the camera path, captions and app screens.
- `python3 score.py`, then `bash build.sh`, renders `Quicklee-Santa-Quit.mp4`. It needs node with Playwright, python3 with numpy and mido, ffmpeg, and the Ubuntu packages `fluidsynth` and `fluid-soundfont-gm`.

The tune is Jingle Bells (1857, public domain), arranged here and played with the MIT-licensed FluidR3 instruments. The voice (Asher) and the three effects come from ElevenLabs on its free plan. Check its licence terms before publishing. The clients and files on screen are made up.
