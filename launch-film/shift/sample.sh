set -eo pipefail
bash build.sh
/private/tmp/shift 640 "$1" "$2" "$3" | ffmpeg -v error -f rawvideo -pix_fmt bgra -s 640x360 -i - -vf "scale=320:180,tile=3x$4:padding=3:color=gray" -frames:v 1 -y /private/tmp/testshift.jpg
