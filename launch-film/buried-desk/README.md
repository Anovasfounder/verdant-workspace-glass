# The buried desk: motion test

A 6.6-second test of the next Quicklee film's look and story, for the owner to approve. A freelancer is buried by office objects; the pile is pulled into the laptop; the desk is clear. It has effects only: no voice, music or product screen yet.

`before.jpg` and `after.jpg` were generated with ElevenLabs. The person is not real. Everything else is cut from those two pictures.

Needs python3 with numpy and opencv, node with Playwright, and ffmpeg. Run from this folder:

1. `python3 plate.py` makes the empty set with the tired person.
2. `python3 cut.py` cuts the pile into pieces.
3. `node render.cjs FRAMES range 0 396 3` renders into an existing empty folder.
4. `python3 mix.py && bash enc.sh FRAMES` adds the sound and writes the MP4.

`film.html` holds the timing. If the landing times change, update `hits.json` from `window.HITS`; the sound uses it.

Check ElevenLabs' licence terms before publishing: the pictures and sounds were made on its free plan.
