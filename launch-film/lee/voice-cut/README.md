# Lee Deep · Clear glass and voice

The 23-second film uses Quicklee's original demo screens and timing, a new blue and mint backdrop, San Francisco system lettering with translucent rim shading, refracting glass tiles and an original synthetic narrator. The supplied images were visual references. The lock screen’s proprietary rendering settings were not available.

The clock and UI are rendered at 3840 × 2160 and 60 fps. The end card and title cues use the final voice edit. Lee-Deep-Glass.srt is a separate caption file to preserve the title design.

## Rebuild the video

Run these commands from the parent launch-film/lee directory on macOS with Xcode command line tools and FFmpeg installed.

```sh
bash voice-cut/render.sh
bash voice-cut/export.sh
```

The compiled PNG layers and mixed sound are included. To regenerate graphic layers, run the following inside voice-cut with the app’s Node dependencies installed.

```sh
node backdrop.cjs
bash typography.sh
```

## Voice

See Mira/README.md for the reusable voice preset. The film uses edited takes selected from Mira-B.wav and takes.wav. Run bash mix.sh from voice-cut to rebuild the voice track and stereo mix over the original score. The other audition files are production tests.
