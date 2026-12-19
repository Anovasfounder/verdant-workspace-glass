set -eo pipefail
ffmpeg -v error -ss 7.34 -i /private/tmp/hero0.mp4 -vf scale=1600:900 -frames:v 1 -y /private/tmp/hero-poster.png
node -e "require('../../client/node_modules/sharp')('/private/tmp/hero-poster.png').webp({quality:92}).toFile('Poster.webp')"
