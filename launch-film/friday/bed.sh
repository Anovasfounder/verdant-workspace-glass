set -eo pipefail
clang++ -std=c++17 -O3 score.cpp -o /private/tmp/friday-score
/private/tmp/friday-score | ffmpeg -v error -f f32le -ar 48000 -ac 2 -i - -c:a pcm_s24le -y Bed.wav
ffmpeg -hide_banner -i Bed.wav -af ebur128=peak=true -f null - 2>&1 | tail -14
