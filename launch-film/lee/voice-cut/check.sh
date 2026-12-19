set -eo pipefail
bash voice-cut/build.sh
for i in 66 340 1173 1340; do /private/tmp/lee-voice 1168 $i $((i+1)) 1; done | ffmpeg -v error -f rawvideo -s 1168x657 -pix_fmt bgra -i - -vf 'scale=656:369,tile=2x2:padding=3' -frames:v 1 -y /private/tmp/glasslee.jpg
