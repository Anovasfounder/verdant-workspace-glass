set -eo pipefail
for i in 0 462 1756; do echo "file '/private/tmp/hero$i.mp4'"; done > /private/tmp/quicklee-hero-list.txt
ffmpeg -nostdin -v error -f concat -safe 0 -i /private/tmp/quicklee-hero-list.txt -i Mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 288k -movflags +faststart -y Quicklee-Hero-4K.mp4
ffmpeg -nostdin -v error -i Quicklee-Hero-4K.mp4 -i Mix.wav -map 0:v -map 1:a -vf 'scale=1920:1080:flags=lanczos' -c:v libx264 -preset fast -crf 20 -g 120 -c:a aac -b:a 192k -movflags +faststart -y Quicklee-Hero-Social.mp4
ffmpeg -nostdin -v error -i Quicklee-Hero-Social.mp4 -i Mix.wav -map 0:v -map 1:a -vf 'fps=30,scale=1280:720:flags=lanczos' -c:v libx264 -preset medium -crf 22 -maxrate 1900k -bufsize 3300k -g 60 -c:a aac -b:a 128k -movflags +faststart -y Quicklee-Hero-Web.mp4
bash poster.sh
ffmpeg -v error -i Quicklee-Hero.srt -y Quicklee-Hero.vtt
