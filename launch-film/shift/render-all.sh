set -eo pipefail
cd "$(dirname "$0")"
python3 shots.py
bash bed.sh
bash mix.sh
for part in 0:144 144:240 240:675 675:1032;do
 bash part.sh "${part%:*}" "${part#*:}"
done
bash export.sh
ffmpeg -v error -ss 29.21 -i Quicklee-Shift-4K.mp4 -frames:v 1 -vf scale=1920:1080 -y Poster.png
ffmpeg -v error -i Quicklee-Shift.srt -y Quicklee-Shift.vtt
python3 preview.py
bash light.sh
