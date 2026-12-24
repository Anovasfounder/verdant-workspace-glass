# Quicklee launch film, version 6

24.2 seconds, 1920×1080 at 60 fps. A faster cut of version 5 with a new hook, made after the owner asked for better pacing and an opening that stops the scroll.

The hook: ₹24,000 fills the screen, the invoice is sent, then the digits fall away on "nothing" and leave ₹0 in silence. The music drops at 4.0 seconds.

- `film6.html` draws the picture. The `SG` table near the end sets each cut: when it starts, which scene, where in that scene, and how fast it plays.
- `mix6.py` places the voice, music and effects. If you move a cut in `SG`, move its sounds here too.
- `bash build6.sh` renders `Quicklee-Launch-Film-V6.mp4`. It needs node with Playwright, python3 with numpy, and ffmpeg.

The app screens are Quicklee's own demo screens. The pictures, voice (Asher), music and effects were made with ElevenLabs on its free plan. Check its licence terms before publishing.
