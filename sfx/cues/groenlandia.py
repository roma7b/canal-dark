"""Sound for sims/europa (Why America wants Greenland), keyed to the narration word timings.

    python3 -m sfx sfx/cues/recordes.py

Plucked bed in D (100 bpm), a whoosh for every flight between countries,
a pop for every flag, clinks for the clocks and pyramids, one riser into the
final question.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, pad, pop, riser, whoosh

TIMELINE = "sims/groenlandia/timeline.json"
OUT = "out/groenlandia/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/groenlandia/narracao-fit-words.json", encoding="utf-8"))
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

FLAGS = [(0, "greenland"), (1, "alaska"), (2, "denmark"), (5, "russia"), (5, "us"), (7, "caribbean")]
LABELS = [(0, "least"), (1, "1867"), (1, "william"), (2, "1946"), (2, "hundred"), (2, ("denmark", 1)), (3, "2019"), (3, "same"),
          (5, "shortest"), (6, "northernmost"), (6, "november"), (7, "1917"), (7, "twenty"), (7, "today")]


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
        t0 = W(n, *w) if isinstance(w, tuple) else W(n, w)
        put(t0, click(2200, dur=0.03), 0.12)
        put(t0 + 0.03, blip(880.0, dur=0.15, tau=0.04), 0.06)
    # big flights get a longer whoosh
    for t0 in (W(1, "alaska") - 0.6, W(1, "greenland") - 0.4, W(4, "want") - 0.3, W(6, "northernmost") - 0.5, W(7, "1917") - 0.9):
        put(t0, whoosh(0.9, 400, 2600, peak=0.6), 0.08)
    # cash and gold
    for i in range(6):
        put(W(2, "gold") - 0.1 + i * 0.06, blip(2600 + rnd.random() * 1200, dur=0.12, tau=0.03), 0.06)
    # no, and the sign
    put(W(2, "no"), blip(150.0, dur=0.3, tau=0.1), 0.18)
    put(W(3, "same"), click(600, dur=0.06), 0.2)
    put(W(3, "same") + 0.05, blip(130.0, dur=0.35, tau=0.12), 0.15)
    # the question: a clock in the quiet
    t = L(4)[0]
    while t < L(5)[0] - 0.1:
        put(t, click(1100, dur=0.04), 0.09)
        t += 0.5
    # the route draws over the pole
    put(W(5, "shortest"), whoosh(W(5, "pole") - W(5, "shortest") + 0.3, 500, 2400, peak=0.9), 0.07)
    # payoff
    put(W(7, "twenty") - 0.2, riser(W(7, "virgin") - W(7, "twenty") + 0.2, f0=260, f1=3000), 0.09)
    for i in range(6):
        put(W(7, "gold") + i * 0.06, blip(2600 + rnd.random() * 1200, dur=0.12, tau=0.03), 0.05)
    put(W(7, "virgin"), chime([587.33, 739.99, 880.0, 1174.66], dur=2.0, tau=0.7), 0.14)
