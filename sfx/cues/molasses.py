"""Sound for shorts3d molasses (the 1919 Boston molasses flood), keyed to the narration word timings.

    python3 -m sfx sfx/cues/molasses.py

A low plucked bed in D minor: uneasy on the hook and the tank, a riser and a hit when the tank bursts, a rumble under the
wave, near silence on "died", sticky plops in the glue, surf and gulls at the harbor (it brightens to F on "summer"),
gavels in court, and a light F major for the last line with a stamp on "sign" and a chime on "today".
"""
import json
import random
import unicodedata

import numpy as np

from sfx.synth import SR, bandnoise, blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "shorts3d/stories/molasses/timeline.json"
OUT = "out/molasses/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("shorts3d/stories/molasses/narracao-fit-words.json", encoding="utf-8"))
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


DM = [73.42, 146.83, 174.61, 220.0, 293.66]
BB = [58.27, 116.54, 174.61, 233.08, 293.66]
GM = [98.0, 146.83, 196.0, 233.08, 293.66]
A = [55.0, 110.0, 164.81, 220.0, 277.18]
F = [87.31, 174.61, 220.0, 261.63, 349.23]
C = [65.41, 130.81, 196.0, 261.63, 329.63]
CH = {"DM": DM, "BB": BB, "GM": GM, "A": A, "F": F, "C": C}
ARP = {"DM": [293.66, 349.23, 440.0, 349.23], "BB": [293.66, 349.23, 466.16, 349.23], "GM": [293.66, 392.0, 466.16, 392.0],
       "A": [277.18, 329.63, 440.0, 329.63], "F": [349.23, 440.0, 523.25, 440.0], "C": [329.63, 392.0, 523.25, 392.0]}
BEAT = 60 / 96


def rumble(dur):
    """a low rolling roar that swells and fades"""
    n = int(dur * SR)
    x = bandnoise(n, lambda k: 90 + 140 * np.sin(np.pi * k / n), q=0.5)
    t = np.arange(n) / SR
    e = np.minimum(1, t / 0.4) * np.minimum(1, (dur - t) / 0.9) * (0.75 + 0.25 * np.sin(t * 2 * np.pi * 3.1))
    return x * e / (np.abs(x).max() + 1e-9)


def surf(dur):
    """a slow wave swell"""
    n = int(dur * SR)
    x = bandnoise(n, lambda k: 500 + 700 * k / n, q=0.6)
    t = np.arange(n) / SR
    e = np.sin(np.pi * t / dur) ** 2
    return x * e / (np.abs(x).max() + 1e-9)


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(19)
    UNEASY, SLY, DARK, SAD, BRIGHT = ["DM", "BB", "GM", "A"], ["DM", "GM", "DM", "A"], ["DM", "BB", "A", "DM"], ["DM", "BB"], ["F", "C", "DM", "BB"]
    burst = W(4, 'burst')
    died = W(5, 'twentyone')
    secs = [(0.0, UNEASY, 1), (L(1)[0] - 0.15, SLY, 1), (L(4)[0] - 0.15, DARK, 0), (burst, DARK, 1), (died - 0.1, SAD, 0),
            (L(6)[0] - 0.15, SAD, 1), (W(6, 'summer') - 0.1, BRIGHT, 1), (L(7)[0] - 0.15, DARK, 1), (W(7, 'judge') - 0.1, BRIGHT, 1),
            (L(8)[0] - 0.15, BRIGHT, 1)]
    chords, arp_on = [], []
    for si, (t0, prog, arp) in enumerate(secs):
        t1 = secs[si + 1][0] if si + 1 < len(secs) else dur
        arp_on.append((t0, t1, arp))
        t, i = t0, 0
        while t < t1:
            chords.append((t, prog[i % len(prog)]))
            t += min(4 * BEAT, t1 - t) if t1 - t > 0.3 else 4 * BEAT
            i += 1
    chord_at = lambda t: [k for t0, k in chords if t0 <= t][-1]
    plucks = lambda t: any(a <= t < b and on for a, b, on in arp_on)
    vol = envelope([(0, 0.8), (0.5, 1), (burst - 0.2, 1.1), (burst + 0.2, 0.6), (died, 0.45), (L(6)[0], 0.8), (dur - 0.6, 1.1), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(t0, CH[k]) for t0, k in chords], volume=vol, detune=0.5, tremolo=0.2), gain=0.03)
    k, t = 0, 0.0
    while t < dur - 0.3:
        key = chord_at(t)
        if plucks(t):
            put(t, blip(ARP[key][k % 4], dur=0.24, tau=0.07), 0.03 if k % 2 else 0.04, -0.25 if k % 2 else 0.25)
            if k % 2 == 0:
                put(t, blip(CH[key][0] * 2, dur=0.35, tau=0.12), 0.06 if k % 4 == 0 else 0.035)
        k += 1
        t += BEAT / 2

    # a whoosh on every cut (the harbor and the judge cut inside a line)
    for c in [L(1)[0], L(2)[0], L(3)[0], L(4)[0], L(5)[0], died, L(6)[0], W(6, 'harbor'), L(7)[0], W(7, 'judge'), L(8)[0]]:
        put(c - 0.35, whoosh(0.8, 300, 2200, peak=0.6), 0.07, rnd.uniform(-0.2, 0.2))

    def gavel(t, g=0.14):
        put(t, click(700, dur=0.05), g)
        put(t + 0.01, blip(110.0, dur=0.35, tau=0.12), g * 0.6)

    def plop(t, g=0.07):
        put(t, pop(180 + rnd.random() * 60, 70, dur=0.18), g, rnd.uniform(-0.3, 0.3))

    # the hook: the year pops, a rumble grows as the wave comes, the sign pops on "thirty-five"
    put(W(0, '1919'), pop(420, 900, dur=0.16), 0.09)
    put(W(0, 'wave') - 0.1, rumble(4.4), 0.11)
    put(W(0, 'swept'), whoosh(1.2, 200, 1400, peak=0.5), 0.08)
    put(W(0, 'thirtyfive') - 0.05, pop(460, 1000, dur=0.14), 0.09)
    # the tank: a low resonant boom on "giant", the gallons pop on "million"
    put(W(1, 'giant'), blip(55.0, dur=1.2, tau=0.5), 0.12)
    put(W(1, 'giant'), chime([220.0, 329.63], dur=1.0, tau=0.4), 0.03)
    put(W(1, 'million') - 0.05, pop(420, 900, dur=0.16), 0.09)
    # the leaks drip; the roller swishes the paint on; a sly slide on "show"
    for i in range(7):
        put(L(2)[0] + 0.15 + i * 0.42, pop(1300 + rnd.random() * 400, 600, dur=0.07), 0.05, rnd.uniform(-0.3, 0.3))
    p = W(2, 'painted')
    for i in range(4):
        put(p - 0.05 + i * 0.32, whoosh(0.3, 600, 1500, peak=0.5), 0.05, -0.2 + i * 0.12)
    put(W(2, 'show'), pop(300, 650, dur=0.3), 0.08)
    # the test: a small splash on "six", a gauge tick up to "water"
    put(W(3, 'six'), pop(900, 500, dur=0.1), 0.07)
    put(W(3, 'six') + 0.06, bandnoise(int(0.18 * SR), lambda k: 2500, q=1.2) * np.linspace(1, 0, int(0.18 * SR)) * 0.5, 0.05)
    for i in range(6):
        put(W(3, 'water') - 0.6 + i * 0.1, click(1500 + i * 120, dur=0.02), 0.04)
    put(W(3, 'water'), chime([587.33, 880.0], dur=0.7, tau=0.25), 0.04)
    # the burst: rivets pop like gunshots, the riser, the hit and the roar
    for i in range(6):
        put(burst - 1.0 + i * 0.16 + rnd.random() * 0.04, click(2200 + rnd.random() * 800, dur=0.03), 0.09, rnd.uniform(-0.5, 0.5))
    put(burst - 1.3, riser(1.3, 200, 2600), 0.06)
    put(burst, impact(1.4), 0.2)
    put(burst + 0.05, rumble(2.2), 0.12)
    # the wave: the roar under the street, a crash on "flattened", the sign pops on "feet"
    put(L(5)[0] - 0.1, rumble(W(5, 'flattened') - L(5)[0] + 1.2), 0.13)
    put(W(5, 'feet') - 0.05, pop(460, 1000, dur=0.14), 0.08)
    put(W(5, 'flattened'), impact(1.2), 0.15)
    for i in range(5):
        put(W(5, 'flattened') + 0.05 + i * 0.09, click(900 + rnd.random() * 1500, dur=0.04), 0.05, rnd.uniform(-0.5, 0.5))
    # died: just a low note
    put(died + 0.05, blip(73.42, dur=1.6, tau=0.7), 0.08)
    # the glue: slow sticky plops, a stretch on "thick", a plop on "glue"
    t = L(6)[0] + 0.2
    while t < W(6, 'harbor') - 0.3:
        plop(t)
        t += 0.55 + rnd.random() * 0.2
    put(W(6, 'thick'), pop(140, 320, dur=0.45), 0.07)
    plop(W(6, 'glue'), 0.09)
    # the harbor: surf and gulls; brighter on "summer" with a chime
    h = W(6, 'harbor')
    put(h - 0.2, surf(2.6), 0.06, -0.2)
    for dt, pan in [(0.3, 0.5), (0.55, 0.5), (1.9, -0.4)]:
        put(h + dt, pop(1900, 1300, dur=0.22), 0.035, pan)
    put(W(6, 'summer'), chime([523.25, 659.25, 783.99], dur=1.0, tau=0.35), 0.06)
    # court: a gavel on "court", the bomb card pops on "anarchists", the judge's gavel and the card on "tank"
    gavel(W(7, 'court'))
    put(W(7, 'anarchists') - 0.05, pop(420, 900, dur=0.16), 0.09)
    gavel(W(7, 'judge') + 0.05, 0.12)
    gavel(W(7, 'tank', 0) - 0.02, 0.16)
    put(W(7, 'tank', 0), chime([698.46, 880.0], dur=0.8, tau=0.3), 0.05)
    # the end: the stamp on "sign", a riser into "today" and the chime on it
    s = W(8, 'sign')
    put(s, click(480, dur=0.06), 0.16)
    put(s + 0.04, blip(130.81, dur=0.45, tau=0.18), 0.08)
    e = W(8, 'today')
    put(e - 1.4, riser(1.4, 300, 3200), 0.05)
    put(e, chime([523.25, 659.25, 783.99, 1046.5], dur=1.6, tau=0.6), 0.12)
    for i, f in enumerate([1046.5, 1318.51, 1567.98]):
        put(e + 0.3 + i * 0.07, blip(f, dur=0.25, tau=0.08), 0.04, 0.3)
