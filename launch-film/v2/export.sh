set -eo pipefail
ffmpeg -loglevel error -i /private/tmp/quicklee-v2-silent.mp4 -i Quicklee-v2.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -profile:a aac_low -ar 48000 -ac 2 -b:a 320k -disposition:a:0 default -metadata:s:a:0 title='Music and effects' -movflags +faststart -y Quicklee-v2-4K.mp4
ffmpeg -loglevel error -i Quicklee-v2-4K.mp4 -i Quicklee-v2.wav -map 0:v:0 -map 1:a:0 -vf scale=1920:1080:flags=lanczos -c:v libx264 -crf 16 -preset veryfast -c:a pcm_s16le -disposition:a:0 default -movflags +faststart -y Quicklee-v2-1080p.mov
ffmpeg -v error -i Quicklee-v2-1080p.mov -i Quicklee-v2-4K.mp4 -map 0:v -map 1:a -c copy -disposition:a:0 default -movflags +faststart -y Quicklee-v2-1080p.mp4
