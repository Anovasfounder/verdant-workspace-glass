set -e
cd /private/tmp/qfr
for f in *.mp4;do echo "$f $(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,duration,avg_frame_rate -of csv "$f")"; if ! test -f "$f.jpg";then ffmpeg -v error -i "$f" -vf "fps=1,scale=170:94,tile=5x1:padding=2" -frames:v 1 -y "$f.jpg";fi;done
ffmpeg -v error -pattern_type glob -i '*.mp4.jpg' -vf "tile=1x$(ls *.mp4.jpg|wc -l|tr -d ' '):padding=4" -frames:v 1 -y /private/tmp/stock.jpg
