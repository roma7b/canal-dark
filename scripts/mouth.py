"""Mouth movement for a character who tells the story himself.

    python3 scripts/mouth.py sims/hammer      (after voice_fit.py)

Reads <dir>/narracao-fit.wav and narracao-fit-words.json, writes <dir>/boca.json with two lists at 30 fps:
open (0..1, how loud the voice is) and speaking (0..1, eased around each phrase). Used by the sim to drive `jaw`.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

d, FPS, SR = Path(sys.argv[1]), 30, 24000
raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(d / "narracao-fit.wav"), "-af", "highpass=f=250,lowpass=f=3500", "-f", "s16le", "-ar", str(SR), "-ac", "1", "pipe:1"], capture_output=True, check=True).stdout
x = np.frombuffer(raw, np.int16).astype(np.float32) / 32768
words = json.loads((d / "narracao-fit-words.json").read_text(encoding="utf-8"))
n = int(len(x) / SR * FPS) + 1
rms = np.array([np.sqrt(np.mean(np.square(x[max(0, int((i - 0.6) / FPS * SR)):int((i + 0.6) / FPS * SR) + 1])) + 1e-12) for i in range(n)])
level = np.clip(rms / np.percentile(rms[rms > rms.max() * 0.08], 88), 0, 1) ** 0.7
on = np.zeros(n)
for w in words:
    on[int(max(0, w["a"] - 0.05) * FPS):int((w["b"] + 0.08) * FPS) + 1] = 1
k = np.array([0.25, 0.5, 0.25])
on = np.convolve(np.pad(on, 1, mode="edge"), k, "valid")
(d / "boca.json").write_text(json.dumps({"fps": FPS, "open": [round(float(v), 2) for v in level * (on > 0)], "speaking": [round(float(v), 2) for v in on]}))
print(f"{n} frames, mean opening while speaking {level[on > 0.9].mean():.2f}")
