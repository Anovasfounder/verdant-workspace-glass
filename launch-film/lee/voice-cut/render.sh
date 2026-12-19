set -eo pipefail
bash voice-cut/build.sh
/private/tmp/lee-voice 3840 0 1380 1 | ffmpeg -nostdin -v error -f rawvideo -pix_fmt bgra -s 3840x2160 -framerate 60 -i - -vf 'scale=out_color_matrix=bt709,format=yuv420p' -c:v libx264 -preset veryfast -crf 15 -g 120 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -y /private/tmp/lee-glass-final.mp4
