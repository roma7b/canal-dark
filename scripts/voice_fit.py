"""Speed up a narration, add pauses before given lines and shorten long silences,
keeping word timings in sync.

    python3 scripts/voice_fit.py sims/loteria --speed 1.1 --pause 3=0.25 --pause 8=0.8
    python3 scripts/voice_fit.py sims/franklin --speed 1.12 --maxgap 0.24

Reads <dir>/narracao.mp3 + narracao-words.json, writes <dir>/narracao-fit.wav and
narracao-fit-words.json. Pitch is preserved (ffmpeg atempo).
"""
import argparse
import json
import subprocess
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument("dir")
ap.add_argument("--speed", type=float, default=1.0)
ap.add_argument("--pause", action="append", default=[], help="LINE=SECONDS of silence inserted before that line")
ap.add_argument("--maxgap", type=float, default=None, help="shorten every silence between words to at most this many seconds (before --speed)")
a = ap.parse_args()
d = Path(a.dir)
words = json.loads((d / "narracao-words.json").read_text(encoding="utf-8"))
pauses = {int(k): float(v) for k, v in (p.split("=") for p in a.pause)}

# cut points: the gap midpoint before each paused line (original timeline)
cuts = []
for line, sec in sorted(pauses.items()):
    first = next(w for w in words if w["line"] == line)
    prev = max((w for w in words if w["line"] < line), key=lambda w: w["b"])
    cuts.append(((prev["b"] + first["a"]) / 2, sec))

# removed spans: the middle of every silence longer than --maxgap
removed = []
if a.maxgap is not None:
    for w0, w1 in zip(words, words[1:]):
        gap = w1["a"] - w0["b"]
        if gap > a.maxgap + 0.02:
            mid, cut = (w0["b"] + w1["a"]) / 2, gap - a.maxgap
            removed.append((mid - cut / 2, mid + cut / 2))

# filter graph: kept pieces of the source with silence inserted at the cut points, then atempo
src = str(d / "narracao.mp3")
events = sorted([(c, "pause", sec) for c, sec in cuts] + [(r0, "skip", r1) for r0, r1 in removed])
parts, labels, pos = [], [], 0.0
def keep(t0, t1):
    i = len(parts)
    trim = f"atrim=start={t0:.4f}" + (f":end={t1:.4f}" if t1 is not None else "")
    parts.append(f"[0:a]{trim},asetpts=PTS-STARTPTS[s{i}]")
    labels.append(f"[s{i}]")
for t, kind, v in events:
    if t > pos:
        keep(pos, t)
        pos = t
    if kind == "pause":  # also when the cut falls inside a silence that --maxgap has just shortened
        i = len(parts)
        parts.append(f"anullsrc=r=44100:cl=mono,atrim=duration={v}[z{i}]")
        labels.append(f"[z{i}]")
    else:
        pos = v
keep(pos, None)
graph = ";".join(parts) + f";{''.join(labels)}concat=n={len(labels)}:v=0:a=1,atempo={a.speed}[out]"
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", src, "-filter_complex", graph, "-map", "[out]", "-ac", "1", "-ar", "48000", str(d / "narracao-fit.wav")], check=True)

def remap(t):
    shift = sum(sec for c, sec in cuts if t > c) - sum(min(t, r1) - r0 for r0, r1 in removed if t > r0)
    return round((t + shift) / a.speed, 3)

fit = [{**w, "a": remap(w["a"]), "b": remap(w["b"])} for w in words]
(d / "narracao-fit-words.json").write_text(json.dumps(fit, ensure_ascii=False, indent=0), encoding="utf-8")
print(f"{fit[-1]['b']:.2f} s")

dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(d / "narracao-fit.wav")], check=True, capture_output=True, text=True).stdout)
if fit[-1]["b"] > dur + 0.12:
    raise SystemExit(f"word timings end at {fit[-1]['b']:.2f} s but the audio lasts {dur:.2f} s: text and voice are out of sync")
