# Quicklee · From hello to paid

40 seconds, 16:9. The 4K master and 1080p sharing copy run at 60 fps. The 720p web cut runs at 30 fps and keeps the narration available. Open Preview.html beside the web MP4 and poster. It starts muted when motion preferences allow, includes English captions and offers jump points. The sound button restarts the story. The live site is unchanged.

## Source

The ten workspace sections use local demo imagery, including the invoice view of Money. The mobile layouts and landscapes come from Quicklee’s landing assets. Project approval and Lee use the existing demo captures. Glass keys, typography, callouts, the connected tools diagram and camera motion are editorial. Some features depend on plan. The guide expands abbreviated beats and includes the document tool catalogue. Mira is synthetic. No outside clip, music or narrator sample is in the export.

## Rebuild

Run from launch-film/hero on macOS with FFmpeg, Apple command line tools, the client dependencies and the existing Lee narration environment. Source images, takes and generated assets are included locally.

    node assets.cjs
    bash bed.sh && bash mix.sh
    bash part.sh 0 462
    bash part.sh 462 1756
    bash part.sh 1756 2400
    bash export.sh && python3 preview.py

Optional voice regeneration uses python3 act.py script.txt read.wav. The lines in cut.py refer to the line order in script.txt. The capture helper is only for the local demo. main.cjs and extra.cjs are the capture sequences for the workspace and additional tools. DocScreen uses steps.cjs.
