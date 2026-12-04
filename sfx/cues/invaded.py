"""Sound for sims/invaded (the 22 countries Britain never invaded), keyed to the narration word timings.

    python3 -m sfx sfx/cues/invaded.py

Plucked bed in D (100 bpm), a long whoosh for every flight between facts,
a pop for every flag or prop, a click for every label, a chime on the last word.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, pad, pop, riser, whoosh

TIMELINE = "sims/invaded/timeline.json"
OUT = "out/invaded/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/invaded/narracao-fit-words.json", encoding="utf-8"))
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

POPS = [(0, 'white'), (2, 'british'), (4, 'sweden'), (4, 'belarus'), (4, 'luxembourg'), (4, 'four'), (4, 'tiny'), (5, 'bolivia'), (5, 'paraguay'), (5, 'guatemala'), (6, 'mongolia'), (6, 'three'), (6, 'marshall')]
LABELS = [(0, 'white'), (0, 'fire'), (1, 'far'), (2, 'stuart'), (2, 'every'), (2, 'found'), (3, 'only'), (3, 'never'), (4, 'europe'), (5, 'americas'), (6, 'african'), (6, 'mongolia'), (6, 'marshall')]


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
    # flights
    for t0 in (W(1, "far"), L(4)[0] - 0.3, W(5, "just") - 0.6, W(6, "african") - 0.6, W(6, "central") - 0.5, W(6, "marshall") - 0.5, L(6)[1] + 0.1):
        put(t0, whoosh(0.9, 400, 2600, peak=0.6), 0.08)
    # fire crackle
    for i in range(14):
        put(W(0, "fire") + i * 0.07 + rnd.random() * 0.03, click(900 + rnd.random() * 900, dur=0.02), 0.05)
    put(W(0, "fire"), whoosh(1.0, 300, 1200, peak=0.2), 0.08)
    # 171 of 193 stamp
    put(W(2, "171"), click(500, dur=0.06), 0.2)
    put(W(2, "171"), pop(300, 700, dur=0.2), 0.12)
    # the 22 flash up together
    for i in range(22):
        put(W(3, "22") + i * 0.04, pop(500 + i * 25, 1000 + i * 30, dur=0.1), 0.05, rnd.uniform(-0.4, 0.4))
    # African flags
    for i in range(7):
        put(W(6, "seven") + i * 0.12, pop(420 + rnd.random() * 200, 900 + rnd.random() * 300, dur=0.14), 0.09, rnd.uniform(-0.3, 0.3))
    # payoff
    put(L(6)[1] + 0.6, chime([587.33, 739.99, 880.0, 1174.66], dur=2.0, tau=0.7), 0.14)
