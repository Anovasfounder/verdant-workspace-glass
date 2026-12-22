#!/usr/bin/env bash
# Rebuilds the film. Needs node with Playwright, ffmpeg, python3 with numpy. Usage: bash build.sh WORK_DIR
set -euo pipefail
cd "$(dirname "$0")"; W="${1:?give an empty working folder}"; mkdir -p "$W/f"
FRAMES=816; JOBS=4; STEP=$((FRAMES / JOBS)); pids=()
python3 mix.py "$W/raw.wav"
for j in $(seq 0 $((JOBS - 1))); do node render.cjs "$W/f" range $((j * STEP)) $(((j + 1) * STEP)) 1 & pids+=($!); done
for p in "${pids[@]}"; do wait "$p"; done
LU=$(ffmpeg -hide_banner -nostats -i "$W/raw.wav" -af ebur128 -f null - 2>&1 | awk '/^ +I:/{v=$2} END{print v}')
GAIN=$(python3 -c "print(-14 - ($LU))")
ffmpeg -v error -y -i "$W/raw.wav" -af "volume=${GAIN}dB,alimiter=limit=0.8:level=0:attack=3:release=80" -ar 48000 "$W/mix.wav"
ffmpeg -v error -y -framerate 60 -i "$W/f/%06d.jpg" -i "$W/mix.wav" \
  -vf "noise=alls=4:allf=t,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -frames:v $FRAMES \
  -c:v libx264 -preset medium -crf 17 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -movflags +faststart Quicklee-Opening-V2.mp4
ffmpeg -v error -y -i Quicklee-Opening-V2.mp4 -vf "fps=30,scale=1280:-2" -c:v libvpx-vp9 -crf 33 -b:v 0 -row-mt 1 -cpu-used 4 -c:a libopus -b:a 128k Quicklee-Opening-V2-Preview.webm
