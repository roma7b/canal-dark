"""Sound for shorts3d monopoly (Lizzie Magie's Landlord's Game, the hand-drawn copies, Darrow's sale), keyed to the narration word timings.

    python3 -m sfx sfx/cues/monopoly.py

A light plucked bed that turns minor when the tenants go broke, when Darrow sells the game and when Lizzie gets $500.
Dice on the board, a stamp on the patent, bills fluttering into the landlord's pile, a sad slide on "broke", pencil scratches
for the hand-drawn boards, waves and gulls on the boardwalk, footsteps and a register ding for the sale, a shower of coins
on "millionaire", a thud on "no royalties", and a riser into the last word with a chime on it.
"""
import json
import random
import unicodedata

import numpy as np

from sfx.synth import SR, bandnoise, blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "shorts3d/stories/monopoly/timeline.json"
OUT = "out/monopoly/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("shorts3d/stories/monopoly/narracao-fit-words.json", encoding="utf-8"))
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
AM = [55.0, 110.0, 164.81, 220.0, 261.63]
F = [87.31, 174.61, 220.0, 261.63, 349.23]
G = [98.0, 146.83, 196.0, 246.94, 293.66]
DM = [73.42, 146.83, 174.61, 220.0, 293.66]
E = [82.41, 164.81, 207.65, 246.94, 329.63]
CH = {"C": C, "AM": AM, "F": F, "G": G, "DM": DM, "E": E}
ARP = {"C": [329.63, 392.0, 523.25, 392.0], "AM": [329.63, 440.0, 523.25, 440.0], "F": [349.23, 440.0, 523.25, 440.0],
       "G": [293.66, 392.0, 493.88, 392.0], "DM": [293.66, 349.23, 440.0, 349.23], "E": [329.63, 415.3, 493.88, 415.3]}
MINORS = ("AM", "DM", "E")
BEAT = 60 / 112


def scratch(dur):
    """pencil on paper: bursts of bright noise"""
    n = int(dur * SR)
    x = bandnoise(n, lambda k: 3800 + 900 * np.sin(k / SR * 23), q=1.6)
    t = np.arange(n) / SR
    e = (0.55 + 0.45 * np.sin(t * 2 * np.pi * 7.5)) * np.minimum(1, t / 0.02) * np.minimum(1, (dur - t) / 0.05)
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
    rnd = random.Random(7)
    MAJOR, MINOR, SLY = ["C", "AM", "F", "G"], ["AM", "F", "DM", "E"], ["DM", "AM", "E", "AM"]
    secs = [(0.0, MAJOR), (W(2, 'until') - 0.1, MINOR), (L(4)[0] - 0.15, MAJOR), (L(5)[0] - 0.15, SLY), (L(6)[0] - 0.15, MAJOR),
            (L(7)[0] - 0.15, MINOR), (W(7, 'her') - 0.1, MAJOR)]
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
    mix.put_stereo(0, *pad(dur, [(t0, CH[k]) for t0, k in chords], volume=vol, detune=0.5, tremolo=0.2), gain=0.026)
    k, t = 0, 0.0
    while t < dur - 0.3:
        key = chord_at(t)
        put(t, blip(ARP[key][k % 4] * (2 if k % 8 >= 6 and key not in MINORS else 1), dur=0.2, tau=0.05), 0.034 if k % 2 else 0.044, -0.25 if k % 2 else 0.25)
        if k % 2 == 0:
            put(t, blip(CH[key][0] * 2, dur=0.3, tau=0.1), 0.06 if k % 4 == 0 else 0.035)
        k += 1
        t += BEAT / 2

    # a whoosh on every cut (two cuts fall inside a line: the boardwalk, the parlor at the end)
    for c in [L(1)[0], L(2)[0], L(3)[0], L(4)[0], W(4, 'in'), L(5)[0], L(6)[0], L(7)[0], W(7, 'her')]:
        put(c - 0.35, whoosh(0.8, 400, 2600, peak=0.6), 0.07, rnd.uniform(-0.2, 0.2))

    def clink(t, g=0.05):
        put(t, blip(rnd.choice([2093.0, 2349.3, 2637.0]), dur=0.18, tau=0.04), g, rnd.uniform(-0.3, 0.3))

    def flutter(t, g=0.035):
        put(t, whoosh(0.22, 1800, 4200, peak=0.5), g, rnd.uniform(-0.4, 0.4))

    def stamp(t, g=0.16):
        put(t, click(480, dur=0.06), g)
        put(t + 0.04, blip(130.81, dur=0.45, tau=0.18), g * 0.5)

    def womp(t, g=0.07):
        for i, f in enumerate([293.66, 277.18, 261.63]):
            put(t + i * 0.16, blip(f, dur=0.2, tau=0.08), g)
        put(t + 0.48, pop(246.94, 196.0, dur=0.6), g * 1.1)

    # the hook: dice rattle on the board, then the landlord's ding on "monopolies"
    for i in range(7):
        put(0.12 + i * 0.045, click(1700 + rnd.random() * 900, dur=0.02), 0.06, rnd.uniform(-0.2, 0.2))
    put(0.45, pop(260, 140, dur=0.08), 0.08)
    put(0.55, pop(240, 130, dur=0.08), 0.07)
    m = W(0, 'monopolies')
    put(m + 0.1, chime([1318.51, 1760.0], dur=0.7, tau=0.25), 0.06)
    for i in range(3):
        clink(m + 0.15 + i * 0.07, 0.04)
    # Lizzie: the year pops, the patent is stamped, a warm chime on "game"
    put(W(1, '1904'), pop(420, 900, dur=0.16), 0.09)
    stamp(W(1, 'patented') - 0.03)
    put(W(1, 'game'), chime([523.25, 659.25, 783.99], dur=1.0, tau=0.35), 0.06)
    # rent: bills flutter into the pile, houses pop as the landlord buys, a sad slide on "broke"
    t = W(2, 'paid') - 0.05
    while t < W(2, 'broke') + 0.15:
        flutter(t)
        if rnd.random() < 0.5:
            clink(t + 0.08, 0.03)
        t += 0.27
    for i in range(4):
        put(W(2, 'landlord') + i * 0.2, pop(500 + i * 60, 1000 + i * 80, dur=0.1), 0.06)
    put(W(2, 'everything') - 0.05, chime([1318.51, 1760.0], dur=0.6, tau=0.2), 0.05)
    put(W(2, 'broke'), impact(0.9), 0.1)
    womp(W(2, 'broke') + 0.12)
    # why: a low pluck on "unfair"
    put(W(3, 'unfair'), blip(130.81, dur=0.5, tau=0.2), 0.09)
    put(W(3, 'unfair'), pop(300, 200, dur=0.2), 0.05)
    # copies: pencils scratch while the boards are drawn, a pop on "hand"
    put(W(4, 'drew') - 0.15, scratch(1.0), 0.05, -0.3)
    put(W(4, 'boards') - 0.15, scratch(0.9), 0.05, 0.3)
    put(W(4, 'hand'), pop(500, 1100, dur=0.14), 0.08)
    # the boardwalk: waves and gulls, the city sign and the street sign pop
    b0 = W(4, 'in')
    put(b0 - 0.2, surf(2.4), 0.06, -0.2)
    put(b0 + 1.4, surf(2.0), 0.05, 0.2)
    for i, (dt, pan) in enumerate([(0.25, 0.5), (0.45, 0.5), (1.6, -0.4)]):
        put(b0 + dt, pop(1900, 1300, dur=0.22), 0.035, pan)
    put(W(4, 'atlantic') - 0.05, pop(420, 900, dur=0.14), 0.08)
    put(W(4, 'street') - 0.1, pop(460, 1000, dur=0.14), 0.09)
    put(W(4, 'street'), chime([659.25, 783.99, 1046.5], dur=0.8, tau=0.3), 0.05)
    # Darrow: footsteps up to the door, SOLD with a register ding, a sly slide on "invented"
    t = L(5)[0] + 0.2
    for i in range(7):
        put(t + i * 0.27, click(1000 if i % 2 else 820, dur=0.03), 0.06, -0.3 + i * 0.06)
    s = W(5, 'sold')
    stamp(s - 0.05, 0.14)
    put(s + 0.1, chime([1567.98, 2093.0], dur=0.8, tau=0.25), 0.06)
    put(W(5, 'invented'), pop(300, 650, dur=0.3), 0.08)
    # rich: a chime on the name, the riser into "millionaire", a shower of coins and sparkle
    put(W(6, 'monopoly'), chime([523.25, 659.25, 783.99], dur=0.8, tau=0.3), 0.05)
    r = W(6, 'millionaire')
    put(r - 1.2, riser(1.2, 300, 2600), 0.05)
    put(r, impact(1.0), 0.12)
    for i in range(16):
        clink(r + 0.05 + i * 0.055 + rnd.random() * 0.03, 0.045 * (1 - i / 24))
    put(r + 0.15, chime([783.99, 987.77, 1174.66, 1567.98], dur=1.4, tau=0.5), 0.07)
    # cash: $500 pops on "five", a thud and a sad slide on "no royalties"
    put(W(7, 'five'), pop(420, 900, dur=0.16), 0.1)
    put(W(7, 'royalties') - 0.05, impact(0.7), 0.09)
    womp(W(7, 'royalties') + 0.15, 0.06)
    # the end: a riser into the last word and the chime on it
    e = W(7, 'rich')
    put(e - 1.6, riser(1.6, 300, 3200), 0.05)
    put(e, chime([523.25, 659.25, 783.99, 1046.5], dur=1.6, tau=0.6), 0.12)
    for i, f in enumerate([1046.5, 1318.51, 1567.98]):
        put(e + 0.3 + i * 0.07, blip(f, dur=0.25, tau=0.08), 0.04, 0.3)
