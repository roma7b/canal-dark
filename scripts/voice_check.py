"""Find lines whose last word fades out, and text that drifts from the voice.

    python3 scripts/voice_check.py sims/iceskid            # narracao.mp3 (before voice_fit)
    python3 scripts/voice_check.py sims/iceskid --fit      # narracao-fit.wav

The last word of a line should peak within 9 dB of the line's own level. Exit code 1 if something is wrong.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

d, fit = Path(sys.argv[1]), "--fit" in sys.argv
wav, js = (d / "narracao-fit.wav", d / "narracao-fit-words.json") if fit else (d / "narracao.mp3", d / "narracao-words.json")
SR = 16000
raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(wav), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
x = np.frombuffer(raw, np.float32)
words = json.loads(js.read_text(encoding="utf-8"))
db = lambda s: 20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-6) if len(s) else -120.0
peak = lambda a, b: max([db(x[int(t * SR):int((t + 0.05) * SR)]) for t in np.arange(a, max(a + 0.051, b - 0.05), 0.025)])
bad = words[-1]["b"] > len(x) / SR + 0.12
print(f"text ends {words[-1]['b']:.2f} s, audio {len(x) / SR:.2f} s{'  <<< OUT OF SYNC' if bad else ''}")
for line in sorted({w["line"] for w in words}):
    ws = [w for w in words if w["line"] == line]
    level, end = peak(ws[0]["a"], ws[-1]["a"]), peak(ws[-1]["a"] - 0.03, ws[-1]["b"])
    weak = end < level - 9
    bad |= weak
    print(f"  line {line}: peak {level:5.1f} dB, last word {end:5.1f} dB ({end - level:+.0f}){'  <<< FADES' if weak else ''}  {' '.join(w['w'] for w in ws)[-34:]}")
sys.exit(int(bad))
