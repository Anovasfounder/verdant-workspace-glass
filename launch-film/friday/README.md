# Friday, 5:58 PM

A 52-second Quicklee motion film for agency owners and freelancers. The owner starts with 24 tabs and a question about a payment. A real demo follow-up row for INV-014 provides the answer. The owner sends a reminder. There is no implied payment or automatic collection.

## Playback

Preview.html uses WebM with Opus and an MP4 fallback. It starts muted, respects reduced motion and restarts with sound when requested. The QuickTime copy uses PCM. The UHD master, social cut and web fallback use AAC.

## Sources and timing

Mira is Quicklee’s synthetic brand voice. The opening desk, example account digits, dialogue, draft and send animation are illustrative. Document, revision, payment methods, revenue and follow-up views use details from Quicklee demo assets. These span different clients. The time change from 5:58 to 5:59 is a narrative device. Music, cues and graphics are original. The Whop study informed the verb and icon transitions on white. No reference footage or soundtrack is embedded.

## Rebuild

From launch-film/friday with macOS command line tools, FFmpeg with VP9 and Opus, the client Sharp package and the local Mira runtime installed, run the following commands. The artwork also depends on sibling hero and paper assets.

    node assets.cjs
    bash bed.sh && bash mix.sh
    bash part.sh 0 1521
    bash part.sh 1521 3120
    bash refine.sh && bash export.sh
    ffmpeg -v error -i Quicklee-Friday.srt -y Quicklee-Friday.vtt
    ffmpeg -v error -ss 1.51 -i /private/tmp/friday0.mp4 -vf scale=1600:900 -frames:v 1 -y Poster.png
    python3 preview.py

The voice takes are stored as numbered arrays. To synthesize them again run python3 act.py script.txt audition.wav before mixing.
