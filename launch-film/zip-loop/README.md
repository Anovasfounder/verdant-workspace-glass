# Zip loop: "12 apps. One tab."

6 seconds, 1080 x 1350, 60 fps, loops with no visible join. Twelve apps drop into a Quicklee pouch shaped like a browser tab, it zips shut, then bursts open again.

- `film.js` draws any moment from its time. Timings are at the top; the app list is `A`.
- `node render.cjs DIR` writes the 360 frames, `python3 mix.py out.wav` makes the sound, then join them with ffmpeg (H.264, yuv420p, AAC).
- `sound/zip.mp3` was made with ElevenLabs sound effects; `air` and `thud` come from our earlier films.
- `logos/`: each belongs to its owner (sources: Iconify logos, Simple Icons, Wikimedia Commons for UPI). They show the apps a founder juggles, not partners or integrations.
