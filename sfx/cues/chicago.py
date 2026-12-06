"""Sound for shorts3d chicago (raising Chicago out of the mud, 1850s-60s), keyed to the narration word timings.

    python3 -m sfx sfx/cues/chicago.py

A plucked bed in G that turns minor for the mud and the cholera, brightens for the jacks and the open shops, and darkens for
the 1871 fire. Ratchet clicks whenever the jackscrews turn, squelches in the mud, a fly buzz for the sewage, a low bell for
the cholera, shovels and hammers for the new streets, a snore under the sleeping guests, a shop bell, rumbling rollers and
hooves for the moving houses, crackle and rumble for the fire, a stamp on "down".
"""
import json
import random
import unicodedata

import numpy as np

from sfx.synth import SR, bandnoise, blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "shorts3d/stories/chicago/timeline.json"
OUT = "out/chicago/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("shorts3d/stories/chicago/narracao-fit-words.json", encoding="utf-8"))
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


G = [98.0, 146.83, 196.0, 246.94, 293.66]
C = [65.41, 130.81, 196.0, 261.63, 329.63]
D = [73.42, 146.83, 220.0, 293.66, 369.99]
EM = [82.41, 164.81, 196.0, 246.94, 329.63]
AM = [55.0, 110.0, 164.81, 220.0, 261.63]
B7 = [61.74, 123.47, 185.0, 246.94, 311.13]
CH = {"G": G, "C": C, "D": D, "EM": EM, "AM": AM, "B7": B7}
ARP = {"G": [246.94, 293.66, 392.0, 293.66], "C": [261.63, 329.63, 392.0, 329.63], "D": [293.66, 369.99, 440.0, 369.99],
       "EM": [246.94, 329.63, 392.0, 329.63], "AM": [261.63, 329.63, 440.0, 329.63], "B7": [246.94, 311.13, 369.99, 311.13]}
MINORS = ("EM", "AM", "B7")
BEAT = 60 / 116


def norm1(x):
    return x / (np.abs(x).max() + 1e-9)


def squelch(dur=0.28):
    """a wet plop: a low pitch bend under a burst of muddy noise"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = 0.6 * norm1(bandnoise(n, lambda k: 500 - 300 * k / n, q=1.6)) + pop(260, 90, dur=dur)[:n]
    return norm1(x * np.exp(-t / (dur / 3)))


def buzz(dur):
    """a fly circling: a thin rasp that wobbles in pitch and loudness"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 210 + 25 * np.sin(2 * np.pi * 1.7 * t)
    ph = np.cumsum(f) / SR
    x = np.sign(np.sin(2 * np.pi * ph)) * 0.5 + 0.5 * np.sin(4 * np.pi * ph)
    e = np.minimum(1, t / 0.3) * np.minimum(1, (dur - t) / 0.4) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.9 * t) ** 2)
    return norm1(x * e)


def stink(dur):
    """a low queasy wobble"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.sin(2 * np.pi * (70 * t + 4 * np.sin(2 * np.pi * 0.7 * t))) + 0.4 * np.sin(2 * np.pi * 105 * t)
    return norm1(x * np.sin(np.pi * t / dur))


def bell(t0f, dur=2.4):
    """a low church bell: inharmonic partials with a slow decay"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = sum(a * np.sin(2 * np.pi * t0f * r * t) * np.exp(-t / (dur * d)) for r, a, d in
            [(0.5, 0.5, 0.6), (1.0, 1.0, 0.4), (1.19, 0.5, 0.3), (1.5, 0.35, 0.25), (2.0, 0.3, 0.2), (2.74, 0.2, 0.12)])
    return norm1(x * np.minimum(1, t / 0.004))


def dirt(dur=0.3):
    """a shovel of dirt landing"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    return norm1(bandnoise(n, lambda k: 1400 - 900 * k / n, q=0.6) * np.exp(-t / (dur / 3)) * np.minimum(1, t / 0.01))


def snore(dur):
    """slow breaths: noise swells with a low flutter"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = bandnoise(n, lambda k: 380, q=1.0) * (1 + 0.6 * np.sin(2 * np.pi * 28 * t))
    e = np.maximum(0, np.sin(2 * np.pi * t / 1.6)) ** 2
    return norm1(x * e * np.minimum(1, (dur - t) / 0.3))


def rumble(dur, fc=140):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = bandnoise(n, lambda k: fc + 40 * np.sin(k / SR * 3), q=0.7)
    return norm1(x * np.minimum(1, t / 0.4) * np.minimum(1, (dur - t) / 0.6))


def crackle(dur, rnd, rate=26):
    n = int(dur * SR)
    x = np.zeros(n)
    k = 0
    while k < n - 400:
        m = rnd.randint(40, 220)
        x[k:k + m] += rnd.uniform(0.3, 1.0) * rnd.choice([-1, 1]) * np.exp(-np.arange(m) / (m / 4))
        k += int(rnd.expovariate(rate) * SR) + 1
    t = np.arange(n) / SR
    return norm1(x * np.minimum(1, t / 0.5) * np.minimum(1, (dur - t) / 0.5))


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(31)
    BRIGHT, MUD, SAD, WORK, SLY, HAPPY, DARK = (["G", "C", "D", "G"], ["EM", "AM", "B7", "EM"], ["AM", "EM", "B7", "EM"],
                                                ["G", "C", "G", "D"], ["EM", "C", "D", "G"], ["C", "D", "G", "G"],
                                                ["EM", "C", "AM", "B7"])
    secs = [(0.0, BRIGHT), (L(1)[0] - 0.15, MUD), (L(2)[0] - 0.15, SAD), (L(3)[0] - 0.15, WORK), (L(4)[0] - 0.15, SLY),
            (L(5)[0] - 0.15, WORK), (L(7)[0] - 0.15, HAPPY), (L(8)[0] - 0.15, BRIGHT), (L(9)[0] - 0.15, DARK)]
    chords = []
    for si, (t0, prog) in enumerate(secs):
        t1 = secs[si + 1][0] if si + 1 < len(secs) else dur
        t, i = t0, 0
        while t < t1:
            chords.append((t, prog[i % 4]))
            t += min(4 * BEAT, t1 - t) if t1 - t > 0.3 else 4 * BEAT
            i += 1
    chord_at = lambda t: [k for t0, k in chords if t0 <= t][-1]
    fire0 = L(9)[0]
    vol = envelope([(0, 0.8), (0.5, 1), (fire0 - 0.2, 1), (fire0 + 0.4, 1.25), (dur - 0.6, 1.2), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(t0, CH[k]) for t0, k in chords], volume=vol, detune=0.5, tremolo=0.2), gain=0.024)
    k, t = 0, 0.0
    while t < dur - 0.3:
        key = chord_at(t)
        slow = t >= fire0
        if not slow or k % 2 == 0:
            put(t, blip(ARP[key][k % 4] * (2 if k % 8 >= 6 and key not in MINORS else 1), dur=0.18, tau=0.045),
                0.03 if k % 2 else 0.04, -0.25 if k % 2 else 0.25)
        if k % 2 == 0:
            put(t, blip(CH[key][0] * 2, dur=0.26, tau=0.09), 0.06 if k % 4 == 0 else 0.035)
        k += 1
        t += BEAT / 2

    for c in [L(n)[0] for n in range(1, 10)]:
        put(c - 0.35, whoosh(0.8, 400, 2600, peak=0.6), 0.07, rnd.uniform(-0.2, 0.2))

    def ratchet(t0, t1, g=0.035, every=0.14, pans=(0.0,)):
        t, i = t0, 0
        while t < t1:
            for j, p in enumerate(pans):
                put(t + j * 0.031, click(1300 + rnd.random() * 400, dur=0.025), g, p)
            if i % 4 == 3:
                put(t, click(520, dur=0.05), g * 1.2, pans[0])
            t += every
            i += 1

    def hooves(t0, t1, g=0.05, pan=0.3):
        t = t0
        while t < t1:
            put(t, click(620, dur=0.04), g, pan)
            put(t + 0.11, click(540, dur=0.04), g * 0.8, pan)
            t += 0.52

    # the hook: the sign pops, the jacks crank as the hotel rises, a riser into "air", a chime when grandma waves
    put(W(0, '1850s'), pop(420, 900, dur=0.16), 0.09)
    ratchet(0.25, 4.3, 0.03, pans=(-0.4, 0.4))
    put(W(0, 'lifted'), blip(98.0, dur=0.5, tau=0.2), 0.08)
    put(W(0, 'air') - 0.9, riser(0.9, 300, 2400), 0.04)
    put(W(0, 'people'), chime([783.99, 987.77, 1174.66], dur=0.9, tau=0.3), 0.06)
    # mud: a squelch on "swamp" and "mud", a stuck boot, flies and a queasy wobble on "sewage"
    put(W(1, 'swamp'), squelch(), 0.12)
    put(W(1, 'mud'), squelch(0.34), 0.13)
    put(W(1, 'mud') + 0.4, squelch(0.22), 0.08, -0.3)
    put(W(1, 'sewage') - 0.1, stink(1.6), 0.05)
    put(W(1, 'sewage'), buzz(L(1)[1] - W(1, 'sewage') + 0.6), 0.025, 0.35)
    # cholera: the sign pops, a low bell tolls on "cholera" and "fourteen"
    put(W(2, '1854'), pop(420, 900, dur=0.16), 0.08)
    put(W(2, 'cholera'), bell(196.0), 0.09)
    put(W(2, 'fourteen') - 0.05, pop(330, 700, dur=0.16), 0.06)
    put(W(2, 'people'), bell(196.0, 2.0), 0.06)
    # sewers: the pipes clunk down, shovels on "buried", hammers on "built", a little lift on "top"
    for i in range(3):
        put(W(3, 'sewers') + i * 0.22, pop(180, 90, dur=0.2), 0.08, -0.3 + i * 0.3)
    for i in range(4):
        put(W(3, 'buried') + i * 0.18, dirt(0.26 + rnd.random() * 0.1), 0.08, rnd.uniform(-0.3, 0.3))
    for i in range(4):
        put(W(3, 'built') + i * 0.16, click(880, dur=0.05), 0.08, 0.3)
    put(W(3, 'top'), pop(420, 900, dur=0.16), 0.07)
    # below: a sinking slide
    w = W(4, 'below')
    for i, f in enumerate([392.0, 349.23, 293.66]):
        put(w + i * 0.13, blip(f, dur=0.2, tau=0.08), 0.06)
    put(w + 0.39, pop(246.94, 146.83, dur=0.5), 0.06)
    # the hotel: the jacks crank from "jacked" to "inside", a snore under "slept"
    put(W(5, 'tremont') - 0.05, pop(460, 1000, dur=0.14), 0.07)
    ratchet(W(5, 'jacked') - 0.1, L(5)[1] + 0.3, 0.035, 0.13, pans=(-0.3, 0.3))
    put(W(5, 'guests') - 0.1, snore(L(5)[1] - W(5, 'guests') + 1.0), 0.05)
    # the block: six hundred men on six thousand jacks, the sign pops, a riser into "lift", a thump on "block"
    put(W(6, 'hundred') - 0.05, pop(420, 900, dur=0.16), 0.08)
    ratchet(W(6, 'turned') - 0.1, L(6)[1] + 0.2, 0.028, 0.1, pans=(-0.6, -0.2, 0.2, 0.6))
    put(W(6, 'thousand') - 0.05, pop(460, 1000, dur=0.14), 0.08)
    put(W(6, 'lift') - 0.8, riser(0.8, 300, 2600), 0.04)
    put(W(6, 'block'), impact(0.6), 0.1)
    # open: a shop bell
    put(W(7, 'shops'), chime([1318.51, 1567.98], dur=0.9, tau=0.25), 0.07, 0.2)
    put(W(7, 'closed') + 0.1, chime([1318.51, 1567.98], dur=0.9, tau=0.25), 0.05, 0.2)
    # rolling houses: a low rumble with creaks, hooves, the sign pops on "nine"
    r0 = L(8)[0]
    put(r0, rumble(L(8)[1] - r0 + 0.3, 120), 0.07, -0.1)
    for dt in np.arange(0.4, L(8)[1] - r0, 0.9):
        put(r0 + dt, pop(330 + rnd.random() * 60, 250, dur=0.18), 0.03, rnd.uniform(-0.3, 0.3))
    hooves(r0 + 0.2, W(8, 'visitor'), 0.045, 0.35)
    put(W(8, 'nine') - 0.05, pop(420, 900, dur=0.16), 0.09)
    # the fire: the sign pops, a boom on "fire", crackle and rumble to the end, a stamp on "down"
    put(W(9, '1871'), pop(420, 900, dur=0.16), 0.08)
    f = W(9, 'fire')
    put(f - 1.0, riser(1.0, 200, 1800), 0.04)
    put(f, impact(1.4), 0.15)
    put(f - 0.2, crackle(dur - f + 0.2, rnd), 0.06, 0.2)
    put(f, rumble(dur - f, 90), 0.08)
    e = W(9, 'down')
    put(e, click(480, dur=0.06), 0.14)
    put(e + 0.04, blip(98.0, dur=0.6, tau=0.25), 0.08)
    put(e, chime([392.0, 493.88, 587.33, 783.99], dur=1.4, tau=0.5), 0.07)
