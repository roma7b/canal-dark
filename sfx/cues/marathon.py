"""Sound for shorts3d marathon (the 1904 Olympic marathon in St. Louis), keyed to the narration word timings.

    python3 -m sfx sfx/cues/marathon.py

A bouncy plucked bed in C (a little ragtime) that sags into minor in the heat, when Lorz is found out and when Hicks staggers.
The starter's pistol, a car horn and its putter, a womp on "disaster", sizzling heat, a drip at the one water stop, dogs barking,
the crowd cheering, a scratch on "found out", glugs for the rat poison and the brandy, a slowed-down fanfare for the slowest
win, a stamp and a chime on "1968".
"""
import json
import random
import unicodedata

import numpy as np

from sfx.synth import SR, bandnoise, blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "shorts3d/stories/marathon/timeline.json"
OUT = "out/marathon/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("shorts3d/stories/marathon/narracao-fit-words.json", encoding="utf-8"))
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


C = [65.41, 130.81, 196.0, 261.63, 329.63]
F = [87.31, 174.61, 220.0, 261.63, 349.23]
G = [98.0, 146.83, 196.0, 246.94, 293.66]
AM = [55.0, 110.0, 164.81, 220.0, 261.63]
DM = [73.42, 146.83, 174.61, 220.0, 293.66]
E = [82.41, 164.81, 207.65, 246.94, 329.63]
CH = {"C": C, "F": F, "G": G, "AM": AM, "DM": DM, "E": E}
ARP = {"C": [261.63, 329.63, 392.0, 329.63], "F": [261.63, 349.23, 440.0, 349.23], "G": [246.94, 293.66, 392.0, 293.66],
       "AM": [261.63, 329.63, 440.0, 329.63], "DM": [293.66, 349.23, 440.0, 349.23], "E": [246.94, 329.63, 415.3, 329.63]}
MINORS = ("AM", "DM", "E")
BEAT = 60 / 120


def sizzle(dur):
    n = int(dur * SR)
    x = bandnoise(n, lambda k: 6500, q=1.4)
    t = np.arange(n) / SR
    e = np.sin(np.pi * t / dur) * (0.7 + 0.3 * np.sin(t * 2 * np.pi * 11))
    return x * e / (np.abs(x).max() + 1e-9)


def crowd(dur):
    """a cheering crowd: a swell of mid noise with a wobble"""
    n = int(dur * SR)
    x = bandnoise(n, lambda k: 900 + 500 * np.sin(k / SR * 9), q=0.5)
    t = np.arange(n) / SR
    e = np.minimum(1, t / 0.25) * np.minimum(1, (dur - t) / 0.8) * (0.8 + 0.2 * np.sin(t * 2 * np.pi * 5.3))
    return x * e / (np.abs(x).max() + 1e-9)


def scratch(dur=0.35):
    n = int(dur * SR)
    x = bandnoise(n, lambda k: 1200 + 2400 * np.sin(np.pi * k / n), q=1.2)
    t = np.arange(n) / SR
    return x * np.minimum(1, t / 0.01) * np.minimum(1, (dur - t) / 0.05) / (np.abs(x).max() + 1e-9)


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(23)
    BOUNCE, HOT, SLY, SAD, BRIGHT = ["C", "AM", "F", "G"], ["AM", "F", "DM", "E"], ["DM", "AM", "E", "AM"], ["AM", "DM", "E", "AM"], ["F", "G", "C", "C"]
    secs = [(0.0, BOUNCE), (W(0, 'total') - 0.1, HOT), (L(3)[0] - 0.15, BOUNCE), (L(5)[0] - 0.15, BRIGHT), (L(6)[0] - 0.15, SLY),
            (L(7)[0] - 0.15, SAD), (L(8)[0] - 0.15, BRIGHT), (L(9)[0] - 0.15, BOUNCE)]
    chords = []
    for si, (t0, prog) in enumerate(secs):
        t1 = secs[si + 1][0] if si + 1 < len(secs) else dur
        t, i = t0, 0
        while t < t1:
            chords.append((t, prog[i % 4]))
            t += min(4 * BEAT, t1 - t) if t1 - t > 0.3 else 4 * BEAT
            i += 1
    chord_at = lambda t: [k for t0, k in chords if t0 <= t][-1]
    vol = envelope([(0, 0.8), (0.5, 1), (dur - 0.6, 1.1), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(t0, CH[k]) for t0, k in chords], volume=vol, detune=0.5, tremolo=0.2), gain=0.024)
    k, t = 0, 0.0
    while t < dur - 0.3:
        key = chord_at(t)
        swing = 0.06 if k % 2 else 0.0
        put(t + swing, blip(ARP[key][k % 4] * (2 if k % 8 >= 6 and key not in MINORS else 1), dur=0.18, tau=0.045), 0.032 if k % 2 else 0.042, -0.25 if k % 2 else 0.25)
        if k % 2 == 0:
            put(t, blip(CH[key][0] * 2, dur=0.26, tau=0.09), 0.06 if k % 4 == 0 else 0.035)
        k += 1
        t += BEAT / 2

    for c in [L(1)[0], L(2)[0], L(3)[0], L(4)[0], L(5)[0], L(6)[0], L(7)[0], L(8)[0], L(9)[0]]:
        put(c - 0.35, whoosh(0.8, 400, 2600, peak=0.6), 0.07, rnd.uniform(-0.2, 0.2))

    def horn(t, g=0.07):
        for i, (f0, f1) in enumerate([(220, 330), (330, 210)]):
            put(t + i * 0.22, pop(f0, f1, dur=0.24), g)

    def putter(t0, dur, g=0.05, pan=0.0):
        t = t0
        while t < t0 + dur:
            put(t, click(140 + rnd.random() * 30, dur=0.04), g, pan)
            t += 0.085

    def bark(t, g=0.08):
        put(t, pop(520 + rnd.random() * 80, 260, dur=0.09), g, rnd.uniform(-0.5, 0))
        put(t, click(900, dur=0.03), g * 0.6)

    def glug(t, n=3, g=0.06):
        for i in range(n):
            put(t + i * 0.13, pop(300 - i * 30, 140, dur=0.1), g)

    def womp(t, g=0.07):
        for i, f in enumerate([293.66, 277.18, 261.63]):
            put(t + i * 0.16, blip(f, dur=0.2, tau=0.08), g)
        put(t + 0.48, pop(246.94, 196.0, dur=0.6), g * 1.1)

    # the hook: the year pops, the starter's pistol on "marathon", the car roars past, a womp on "disaster"
    put(W(0, '1904'), pop(420, 900, dur=0.16), 0.09)
    put(W(0, 'marathon'), impact(0.5), 0.14)
    put(W(0, 'marathon'), click(2400, dur=0.03), 0.16)
    put(W(0, 'louis') - 0.05, pop(460, 1000, dur=0.14), 0.08)
    horn(W(0, 'total') - 0.6)
    putter(W(0, 'total') - 0.7, 1.3, 0.05, 0.4)
    put(W(0, 'total') - 0.4, whoosh(0.9, 200, 1200, peak=0.5), 0.08)
    womp(W(0, 'disaster') + 0.05)
    # heat: a sizzle, the sign pops on "ninety", a drip at the water stop
    put(L(1)[0], sizzle(2.4), 0.04)
    put(W(1, 'ninety') - 0.05, pop(420, 900, dur=0.16), 0.09)
    put(W(1, 'water') - 0.05, pop(460, 1000, dur=0.14), 0.08)
    for i in range(3):
        put(W(1, 'stop') + 0.1 + i * 0.35, pop(1500, 700, dur=0.07), 0.05)
    # thirst: a sly slide on "see", a dry pluck on "thirst"
    put(W(2, 'see'), pop(300, 650, dur=0.3), 0.07)
    put(W(2, 'thirst'), blip(130.81, dur=0.4, tau=0.15), 0.08)
    # the dogs: fast footsteps, barks, the sign pops on "mile"
    t = L(3)[0] + 0.1
    while t < L(3)[1] + 0.2:
        put(t, click(950 if int(t * 10) % 2 else 800, dur=0.03), 0.045, 0.2)
        t += 0.17
    for dt in [0.6, 0.85, 1.5, 1.7, 2.4, 2.55, 2.9]:
        bark(L(3)[0] + dt)
    put(W(3, 'mile') - 0.05, pop(460, 1000, dur=0.14), 0.08)
    # the car: the horn on "car", the putter as it drives off, the sign pops on "ten"
    put(W(4, 'quit'), pop(300, 200, dur=0.25), 0.06)
    putter(W(4, 'rode') - 0.6, 0.8, 0.04, -0.3)
    horn(W(4, 'car') - 0.05, 0.08)
    putter(W(4, 'car') + 0.3, L(4)[1] - W(4, 'car'), 0.05, 0.2)
    put(W(4, 'ten') - 0.05, pop(460, 1000, dur=0.14), 0.08)
    # the finish: a chime on "first", the crowd on "cheered"
    put(W(5, 'first'), chime([783.99, 1046.5], dur=0.8, tau=0.3), 0.06)
    put(W(5, 'cheered') - 0.15, crowd(1.8), 0.09)
    for i in range(10):
        put(W(5, 'cheered') + i * 0.12 + rnd.random() * 0.05, click(1800 + rnd.random() * 600, dur=0.02), 0.03, rnd.uniform(-0.5, 0.5))
    # the joke: a scratch on "found", the card pops on "joke" and a womp
    put(W(6, 'found') - 0.05, scratch(), 0.07)
    put(W(6, 'joke') - 0.05, pop(420, 900, dur=0.16), 0.09)
    womp(W(6, 'joke') + 0.25, 0.05)
    # Hicks: staggering steps, glugs for the poison and the brandy
    t = L(7)[0] + 0.2
    while t < L(7)[1]:
        put(t, click(700, dur=0.04), 0.04, -0.2)
        t += 0.42 + rnd.random() * 0.1
    put(W(7, 'rat') - 0.05, pop(420, 900, dur=0.16), 0.08)
    glug(W(7, 'poison'))
    glug(W(7, 'brandy'), 4, 0.055)
    # slow: a fanfare that runs out of steam on "slowest", the time card pops
    w = W(8, 'won')
    for i, f in enumerate([523.25, 659.25, 783.99]):
        put(w + i * 0.12, blip(f, dur=0.25, tau=0.08), 0.06)
    put(W(8, 'slowest') - 0.05, pop(420, 900, dur=0.16), 0.08)
    for i, f in enumerate([392.0, 349.23, 311.13, 261.63]):
        put(W(8, 'slowest') + 0.1 + i * 0.22, blip(f, dur=0.3, tau=0.12), 0.05)
    # the end: a stamp on "testing", a riser into "1968" and the chime on it
    put(W(9, 'testing'), click(480, dur=0.06), 0.14)
    put(W(9, 'testing') + 0.04, blip(130.81, dur=0.45, tau=0.18), 0.07)
    e = W(9, '1968')
    put(e - 1.2, riser(1.2, 300, 3200), 0.05)
    put(e, chime([523.25, 659.25, 783.99, 1046.5], dur=1.6, tau=0.6), 0.12)
    for i, f in enumerate([1046.5, 1318.51, 1567.98]):
        put(e + 0.3 + i * 0.07, blip(f, dur=0.25, tau=0.08), 0.04, 0.3)
