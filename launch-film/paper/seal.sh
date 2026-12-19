set -eo pipefail
bash part.sh 3780 3900
ffmpeg -v error -i /private/tmp/paper2940.mp4 -frames:v 840 -c copy -y /private/tmp/paper2941.mp4
ffmpeg -v error -ss 16 -i /private/tmp/paper2940.mp4 -c copy -y /private/tmp/paper3900.mp4
