# Quicklee · Without the chase · V3

The 21.6-second edit renders at 3840 × 2160 and 60 fps. It keeps the 900 ms approval hold at 12.9–13.8 seconds. The closing search bar types quicklee.pro and the arrow presses on the final sound cue.

## Visuals

The dashboard, projects, delivery, review and approval views use V2’s actual light-mode demo captures with an animated cursor and progress ring. The artwork around the screens is illustrative. Geist letter masks reveal the app’s sky texture, with a moving crop and a subtle shadow for light backgrounds. File cards, the frame and search bar use translucent surfaces with bright inner rims and reflections based on Quicklee’s pop-glass and menu-glass styles. The vignette is strongest around the portal.

## Render

Run these commands here on macOS with the Xcode command line tools and FFmpeg with libx264 installed. Keep V2 and the parent logo artwork alongside this folder. No browser or running Quicklee server is required. The scripts overwrite the V3 outputs.

```sh
bash render.sh
bash score.sh
bash export.sh
```

The glass layers are included as PNGs. To regenerate them after editing the gradients run `node surfaces.cjs` first with the client dependencies installed. The soundtrack uses the original V2 WAV retimed in three sections with short crossfades, plus synthesized typing and button sounds.
