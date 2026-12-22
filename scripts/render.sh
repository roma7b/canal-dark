#!/usr/bin/env bash
# Full render of a sim in four parallel parts, joined into out/<name>/<name>-silent.mp4 (1080x1920, 30 fps).
#   scripts/render.sh iceskid      then: scripts/mix.sh iceskid
set -euo pipefail
cd "$(dirname "$0")/.."
n=$1; o=out/$n/seg; mkdir -p "$o"
export CHROMIUM=${CHROMIUM:-/opt/pw-browsers/chromium}
node sims/build.mjs "$n"
total=$(python3 -c "import json;print(round(json.load(open('sims/$n/timeline.json'))['duration']*30))")
: > "$o/list.txt"; pids=()
for i in 0 1 2 3; do
  a=$((total * i / 4)); b=$((total * (i + 1) / 4))
  node sims/capture.mjs "$n" --size 1080x1920 --dpr 1 --fps 30 --crf 18 --from "$(python3 -c "print($a/30)")" --to "$(python3 -c "print($b/30)")" --out "$o/$i.mp4" > "$o/$i.log" 2>&1 &
  pids+=($!); echo "file '$PWD/$o/$i.mp4'" >> "$o/list.txt"
done
for p in "${pids[@]}"; do wait "$p"; done
ffmpeg -y -loglevel error -f concat -safe 0 -i "$o/list.txt" -c copy "out/$n/$n-silent.mp4"
got=$(ffprobe -v error -count_packets -show_entries stream=nb_read_packets -of csv=p=0 "out/$n/$n-silent.mp4")
echo "$n: $got of $total frames"; [ "$got" = "$total" ]
