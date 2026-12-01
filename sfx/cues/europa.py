"""Sound for sims/europa (Europe records, English), keyed to the narration word timings.

    python3 -m sfx sfx/cues/recordes.py

Plucked bed in D (100 bpm), a whoosh for every flight between countries,
a pop for every flag, clinks for the clocks and pyramids, one riser into the
final question.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, pad, pop, riser, whoosh

TIMELINE = "sims/europa/timeline.json"
OUT = "out/europa/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/europa/narracao-fit-words.json", encoding="utf-8"))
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

FLAGS = [(0, "france"), (0, "germany"), (0, "ukraine"), (1, "mont"), (1, "elbrus"), (1, "russia"), (2, "monaco"), (3, "iceland"), (4, "norways"),
         (5, "finland"), (6, "netherlands"), (7, "switzerland"), (8, "luxembourg"), (9, "andorra"), (10, "belgium"), (11, "portugal"),
         (12, "denmark"), (13, "italy"), (14, "czechs"), (15, "poland"), (16, "albania"), (17, "ireland")]
LABELS = [(0, "ukraine"), (2, "crowded"), (3, "four"), (4, "coastline"), (4, "two"), (5, "ninety"), (6, "below"), (7, "four"), (8, "richest"),
          (8, "free"), (9, "two"), (10, "five"), (11, "twelve"), (12, "oldest"), (13, "unesco"), (14, "beer"), (15, "castle"), (16, "seventy"), (17, "snakes")]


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
    for t0 in (W(0, "its") - 0.3, W(1, "its") - 0.2, W(3, "iceland") - 0.6, W(18, "these") - 0.6):
        put(t0, whoosh(0.9, 400, 2600, peak=0.6), 0.08)
    # Monaco crowd squeezes in
    for i in range(7):
        put(W(2, "most") + i * 0.06, pop(500 + i * 40, 900 + i * 60, dur=0.1), 0.06)
    # four greetings
    for i in range(4):
        put(W(7, "four") + i * 0.15, blip([523.25, 659.25, 783.99, 1046.5][i], dur=0.25, tau=0.08), 0.1)
    # bunkers drop
    for i in range(12):
        put(W(16, "built") + rnd.random() * 1.2, click(500 + rnd.random() * 200, dur=0.05), 0.08)
    # end: every flag back up, riser into the question
    for i in range(16):
        put(W(18, "every") + i * 0.05, pop(500 + i * 25, 1000 + i * 40, dur=0.1), 0.05)
    put(W(18, "real") - 0.5, riser(W(18, "which") - W(18, "real") + 0.5, f0=300, f1=3000), 0.08)
    put(W(18, "which"), chime([587.33, 739.99, 880.0, 1174.66], dur=2.0, tau=0.7), 0.14)
