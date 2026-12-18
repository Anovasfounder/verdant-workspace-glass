# Quicklee · Without the chase

A 24-second client approval film, 16:9 at 60 frames per second. The Aether project and link illustrate the flow. The interface is a motion design adaptation. The approval ring follows the product’s 900 ms press duration.

## Rebuild on macOS

Install the Xcode Command Line Tools and FFmpeg with libx264. From this folder run `bash render.sh && bash mix.sh`. These commands replace the exports. The first script renders the native UHD animation. The second synthesizes the stereo score and effects at 48 kHz, adds them to the master and makes the smaller copy.

The animation lives in `film.cpp`. Edit `sound.cpp` to change the music and effects. Both use time in seconds. The render scripts use temporary files under /private/tmp. Keep a single render running at a time.

The Quicklee brand images and the two cloud photographs are derived from the app's public brand and landing folders. No reference footage or audio is included in the film.
