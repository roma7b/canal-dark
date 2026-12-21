#!/usr/bin/env bash
# Narration + effects + silent render -> videos/<name>.mp4 and posts/capa-<name>.png, then the loudness.
#   scripts/mix.sh iceskid
# Voice at -16 LUFS, effects 12 dB lower, master near -15 LUFS. No -shortest: it drops the last frames.
set -euo pipefail
cd "$(dirname "$0")/.."
n=$1; o=out/$n
ffmpeg -y -loglevel error -i "sims/$n/narracao-fit.wav" -af "loudnorm=I=-16:TP=-2:LRA=7" -ar 48000 -ac 2 "$o/voz-norm.wav"
ffmpeg -y -loglevel error -i "$o/voz-norm.wav" -i "$o/sfx.wav" -filter_complex "[1:a]aresample=48000,volume=-12dB[b];[0:a][b]amix=inputs=2:normalize=0:duration=longest,loudnorm=I=-14:TP=-2.5:LRA=9,volume=0.2dB,alimiter=limit=0.8:level=false[out]" -map "[out]" -ar 48000 "$o/mix2.wav"
ffmpeg -y -loglevel error -i "$o/$n-silent.mp4" -i "$o/mix2.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -movflags +faststart "videos/$n.mp4"
ffmpeg -y -loglevel error -i "videos/$n.mp4" -frames:v 1 "posts/capa-$n.png"
echo "$n $(ffmpeg -nostats -i "videos/$n.mp4" -af ebur128=peak=true -f null - 2>&1 | grep -E '^\s+(I:|Peak:)' | tr -s ' ' | tr '\n' ' ') $(ffprobe -v error -show_entries stream=codec_type,duration -of csv=p=0 "videos/$n.mp4" | tr '\n' ' ')"
