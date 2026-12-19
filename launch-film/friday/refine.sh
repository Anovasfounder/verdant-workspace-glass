set -eo pipefail
ffmpeg -v error -i /private/tmp/friday0.mp4 -frames:v 1440 -c copy -y /private/tmp/friday1.mp4
ffmpeg -v error -ss 12 -i /private/tmp/friday1521.mp4 -c copy -y /private/tmp/friday2241.mp4
bash part.sh 1440 2241
