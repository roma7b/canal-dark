"""Record new takes of some lines and keep, for each, the one whose last word is clearest.

    ELEVEN_...=... python3 scripts/voice_retake.py sims/sleepfall 2 3

Rewrites <dir>/narracao.mp3 and narracao-words.json; run voice_fit.py and voice_check.py afterwards.
Use the same ELEVEN_* settings as the original scripts/tts.py run.
"""
import base64
import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import tts  # noqa: E402

d, todo = Path(sys.argv[1]), [int(a) for a in sys.argv[2:]]
SR = tts.SR
lines = tts.read_text(d / "narracao.md").split("\n")
words = json.loads((d / "narracao-words.json").read_text(encoding="utf-8"))
dec = lambda args, data=None: np.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", *args, "-f", "s16le", "-ar", str(SR), "-ac", "1", "pipe:1"], input=data, capture_output=True, check=True).stdout, np.int16)
audio = dec(["-i", str(d / "narracao.mp3")])


def ending(x, ws):
    """Level of the last word relative to the loudest moment of the line, in dB."""
    f = x.astype(np.float32) / 32768
    lv = lambda t: 20 * np.log10(np.sqrt((f[int(t * SR):int((t + 0.05) * SR)] ** 2).mean() + 1e-12))
    end = max(lv(t) for t in np.arange(max(0, ws[-1]["a"] - 0.03), min(ws[-1]["b"], len(f) / SR) - 0.05, 0.025))
    return end - max(lv(t) for t in np.arange(0, ws[-1]["a"], 0.025))


def take(job):
    i, seed, text, stab = job
    p = {"text": text, "model_id": tts.MODEL, "voice_settings": {**tts.SETTINGS, "stability": stab}, "language_code": tts.LANG, "seed": seed}
    if i > 0:
        p["previous_text"] = lines[i - 1]
    if i + 1 < len(lines):
        p["next_text"] = lines[i + 1]
    r = tts.call(p, "mp3_44100_128")
    x = dec(["-f", "mp3", "-i", "pipe:0"], base64.b64decode(r["audio_base64"]))
    ws = tts.words_from_alignment(text, r["alignment"])
    return ending(x, ws), x, ws


parts, out, pos = [], [], 0.0
starts = [next(w["a"] for w in words if w["line"] == i) for i in range(len(lines))] + [len(audio) / SR]
for i, line in enumerate(lines):
    ws = [{**w, "a": w["a"] - starts[i], "b": w["b"] - starts[i]} for w in words if w["line"] == i]
    x = audio[int(starts[i] * SR):int(starts[i + 1] * SR)]
    if i in todo:
        s = tts.SETTINGS["stability"]
        jobs = [(i, 11, line, s), (i, 12, line, s + 0.15), (i, 13, line.rstrip(".") + "!", s), (i, 14, line.rstrip(".") + "!", s + 0.15)]
        with ThreadPoolExecutor(3) as ex:  # the plan allows 3 requests at a time
            takes = list(ex.map(take, jobs))
        k = max(range(4), key=lambda j: min(takes[j][0], -3) - 0.5 * (j > 1))  # -3 dB is clear enough: then prefer the calm reading
        print(f"  line {i}: endings {[round(t[0]) for t in takes]} dB, kept take {k + 1}")
        _, x, tw = takes[k]
        x = np.concatenate([x, np.zeros(int(tts.GAP * SR), np.int16)])
        ws = [{**t, "line": i} for t in tw]  # the line may have been reworded in narracao.md
        ws[-1]["w"] = line.split()[-1]
    parts.append(x)
    out += [{**w, "a": round(w["a"] + pos, 3), "b": round(w["b"] + pos, 3)} for w in ws]
    pos += len(x) / SR
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", "-", "-b:a", "192k", str(d / "narracao.mp3")], input=np.concatenate(parts).tobytes(), check=True)
(d / "narracao-words.json").write_text(json.dumps(out, ensure_ascii=False, indent=0), encoding="utf-8")
