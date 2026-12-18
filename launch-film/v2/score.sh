set -eo pipefail
clang++ -std=c++17 -O3 sound.cpp -o /private/tmp/quicklee-score
/private/tmp/quicklee-score | ffmpeg -v error -f f32le -ar 48000 -ac 2 -i - -c:a pcm_s24le -y Quicklee-v2.wav
ffmpeg -hide_banner -i Quicklee-v2.wav -af ebur128=peak=true -f null - 2>&1 | tail -14
