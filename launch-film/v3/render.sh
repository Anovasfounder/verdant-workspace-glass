set -eo pipefail
bash ../build.sh
/private/tmp/qlmotion 3840 0 1296 1 | ffmpeg -loglevel error -f rawvideo -pix_fmt bgra -s 3840x2160 -framerate 60 -i - -vf 'scale=out_color_matrix=bt709,format=yuv420p' -c:v libx264 -preset ultrafast -crf 16 -g 120 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -y /private/tmp/quicklee-v3-silent.mp4
