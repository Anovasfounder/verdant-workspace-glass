# Michelangelo launch film

A mini documentary: in 1506 Michelangelo went back to his client, Pope Julius II, day after day for his money, and was turned away.

- `voice.mp3` is the narration (Asher, ElevenLabs free plan: check its licence terms before publishing). `words.json` has the start and end of each word. "Quicklee" is spelled "Quickly" there so it is said correctly.
- Main source: his letter to Giuliano da Sangallo, 2 May 1506, in J. A. Symonds, *The Life of Michelangelo Buonarroti* (Project Gutenberg 11242): "At last, on Friday morning, I was sent away, or plainly turned out of doors." The narration shortens this; show the exact words on screen. The five horsemen and the sale of his goods come from his later letter in the same book.
- 85%: Remote, Contractor Management Report 2025, freelancers paid late "at least some of the time". Show the source and those words on screen.
- Pictures are from Wikimedia Commons: Daniele da Volterra's portrait of Michelangelo, *The Creation of Adam*, and a photo of the Sistine Chapel. Check the photo's author and licence before publishing.

- `ceiling.jpg` is not used in the film.

## Film

`Quicklee-Michelangelo-Launch.mp4`: 55 s, 1920x1080, 60 fps, with sound.

Credit to include when posting: St Peter's Basilica footage by Quahadi, Wikimedia Commons ("Bazilika sv. Petra, Vatikan 092619.webm"), CC BY 4.0, cropped, slowed and graded. It is also on the end card.

- The basilica footage is modern and sets the mood. It is not the room where Michelangelo waited.
- Horses: Eadweard Muybridge, published 1887, public domain ("Muybridge race horse.webm").
- Pope: Raphael's portrait of Julius II, 1511, public domain.
- A clip from San Pietro in Vincoli was left out because its CC BY-SA licence could apply to the whole film.
- App screens are from the Quicklee demo workspace, with sample names and amounts.

## Rebuild

Extract the clips into `c/` as numbered 30 fps JPEGs: from the basilica file `door` (77.4 s), `wide` (146), `dome` (103), `apse` (0.3), `vault` (148.2), and `horse` from the horse file. Copy `adam.jpg` into `a/`. Then run four `node render.cjs N 3300 4` (N = 0 to 3), `join.py`, `mix.py`, and encode with ffmpeg. `mix.py` uses a hit sound from `launch-film/version-6/sound/`.
