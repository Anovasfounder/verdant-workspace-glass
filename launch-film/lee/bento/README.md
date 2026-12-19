# Lee Deep · Bento

The 26-second film uses the Quicklee demo captures in the parent directory. The headline, the four glass module tiles and the ending search field are animated editorial graphics. The Follow-ups and Money close-ups sample the actual UI.

## Motion study

- 06a13f, 2.05–3.05s. The three tall cards keep their silhouette while their contents transition in different directions. The lower panel moves first. The Lee grid holds the four icons in view as their labels grow out from them.
- 9fbaaf, 1.55–2.85s and 4.6–5.8s. The rotating plus drops to anchor a list, and the next line of text becomes the center of a subscription card. The Lee version uses the same center for the question, the aside and Lee's entrance.
- ad7a1e, 0.04–1.04s and 2.42–3.62s. The date shrinks into a calendar. A central action stretches, then splits into controls. The Lee edit uses a short stagger on individual letters, a longer settle on cards and a split on the Money view.
- ef4adc, 7.55–8.95s. The library fills in sequence, then its tiles compress to a single action. In the Lee edit the four cards converge 68 ms apart. A rising sequence of short tones follows the analysis steps.

## Rebuild

On macOS, start in launch-film/lee. The previous voice-cut/Mira setup supplies Kokoro, its voice weights and the Python modules. The .npy files are the selected synthetic takes. To regenerate the takes run the optional act.py command before mixing. Keep script.txt and the line timing arrays in sync.

```sh
cd bento
bash letters.sh
# Optional fresh synthesis
# python3 act.py script.txt audition.wav
bash bed.sh
bash mix.sh
cd ..
bash bento/render.sh
bash bento/export.sh
```

The clean narration includes shaped breath sounds. Mix.wav adds the score and interaction sounds. The separate SRT uses the brand spelling. Social is a reduced-size 1080p encode. QuickTime carries PCM stereo.
