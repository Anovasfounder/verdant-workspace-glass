#!/usr/bin/env bash
# bash build.sh → Quicklee-Christmas-Santa.mp4 (23.8 s, 1080p60, three samples a frame for motion blur).
set -e; cd "$(dirname "$0")"; N=1428; J=${JOBS:-4}
python3 mix.py >/dev/null; F=$(mktemp -d); echo "$F" > frames.txt
# interleaved chunks keep the slow 3D shots spread over all workers
for ((w=0;w<J;w++)); do (for ((c=w;c<J*6;c+=J)); do node render.cjs "$F" range $((N*c/(J*6))) $((N*(c+1)/(J*6))) 3; done) & P[w]=$!; done; for p in "${P[@]}"; do wait $p; done
LU=$(ffmpeg -hide_banner -nostats -i raw.wav -af ebur128 -f null - 2>&1 | awk '/^ +I:/{v=$2} END{print v}')
ffmpeg -v error -y -i raw.wav -af "volume=$(python3 -c "print(-14-($LU))")dB,alimiter=limit=0.8:level=0:attack=2:release=80" -ar 48000 mix.wav
ffmpeg -v error -y -framerate 180 -i "$F/%06d.jpg" -i mix.wav -vf "tmix=frames=3,select='eq(mod(n,3),2)',setpts=N/60/TB,noise=alls=2:allf=t,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -r 60 -frames:v $N -c:v libx264 -preset fast -crf 19 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -movflags +faststart Quicklee-Christmas-Santa.mp4
