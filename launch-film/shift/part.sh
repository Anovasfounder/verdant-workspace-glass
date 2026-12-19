set -eo pipefail
bash build.sh
/private/tmp/shift 3840 "$1" "$2" 1 | ffmpeg -nostdin -v error -f rawvideo -pix_fmt bgra -s 3840x2160 -framerate 24 -i - -vf 'scale=out_color_matrix=bt709,format=yuv420p' -c:v libx264 -preset ultrafast -crf 15 -g 48 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -y "/private/tmp/shift$1.mp4"
