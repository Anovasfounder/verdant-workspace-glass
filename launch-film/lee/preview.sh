set -eo pipefail
bash ../build.sh
/private/tmp/qlmotion 640 15 1380 30 | ffmpeg -v error -f rawvideo -s 640x360 -pix_fmt bgra -i - -vf "scale=280:158,tile=4x12:padding=2" -frames:v 1 -y /private/tmp/leecheck.jpg
