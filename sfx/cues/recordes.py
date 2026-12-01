"""Sound for sims/recordes (country records, English), keyed to the narration word timings.

    python3 -m sfx sfx/cues/recordes.py

Plucked bed in D (100 bpm), a whoosh for every flight between countries,
a pop for every flag, clinks for the clocks and pyramids, one riser into the
final question.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, pad, pop, riser, whoosh

TIMELINE = "sims/recordes/timeline.json"
OUT = "out/recordes/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/recordes/narracao-fit-words.json", encoding="utf-8"))
LINES = {}
for w in WORDS:
    LINES.setdefault(w["line"], []).append(w)


def norm(s):
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if c.isalnum() and c.isascii())


def W(n, p, k=0):
    p = norm(p)
    return [w["a"] for w in LINES[n] if norm(w["w"]).startswith(p)][k]


def L(n):
    return LINES[n][0]["a"], LINES[n][-1]["b"]


D = [73.42, 146.83, 185.0, 220.0, 293.66]
BM = [61.74, 123.47, 146.83, 185.0, 246.94]
G = [98.0, 146.83, 196.0, 246.94, 293.66]
A = [55.0, 110.0, 164.81, 220.0, 277.18]
ARP = {"D": [293.66, 369.99, 440.0, 369.99], "BM": [246.94, 293.66, 369.99, 293.66], "G": [293.66, 392.0, 493.88, 392.0], "A": [277.18, 329.63, 440.0, 329.63]}
CH = {"D": D, "BM": BM, "G": G, "A": A}
BEAT = 60 / 100

FLAGS = [(0, "egypt"), (0, "sudan"), (1, "france"), (2, "sweden"), (3, "nepal"), (4, "maldives"), (5, "lesotho"), (6, "canada"),
         (7, "united"), (8, "china"), (8, "russia"), (9, "vatican"), (10, "india"), (11, "niger"), (12, "papua"), (13, "saudi"),
         (14, "dutch"), (15, "liechtenstein"), (15, "uzbekistan"), (16, "iceland"), (17, "south"), (18, "san")]
LABELS = [(0, "two"), (1, "twelve"), (2, "sixty"), (4, "two"), (5, "fourteen"), (6, "coastline"), (6, "lakes"), (7, "longest"), (8, "fourteen"),
          (9, "smallest"), (9, "fifteen"), (10, "one"), (11, "half"), (12, "eight"), (13, "permanent"), (14, "tallest"), (15, "two"),
          (16, "renewable"), (17, "twenty"), (18, "three")]


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(3)
    prog = ["D", "BM", "G", "A"]
    # chords change every bar of 4 beats
    t, i, chords = 0.0, 0, []
    while t < dur:
        chords.append((t, prog[i % 4]))
        t += 4 * BEAT
        i += 1
    vol = envelope([(0, 0.8), (0.5, 1), (dur - 3, 1), (dur - 0.4, 1.15), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(t0, CH[k]) for t0, k in chords], volume=vol, detune=0.5, tremolo=0.2), gain=0.028)
    k = 0
    t = 0.0
    while t < dur - 0.3:
        key = chords[min(len(chords) - 1, int(t / (4 * BEAT)))][1]
        put(t, blip(ARP[key][k % 4] * (2 if k % 8 >= 6 else 1), dur=0.2, tau=0.05), 0.04 if k % 2 else 0.05, -0.25 if k % 2 else 0.25)
        if k % 2 == 0:
            put(t, blip(CH[key][0] * 2, dur=0.3, tau=0.1), 0.06 if k % 4 == 0 else 0.035)
        k += 1
        t += BEAT / 2

    for n, w in FLAGS:
        t0 = W(n, w)
        put(t0 - 0.3, whoosh(0.35, 2400, 500, peak=0.5), 0.07, rnd.uniform(-0.4, 0.4))
        put(t0, pop(420 + rnd.random() * 200, 900 + rnd.random() * 300, dur=0.16), 0.13)
    for n, w in LABELS:
        put(W(n, w), click(2200, dur=0.03), 0.12)
        put(W(n, w) + 0.03, blip(880.0, dur=0.15, tau=0.04), 0.06)
    # big flights get a longer whoosh
    for t0 in (W(1, "country"), W(8, "china") - 0.6, W(12, "papua") - 0.6, W(15, "uzbekistan") - 0.3, W(19, "these") - 0.6):
        put(t0, whoosh(0.9, 400, 2600, peak=0.6), 0.08)
    # pyramids land
    for i in range(10):
        put(W(0, "two") - 0.3 + i * 0.05, click(700 + rnd.random() * 300, dur=0.04), 0.07)
    # clocks tick in
    a, b = W(1, "twelve"), W(1, "country")
    for i in range(12):
        put(a + (b - a) * i / 11, click(1800 + i * 60, dur=0.03), 0.1)
        put(a + (b - a) * i / 11 + 0.05, click(1300 + i * 40, dur=0.03), 0.07)
    # border trace
    put(W(7, "border"), whoosh(W(7, "longest") - W(7, "border") + 0.3, 600, 2200, peak=0.9), 0.06)
    # India crowd pops
    for i in range(9):
        put(W(10, "most") + i * 0.07, pop(500 + i * 40, 900 + i * 60, dur=0.1), 0.06)
    # end: every flag back up, riser into the question
    for i in range(16):
        put(W(19, "every") + i * 0.05, pop(500 + i * 25, 1000 + i * 40, dur=0.1), 0.05)
    put(W(19, "true") - 0.6, riser(W(19, "which") - W(19, "true") + 0.6, f0=300, f1=3000), 0.08)
    put(W(19, "which"), chime([587.33, 739.99, 880.0, 1174.66], dur=2.0, tau=0.7), 0.14)
