#!/usr/bin/env bash
# Rebuilds the film. Needs node with Playwright, ffmpeg, python3 with numpy. Usage: bash build.sh WORK_DIR
set -euo pipefail
cd "$(dirname "$0")"; W="${1:?give an empty working folder}"; mkdir -p "$W/f"
FRAMES=600; SUB=6; JOBS=4; STEP=$((FRAMES / JOBS)); pids=()
for j in $(seq 0 $((JOBS - 1))); do node render.cjs "$W/f" range $((j * STEP)) $(((j + 1) * STEP)) $SUB & pids+=($!); done
for p in "${pids[@]}"; do wait "$p"; done
python3 sound.py "$W/raw.wav"
LU=$(ffmpeg -hide_banner -nostats -i "$W/raw.wav" -af ebur128 -f null - 2>&1 | awk '/^ +I:/{v=$2} END{print v}')
GAIN=$(python3 -c "print(-14 - ($LU))")
ffmpeg -v error -y -i "$W/raw.wav" -af "volume=${GAIN}dB,alimiter=limit=0.8:level=0:attack=2:release=60" -ar 48000 "$W/mix.wav"
ffmpeg -v error -y -framerate 360 -i "$W/f/%06d.jpg" -i "$W/mix.wav" \
  -vf "tmix=frames=$SUB,select='eq(mod(n,$SUB),$((SUB - 1)))',setpts=N/60/TB,noise=alls=5:allf=t,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -r 60 -frames:v $FRAMES \
  -c:v libx264 -preset slow -crf 18 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -t 10 -movflags +faststart Quicklee-Deciding-10s.mp4
ffmpeg -v error -y -i Quicklee-Deciding-10s.mp4 -vf "fps=30,scale=1280:-2" -c:v libvpx-vp9 -crf 31 -b:v 0 -row-mt 1 -c:a libopus -b:a 128k Quicklee-Deciding-Preview.webm
