# Quicklee launch film, version 5

The first 13.2 seconds, 1920×1080 at 60 fps. It follows the scene order, layouts and pace of the owner's reference ad, using Quicklee's own words, colours, artwork and sound. Nothing from the reference file is in this folder.

Status: with the owner for review. Version 4 (`../deciding`) and the buried desk idea (`../buried-desk`) were both rejected.

- `film.html` draws the picture; `window.seek(seconds)` shows any moment.
- `mix.py` spaces the voice lines and lands the music's last hit on the logo. If you move a word in `film.html`, move it here too.
- `bash build.sh` renders `Quicklee-First-10-Seconds.mp4`. It needs node with Playwright, python3 with numpy, and ffmpeg.

The object photos are cut out of pictures generated with ElevenLabs. The voice (Asher), music and effects are also from ElevenLabs, on its free plan. Check its licence terms before publishing.
