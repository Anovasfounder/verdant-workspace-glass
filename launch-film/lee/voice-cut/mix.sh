set -eo pipefail
python3 edit.py
ffmpeg -v error -i Mira-VO.wav -i ../Lee-Deep.wav -filter_complex "
[0:a]aresample=48000,highpass=f=76,equalizer=f=230:t=q:w=1:g=-1,equalizer=f=3300:t=q:w=1.2:g=1.3,acompressor=threshold=0.136:ratio=2.1:attack=10:release=85:makeup=1.45,pan=stereo|c0=c0|c1=c0,asplit=2[v][key];
[1:a]volume=0.46[mb];
[mb][key]sidechaincompress=threshold=.046:ratio=3.4:attack=9:release=265:makeup=1[low];
[v][low]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.84:level=false:latency=1[master]" -map "[master]" -ar 48000 -c:a pcm_s24le -y Mix.wav
ffmpeg -hide_banner -i Mix.wav -af ebur128=peak=true -f null - 2>&1 | tail -14
