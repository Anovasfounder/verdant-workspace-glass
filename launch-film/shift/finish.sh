set -eo pipefail
bash part.sh 144 240
mv /private/tmp/shift0.mp4 /private/tmp/shift-long.mp4
ffmpeg -v error -i /private/tmp/shift-long.mp4 -frames:v 144 -c copy -y /private/tmp/shift0.mp4
ffmpeg -v error -ss 10 -i /private/tmp/shift-long.mp4 -c copy -y /private/tmp/shift240.mp4
bash export.sh
