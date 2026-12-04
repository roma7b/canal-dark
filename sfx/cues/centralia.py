"""Sound for sims/centralia (the town burning since 1962), keyed to the narration word timings.

    python3 -m sfx sfx/cues/centralia.py

Plucked bed in D (100 bpm), a long whoosh for every flight between facts,
a pop for every flag or prop, a click for every label, a chime on the last word.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, pad, pop, riser, whoosh

TIMELINE = "sims/centralia/timeline.json"
OUT = "out/centralia/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/centralia/narracao-fit-words.json", encoding="utf-8"))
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

POPS = [(0, 'town'), (2, 'centralia'), (3, 'cracks'), (3, 'boy'), (4, 'zip')]
LABELS = [(0, '1962'), (0, 'coal'), (1, 'still'), (2, 'centralia'), (2, 'thousand'), (3, 'smoke'), (3, 'twelve'), (4, 'paid'), (4, 'zip'), (5, 'five'), (6, 'experts'), (6, '250')]


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(3)
    prog = ["D", "BM", "G", "A"]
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

    for n, w in POPS:
        put(W(n, w), pop(420 + rnd.random() * 200, 900 + rnd.random() * 300, dur=0.16), 0.13, rnd.uniform(-0.3, 0.3))
    for n, w in LABELS:
        t0 = W(n, w)
        put(t0, click(2200, dur=0.03), 0.12)
        put(t0 + 0.03, blip(880.0, dur=0.15, tau=0.04), 0.06)
    put(W(0, "coal") - 0.6, whoosh(1.2, 400, 2600, peak=0.6), 0.08)
    put(L(1)[0] - 0.3, whoosh(0.9, 400, 2600, peak=0.6), 0.07)
    # fire: low rumble and crackle at the start and the end
    for t0, d in ((W(0, "fire"), L(2)[0] - W(0, "fire")), (W(6, "fire"), tl["duration"] - W(6, "fire") - 0.3)):
        put(t0, riser(d, f0=45, f1=70), 0.06)
        for i in range(int(d / 0.09)):
            put(t0 + i * 0.09 + rnd.random() * 0.05, click(700 + rnd.random() * 900, dur=0.02), 0.035)
    # the houses appear, then go one by one
    for i in range(10):
        put(W(2, "centralia") + i * 0.06, pop(500 + i * 30, 1000 + i * 40, dur=0.1), 0.05, rnd.uniform(-0.4, 0.4))
    for i in range(8):
        put(W(4, "paid") + i * 0.18, pop(900 - i * 50, 400 - i * 20, dur=0.12), 0.06, rnd.uniform(-0.4, 0.4))
    put(W(3, "sinkhole"), whoosh(0.6, 2000, 200, peak=0.3), 0.1)
    put(W(4, "zip"), click(500, dur=0.06), 0.2)
    put(W(6, "250"), chime([587.33, 739.99, 880.0, 1174.66], dur=2.0, tau=0.7), 0.12)
