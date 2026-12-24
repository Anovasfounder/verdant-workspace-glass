#!/usr/bin/env bash
# bash build.sh → Quicklee-First-10-Seconds.mp4 (13.2 s). Frames go to a new temporary folder.
set -e; cd "$(dirname "$0")"; F=$(mktemp -d); N=792; J=${JOBS:-4}
for ((i=0;i<J;i++)); do node render.cjs "$F" range $((N*i/J)) $((N*(i+1)/J)) 3 & P[i]=$!; done; for p in "${P[@]}"; do wait $p; done
python3 mix.py >/dev/null
LU=$(ffmpeg -hide_banner -nostats -i raw.wav -af ebur128 -f null - 2>&1 | awk '/^ +I:/{v=$2} END{print v}')
ffmpeg -v error -y -i raw.wav -af "volume=$(python3 -c "print(-14-($LU))")dB,alimiter=limit=0.8:level=0:attack=2:release=80" -ar 48000 mix.wav
ffmpeg -v error -y -framerate 180 -i "$F/%06d.jpg" -i mix.wav -vf "tmix=frames=3,select='eq(mod(n,3),2)',setpts=N/60/TB,noise=alls=2:allf=t,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -r 60 -frames:v $N -c:v libx264 -preset medium -crf 16 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -movflags +faststart Quicklee-First-10-Seconds.mp4
