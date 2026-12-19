set -eo pipefail
for spec in 1:1440 1440:801 2241:879; do
 file=/private/tmp/friday${spec%:*}.mp4
 n=$(ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 "$file")
 test "$n" = "${spec#*:}" || { echo "Frame count $n for $file"; exit 1; }
 echo "file '$file'"
done > /private/tmp/friday-list.txt
ffmpeg -v error -f concat -safe 0 -i /private/tmp/friday-list.txt -i Mix.wav -map 0:v -map 1:a -c:v copy -bsf:v "setts=pts=N*256:dts=N*256:duration=256" -video_track_timescale 15360 -c:a aac -b:a 288k -movflags +faststart -y Quicklee-Friday-4K.mp4
ffmpeg -v error -i Quicklee-Friday-4K.mp4 -i Mix.wav -map 0:v -map 1:a -vf 'scale=1920:1080:flags=lanczos' -c:v libx264 -preset fast -crf 18 -g 120 -c:a aac -b:a 192k -movflags +faststart -y Quicklee-Friday-Social.mp4
ffmpeg -v error -i Quicklee-Friday-Social.mp4 -i Mix.wav -map 0:v -map 1:a -c:v copy -c:a pcm_s16le -movflags +faststart -y Quicklee-Friday-QuickTime.mov
ffmpeg -v error -i Quicklee-Friday-Social.mp4 -i Mix.wav -map 0:v -map 1:a -vf 'fps=30,scale=1280:720:flags=lanczos' -c:v libvpx-vp9 -row-mt 1 -tile-columns 2 -threads 6 -speed 6 -crf 26 -b:v 0 -g 60 -c:a libopus -b:a 144k -y Quicklee-Friday-Preview.webm
ffmpeg -v error -i Quicklee-Friday-Social.mp4 -vf 'fps=30,scale=1280:720:flags=lanczos' -c:v libx264 -preset fast -crf 21 -g 60 -c:a copy -movflags +faststart -y Quicklee-Friday-Web.mp4
