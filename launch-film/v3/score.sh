set -eo pipefail
clang++ -O3 -std=c++17 foley.cpp -o /private/tmp/quicklee-v3-keys
/private/tmp/quicklee-v3-keys | ffmpeg -v error -i ../v2/Quicklee-v2.wav -f f32le -ar 48000 -ac 2 -i - -filter_complex "
[0:a]asplit=3[one][two][three];
[one]atrim=end=14.52248,asetpts=PTS-STARTPTS,atempo=1.124031,apad,atrim=end=12.92[b1];
[two]atrim=start=14.48:end=15.42,asetpts=PTS-STARTPTS[b2];
[three]atrim=start=15.378,asetpts=PTS-STARTPTS,atempo=1.102564,apad,atrim=end=7.82[b3];
[b1][b2]acrossfade=d=0.04[joined];
[joined][b3]acrossfade=d=0.04[bed];
[bed][1:a]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.87:level=false:latency=true,afade=t=out:st=21.45:d=0.15[a]" -map '[a]' -c:a pcm_s24le -y Quicklee-v3.wav
