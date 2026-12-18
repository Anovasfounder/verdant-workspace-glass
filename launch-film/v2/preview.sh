set -eo pipefail
bash ../build.sh
/private/tmp/qlmotion 512 22 1440 30 | ffmpeg -loglevel error -f rawvideo -pix_fmt bgra -s 512x288 -i - -vf 'scale=256:144,tile=4x12:padding=2' -frames:v 1 -y /private/tmp/pass2.jpg
