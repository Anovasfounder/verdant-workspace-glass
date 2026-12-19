# Quicklee • Paper

The 100-second walkthrough follows an online store from an enquiry to a signed contract, approval and payment. The white canvas uses system display lettering with a Baskerville italic accent. The question, tabs, welcome stack, final draft and instant confirmations are editorial examples. The app panels come from Quicklee demo captures. Some account details vary between captures. The feature guide covers the smaller tools grouped in the film.

Preview.html loads the local WebM with Opus first and the MP4 as a fallback. The sound button restarts the film. QuickTime.mov has PCM audio. The 4K and social files have AAC. No production website files were changed.

## Rebuild on macOS

Run from launch-film/paper with the project's Sharp package, macOS compiler tools, FFmpeg and Mira runtime. The captured artwork is in the sibling hero, lee and v2 directories.

    node crops.cjs
    bash bed.sh && bash mix.sh
    bash part.sh 0 687
    bash part.sh 687 2940
    bash part.sh 2940 4500
    bash part.sh 4500 6000
    bash seal.sh && bash export.sh
    ffmpeg -v error -i Quicklee-Paper.srt -y Quicklee-Paper.vtt
    ffmpeg -v error -ss 9.36 -i /private/tmp/paper0.mp4 -vf scale=1600:900 -frames:v 1 -y Poster.png
    python3 preview.py

Regenerate the original synthetic narration takes if necessary with python3 act.py script.txt audition.wav. The timings in cut.py and the sound cues in score.cpp are specific to this edit.
