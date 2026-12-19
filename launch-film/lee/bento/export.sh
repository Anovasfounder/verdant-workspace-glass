set -eo pipefail
ffmpeg -nostdin -v error -i /private/tmp/lee-bento-final.mp4 -i bento/Mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -disposition:a:0 default -movflags +faststart -y bento/Lee-Bento-4K.mp4
ffmpeg -nostdin -v error -i bento/Lee-Bento-4K.mp4 -i bento/Mix.wav -map 0:v -map 1:a -vf 'scale=1920:1080:flags=lanczos' -c:v libx264 -preset medium -crf 20 -tune animation -g 180 -pix_fmt yuv420p -c:a aac -b:a 192k -disposition:a:0 default -movflags +faststart -y bento/Lee-Bento-Social.mp4
ffmpeg -nostdin -v error -i bento/Lee-Bento-Social.mp4 -i bento/Mix.wav -map 0:v -map 1:a -c:v copy -c:a pcm_s16le -disposition:a:0 default -movflags +faststart -y bento/Lee-Bento-QuickTime.mov
