set -eo pipefail
clang++ -std=c++17 -O3 sound.cpp -o /private/tmp/qlsound
/private/tmp/qlsound | ffmpeg -v error -f f32le -ar 48000 -ac 2 -i - -c:a pcm_s24le -y /private/tmp/Quicklee.wav
ffmpeg -v error -i /private/tmp/quicklee-silent.mp4 -i /private/tmp/Quicklee.wav -c:v copy -c:a aac -b:a 320k -movflags +faststart -y Quicklee-4K.mp4
ffmpeg -v error -i Quicklee-4K.mp4 -vf scale=1920:1080:flags=lanczos -c:v libx264 -crf 16 -preset veryfast -c:a copy -movflags +faststart -y Quicklee-1080p.mp4
