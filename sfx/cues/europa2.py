"""Sound for sims/europa (Europe part 2, English), keyed to the narration word timings.

    python3 -m sfx sfx/cues/recordes.py

Plucked bed in D (100 bpm), a whoosh for every flight between countries,
a pop for every flag, clinks for the clocks and pyramids, one riser into the
final question.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, pad, pop, riser, whoosh

TIMELINE = "sims/europa2/timeline.json"
OUT = "out/europa2/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/europa2/narracao-fit-words.json", encoding="utf-8"))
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

FLAGS = [(0, "turkiye"), (2, "moldova"), (3, "georgia"), (4, "armenia"), (5, "romania"), (6, "bulgaria"), (7, "cube"), (8, "came"),
         (9, "austria"), (10, "spain"), (11, "greece"), (12, "estonia"), (13, "belgium"), (13, "netherlands")]
LABELS = [(0, "turkiye"), (0, ("tallest", 1)), (1, "part"), (1, "last"), (2, "two"), (2, "hundred"), (3, "eight"), (4, "fifty"), (5, "heaviest"),
          (6, "six"), (7, "invented"), (8, "necktie"), (9, "seventeen"), (10, "seventeen"), (11, "banned"), (12, "vote"), (13, "baarle"), (14, "front")]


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
    for t0 in (W(1, "you") - 0.3, W(2, "moldova") - 0.6, W(10, "spain") - 0.6, W(12, "estonia") - 0.5, W(13, "strangest") - 0.3, W(15, "which") - 0.4):
        put(t0, whoosh(0.9, 400, 2600, peak=0.6), 0.08)
    # tall people pop up (rising pitch)
    put(W(0, "turkiye") - 0.2, pop(300, 900, dur=0.3), 0.14)
    put(W(0, "tallest", 1) - 0.1, pop(350, 1000, dur=0.3), 0.14)
    # bottles clink, gold clinks, cube clicks
    for i in range(5):
        put(W(2, "wine") + i * 0.07, blip(1900 + i * 150, dur=0.1, tau=0.03), 0.07)
    for i in range(6):
        put(W(6, "gold") + i * 0.06, blip(2600 + rnd.random() * 1200, dur=0.12, tau=0.03), 0.06)
    for i in range(6):
        put(W(7, "cube") + i * 0.09, click(1200 + (i % 2) * 300, dur=0.03), 0.1)
    # the strange one: suspense riser into Baarle, then a boing on the door
    put(W(13, "strangest") - 0.2, riser(W(13, "baarle") - W(13, "strangest") + 0.2, f0=300, f1=2000), 0.07)
    put(W(14, "decides"), pop(800, 300, dur=0.25), 0.14)
    # end: every flag back up, chime on the question
    for i in range(14):
        put(W(15, "which") + i * 0.05, pop(500 + i * 25, 1000 + i * 40, dur=0.1), 0.05)
    put(W(15, "three"), chime([587.33, 739.99, 880.0, 1174.66], dur=2.0, tau=0.7), 0.14)
