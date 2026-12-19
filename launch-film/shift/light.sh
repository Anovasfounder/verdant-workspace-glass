set -eo pipefail
ffmpeg -v error -i Quicklee-Shift-Social.mp4 -vf 'scale=1280:720:flags=lanczos,hqdn3d=2.8:2:3:2' -c:v libx264 -preset veryfast -crf 23 -maxrate 2250k -bufsize 3600k -pix_fmt yuv420p -g 48 -c:a copy -movflags +faststart -y Quicklee-Shift-Light.mp4
