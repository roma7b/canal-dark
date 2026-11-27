"""Sound for sims/franklin (pilot, English), keyed to the narration word timings.

    python3 -m sfx sfx/cues/franklin.py

A light plucked bed in G (96 bpm) that stops for the suspense line, coin clinks
on every money beat, one riser into the payoff and one impact on "six million".
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, scratch, whoosh

TIMELINE = "sims/franklin/timeline.json"
OUT = "out/franklin/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/franklin/narracao-fit-words.json", encoding="utf-8"))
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
EM = [82.41, 123.47, 164.81, 196.0, 246.94]
C = [65.41, 130.81, 164.81, 196.0, 261.63]
D = [73.42, 146.83, 185.0, 220.0, 293.66]
AM = [55.0, 110.0, 164.81, 220.0, 261.63]
ARP = {
    "G": [392.0, 493.88, 587.33, 493.88],
    "EM": [329.63, 392.0, 493.88, 392.0],
    "C": [329.63, 392.0, 523.25, 392.0],
    "D": [369.99, 440.0, 587.33, 440.0],
    "AM": [329.63, 440.0, 523.25, 440.0],
}
BEAT = 60 / 96


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(5)

    def coins(t, n, spread=0.25, gain=0.07, f0=2600):
        for i in range(n):
            f = f0 + rnd.random() * 1800
            dt = rnd.random() * spread
            put(t + dt, blip(f, dur=0.12, tau=0.03), gain * (0.6 + 0.4 * rnd.random()), rnd.uniform(-0.5, 0.5))
            put(t + dt, click(f * 1.3, dur=0.02), gain * 0.5, rnd.uniform(-0.5, 0.5))

    def thump(t, g=0.3):
        put(t, blip(70.0, dur=0.3, tau=0.07), g)
        put(t, click(500, dur=0.05), g * 0.5)

    def woosh(t, g=0.09, pan=0.0):
        put(t - 0.15, whoosh(0.32, 2200, 500, peak=0.45), g, pan)

    # ---------------------------------------------------------- music bed
    sections = [
        (0, G, "G"), (L(1)[0], EM, "EM"), (L(2)[0], C, "C"), (L(3)[0], D, "D"), (L(4)[0], G, "G"),
        (L(5)[0], EM, "EM"), (L(6)[0], C, "C"), (L(7)[0], AM, "AM"), (L(8)[0], EM, "EM"), (L(9)[0], C, "C"),
        (W(9, "rest"), D, "D"), (L(10)[0], D, None), (L(11)[0], C, "C"), (L(12)[0], D, "D"), (W(12, "so"), EM, "EM"), (L(13)[0], G, "G"),
    ]
    vol = envelope([(0, 0.8), (0.5, 1), (L(10)[0], 1), (L(10)[0] + 0.3, 0.55), (L(11)[0], 0.55), (L(11)[0] + 0.4, 1), (dur - 0.6, 1.1), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(t, ch) for t, ch, _ in sections], volume=vol, detune=0.5, tremolo=0.2), gain=0.03)
    # plucked eighth notes and a soft bass pulse, silent on the suspense line
    for si, (t0, ch, key) in enumerate(sections):
        t1 = sections[si + 1][0] if si + 1 < len(sections) else dur - 0.3
        if key is None:
            continue
        k = 0
        t = t0
        while t < t1 - 0.05:
            note = ARP[key][k % 4] * (2 if key == "G" and si == len(sections) - 1 and k % 2 else 1)
            put(t, blip(note, dur=0.22, tau=0.06), 0.035 if k % 2 else 0.045, -0.25 if k % 2 else 0.25)
            if k % 4 == 0:
                put(t, blip(ch[0] * 2, dur=0.35, tau=0.12), 0.07)
            k += 1
            t += BEAT / 2

    # ---------------------------------------------------------- 0: the chest
    coins(0.05, 6, 0.6, 0.04)
    t_drop = W(0, "thousand") + 0.25
    put(t_drop, pop(320, 120, dur=0.18), 0.16)
    coins(t_drop + 0.05, 10, 0.3, 0.07)
    thump(W(0, "made"), 0.32)
    put(W(0, "nobody"), click(2300, dur=0.04), 0.3)
    put(W(0, "nobody") + 0.07, click(1500, dur=0.05), 0.3)
    put(W(0, "two"), pop(500, 900), 0.16)

    # ---------------------------------------------------------- 1-3: Paris, the book, the laugh
    woosh(L(1)[0], 0.1, -0.3)
    put(W(1, "fun"), pop(700, 1200, dur=0.12), 0.1)
    put(W(1, "fun") + 0.18, pop(800, 1400, dur=0.12), 0.08)
    put(W(1, "book"), whoosh(0.4, 1800, 300, peak=0.6), 0.08)
    put(L(2)[0] - 0.1, scratch(0.3), 0.12)
    put(W(2, "leaves") + 0.4, blip(3200, dur=0.15, tau=0.04), 0.1)
    a, b = W(2, "pile"), L(2)[1] + 0.4
    t, gap = a, 0.22
    while t < b:
        coins(t, 1, 0.0, 0.06)
        t += gap
        gap = max(0.045, gap * 0.85)
    for i in range(3):
        put(W(2, "leaves") + 0.3 + (i + 1) * 0.6, pop(500 + i * 150, 900 + i * 150), 0.09)
    woosh(L(3)[0], 0.1, 0.3)
    put(W(3, "joke"), pop(600, 1100), 0.12)
    woosh(W(3, "franklin"), 0.1, -0.3)
    put(W(3, "seriously"), blip(110.0, dur=0.6, tau=0.25), 0.2)

    # ---------------------------------------------------------- 4: the will, one rule
    put(W(4, "will"), scratch(W(4, "each") - W(4, "will") + 0.3), 0.1)
    put(W(4, "boston"), pop(600, 1000, dur=0.12), 0.08)
    put(W(4, "philadelphia"), pop(700, 1150, dur=0.12), 0.08)
    put(W(4, "one"), chime([587.33, 783.99], dur=0.9, tau=0.3), 0.08)

    # ---------------------------------------------------------- 5-6: the rule in the square
    woosh(L(5)[0], 0.1, 0.3)
    coins(W(5, "young") + 0.3, 5, 0.2, 0.06)
    put(W(5, "five"), pop(500, 950), 0.14)
    put(W(5, "touch") - 0.15, whoosh(0.3, 1500, 400, peak=0.5), 0.07)
    put(W(5, "hundred"), pop(450, 850), 0.14)
    put(W(6, "spend") - 0.2, whoosh(0.5, 900, 2600, peak=0.4), 0.08)
    coins(W(6, "spend"), 18, 1.0, 0.05)
    thump(W(6, "rest") + 0.15, 0.25)
    put(W(6, "another"), pop(500, 950), 0.13)

    # ---------------------------------------------------------- 7: Franklin dies, the borrower runs, the mess
    put(W(7, "dies"), chime([783.99, 659.25, 523.25], dur=1.6, tau=0.6), 0.07)
    a, b = W(7, "borrowers"), W(7, "mismanaged") + 0.3
    k = 0
    while a + k * 0.18 < b:
        put(a + k * 0.18, blip([196.0, 246.94][k % 2], dur=0.12, tau=0.03), 0.09, -0.3 + 0.6 * (k % 2))
        k += 1
    put(W(7, "mismanaged"), whoosh(0.9, 3000, 1200, peak=0.3), 0.07)
    coins(W(7, "mismanaged") + 0.2, 8, 0.8, 0.05, f0=1800)

    # ---------------------------------------------------------- 8: the year counter, behind the math
    a, b = W(7, "borrowers"), W(8, "ninety") + 0.15
    t = a
    while t < b:
        put(t, click(1900, dur=0.02), 0.05)
        t += 0.11
    put(W(8, "ninety") + 0.15, chime([987.77], dur=0.7, tau=0.2), 0.08)
    put(W(8, "fund"), pop(450, 850), 0.12)
    for i, f in enumerate([293.66, 277.18, 261.63, 233.08]):
        put(W(8, "behind") + 0.2 + i * 0.22, blip(f, dur=0.5 if i == 3 else 0.22, tau=0.18 if i == 3 else 0.07), 0.11)

    # ---------------------------------------------------------- 9-10: payout, the century passes, suspense
    put(W(9, "spend") - 0.2, whoosh(0.6, 900, 2600, peak=0.4), 0.08)
    coins(W(9, "spend"), 20, 1.2, 0.05)
    put(W(9, "cities"), pop(300, 600, dur=0.25), 0.12)
    a, b = W(9, "rest"), W(10, "clock") + 0.25
    put(a, whoosh(b - a, 300, 2400, peak=0.85), 0.07)
    t, gap = a, 0.16
    while t < b:
        put(t, click(1600 + 400 * ((t - a) / (b - a)), dur=0.02), 0.05)
        t += gap
        gap = max(0.05, gap * 0.95)
    put(W(10, "clock") + 0.25, chime([392.0, 587.33, 783.99], dur=1.2, tau=0.4), 0.1)
    t = L(10)[0]
    k = 0
    while t < L(11)[0] - 0.2:
        put(t, click(1200 if k % 2 else 900, dur=0.04), 0.1)
        t += 0.5
        k += 1
    for i in range(6):
        put(W(10, "out") + i * 0.07, click(700 + 120 * (i % 3), dur=0.03), 0.07)

    # ---------------------------------------------------------- 11-12: the explanation
    woosh(L(11)[0], 0.1, -0.3)
    gens = [(W(11, "money", 0), 1), (W(11, "beget", 0) + 0.15, 2), (W(11, "offspring"), 4), (W(11, "beget", 1) + 0.1, 8)]
    for gi, (t0, n) in enumerate(gens):
        for i in range(n):
            put(t0 + i * 0.04, pop(400 + gi * 180 + i * 30, 800 + gi * 220 + i * 40, dur=0.12), 0.1 / (1 + 0.15 * i))
    put(L(11)[1] + 0.1, whoosh(0.5, 2400, 600, peak=0.4), 0.09)
    put(W(12, "five"), pop(500, 950), 0.12)
    a, b = W(12, "five"), W(12, "own") + 0.2
    for i in range(15):
        put(a + (b - a) * i / 14, blip(392.0 * (2 ** (i / 12)), dur=0.14, tau=0.04), 0.06)
    for i in range(14):
        put(W(12, "doesn") + i * 0.04, click(2400, dur=0.015), 0.05)
    put(W(12, "curves") - 0.1, whoosh(0.8, 500, 3200, peak=0.8), 0.09)
    put(W(12, "curves") + 0.5, chime([587.33, 739.99, 880.0], dur=1.0, tau=0.35), 0.09)

    # ---------------------------------------------------------- 13: the payoff
    woosh(L(13)[0], 0.1, 0.3)
    put(W(13, "up"), click(2200, dur=0.04), 0.3)
    put(W(13, "up") + 0.06, pop(600, 300, dur=0.2), 0.12)
    t_six = W(13, "six")
    put(W(13, "gifts") - 0.4, riser(t_six - W(13, "gifts") + 0.4, f0=220, f1=3600), 0.12)
    put(t_six, impact(1.4), 0.4)
    coins(t_six, 60, 1.4, 0.05)
    t_dol = W(13, "dollars")
    put(t_dol, chime([392.0, 493.88, 587.33, 783.99], dur=1.8, tau=0.6), 0.16)
    coins(t_dol, 40, 1.0, 0.05)
