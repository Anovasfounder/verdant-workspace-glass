# Quicklee launch film, version 5

The whole film: 33.6 seconds, 1920×1080 at 60 fps. It follows the scene order, layouts and pace of the owner's reference ad, using Quicklee's own words, colours, artwork and sound. Nothing from the reference file is in this folder.

Status: the owner said to continue after seeing the first 13 seconds. The full film is now with them for review. Version 4 (`../deciding`) and the buried desk idea (`../buried-desk`) were both rejected.

- `film.html` draws the picture; `window.seek(seconds)` shows any moment.
- `mix.py` spaces the voice lines and lands the music's drop on the first logo and its last hit on the end card. If you move a word in `film.html`, move it here too.
- `bash build.sh` renders `Quicklee-Launch-Film.mp4`. It needs node with Playwright, python3 with numpy, and ffmpeg.

The scene photos and object photos come from pictures generated with ElevenLabs. The voice (Asher), music and effects are also from ElevenLabs, on its free plan. Check its licence terms before publishing.

The app screens are Quicklee's own demo screens from `client/public/landing/watch`.
