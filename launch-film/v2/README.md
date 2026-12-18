# Quicklee · Without the chase · Second cut

This 24-second cut uses 3× browser captures of the light theme at 1440 × 900 CSS pixels. The overview, project timeline, delivery list, review modal and approval confirmation are the local demo client’s actual screens. Camera moves, transitions and pointer movement are editorial. The approval progress stroke animates over a crop of the actual control, using the app’s 900 ms hold. The opening files are illustrative motion graphics.

The title layers were rendered in Chrome with Geist and Quicklee’s sky-type cloud texture. The meadow and cloud assets come from the app. The music and effects are synthesized in sound.cpp. No narration is included.

## Files

- Quicklee-v2-4K.mp4 is the native UHD 60 fps master with stereo AAC.
- Quicklee-v2-1080p.mov uses uncompressed stereo audio for playback in QuickTime.
- Quicklee-v2-1080p.mp4 is the smaller sharing copy.
- Quicklee-v2.wav is the complete stereo soundtrack.

## Render again

Run the following from this directory on macOS with Xcode Command Line Tools and FFmpeg installed. The included PNGs are sufficient. No server or sign-in is required for rendering.

```sh
bash render.sh
bash score.sh
bash export.sh
```

The commands overwrite the second cut. The first cut remains in the parent folder. Browser capture scripts document the production sources. They require the matching demo build on port 3815 and a local Chrome installation if recapturing.
