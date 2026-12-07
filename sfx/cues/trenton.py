"""Sound for shorts3d trenton (Washington crosses the Delaware, Christmas 1776), keyed to the narration word timings.

    python3 -m sfx sfx/cues/trenton.py

A low, cold bed in D minor with a soft music-box line; wind under the night scenes (a gust storm on "storm"), a crackling camp fire,
oar splashes and ice knocks on the river, a field drum under the march, a cannon boom on "charged", a bright pop on "myth", a hush for
the cost, the bed lifts to major on the win, and a light plucky twist for the painting with a chime on the last word.
"""
import json
import random
import unicodedata

import numpy as np

from sfx.synth import SR, bandnoise, blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "shorts3d/stories/trenton/timeline.json"
OUT = "out/trenton/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("shorts3d/stories/trenton/narracao-fit-words.json", encoding="utf-8"))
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
BB = [58.27, 116.54, 233.08, 293.66, 349.23]
GM = [98.0, 146.83, 196.0, 233.08, 293.66]
A7 = [55.0, 110.0, 164.81, 220.0, 277.18]
F = [87.31, 174.61, 220.0, 261.63, 349.23]
C = [65.41, 130.81, 196.0, 261.63, 329.63]
D = [73.42, 146.83, 185.0, 220.0, 293.66]
G = [98.0, 146.83, 196.0, 246.94, 293.66]
A = [55.0, 110.0, 164.81, 220.0, 277.18]
CH = {"DM": DM, "BB": BB, "GM": GM, "A7": A7, "F": F, "C": C, "D": D, "G": G, "A": A}
ARP = {"DM": [293.66, 349.23, 440.0, 349.23], "BB": [293.66, 349.23, 466.16, 349.23], "GM": [293.66, 392.0, 466.16, 392.0], "A7": [277.18, 329.63, 440.0, 329.63],
       "F": [349.23, 440.0, 523.25, 440.0], "C": [329.63, 392.0, 523.25, 392.0], "D": [293.66, 369.99, 440.0, 369.99], "G": [293.66, 392.0, 493.88, 392.0],
       "A": [277.18, 329.63, 440.0, 329.63]}
BEAT = 60 / 100


def norm1(x):
    return x / (np.abs(x).max() + 1e-9)


def wind(dur, rnd, gusts=()):
    """cold wind: band noise whose centre and level drift; gusts = [(t, strength)]"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    fc = 500 + 260 * np.sin(2 * np.pi * 0.07 * t) + 180 * np.sin(2 * np.pi * 0.19 * t + 1.3)
    x = np.array(bandnoise(n, lambda k: fc[k], q=0.5))
    lvl = 0.55 + 0.25 * np.sin(2 * np.pi * 0.11 * t + 0.4)
    for g0, s in gusts:
        lvl += s * np.exp(-((t - g0) / 0.9) ** 2)
    return norm1(x * lvl)


def splash(t, put, rnd, g=0.05, pan=0.0):
    n = int(0.3 * SR)
    x = np.array(bandnoise(n, lambda k: 1400 + rnd.random() * 600, q=0.6)) * np.exp(-np.arange(n) / (0.08 * SR))
    put(t, norm1(x), g, pan)


def knock(t, put, g=0.05, pan=0.0):
    """ice against a hull: a hollow low knock"""
    put(t, blip(150.0, dur=0.22, tau=0.05), g, pan)
    put(t, click(520, dur=0.05), g * 0.6, pan)


def crackle(t0, t1, put, rnd, g=0.03, pan=0.3):
    t = t0
    while t < t1:
        put(t, click(1800 + rnd.random() * 2400, dur=0.012), g * (0.4 + 0.6 * rnd.random()), pan)
        t += 0.04 + rnd.random() * 0.22


def drum(t, put, g=0.06, accent=False):
    """field drum: a skin thump plus a short snare rattle"""
    put(t, blip(110.0, dur=0.18, tau=0.04), g * (1.2 if accent else 0.8))
    n = int(0.12 * SR)
    put(t, norm1(np.array(bandnoise(n, lambda k: 3200, q=0.5)) * np.exp(-np.arange(n) / (0.03 * SR))), g * 0.6)


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(1776)
    NIGHT, RIVER, MARCH, TOWN, HUSH, WIN, TWIST = (["DM", "BB", "GM", "A7"], ["DM", "GM", "BB", "A7"], ["DM", "C", "BB", "A7"], ["GM", "DM", "A7", "DM"],
                                                  ["BB", "GM", "A7", "DM"], ["D", "G", "A", "D"], ["F", "C", "BB", "C"])
    secs = [(0.0, NIGHT), (L(3)[0] - 0.15, RIVER), (L(6)[0] - 0.15, MARCH), (L(7)[0] - 0.15, TOWN), (L(11)[0] - 0.15, HUSH), (L(12)[0] - 0.1, WIN),
            (L(13)[0] - 0.15, TWIST)]
    chords = []
    for si, (t0, prog) in enumerate(secs):
        t1 = secs[si + 1][0] if si + 1 < len(secs) else dur
        t, i = t0, 0
        while t < t1:
            chords.append((t, prog[i % 4]))
            t += min(4 * BEAT, t1 - t) if t1 - t > 0.3 else 4 * BEAT
            i += 1
    chord_at = lambda t: [k for t0, k in chords if t0 <= t][-1]
    vol = envelope([(0, 0.7), (0.6, 1), (L(11)[0], 1), (L(11)[0] + 0.3, 0.7), (L(12)[0], 1.1), (dur - 0.6, 1.1), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(t0, CH[k]) for t0, k in chords], volume=vol, detune=0.5, tremolo=0.18), gain=0.026)
    k, t = 0, 0.0
    while t < dur - 0.3:
        key = chord_at(t)
        hush = L(11)[0] <= t < L(12)[0]
        if not hush:
            put(t, blip(ARP[key][k % 4], dur=0.22, tau=0.07), 0.026 if k % 2 else 0.034, -0.25 if k % 2 else 0.25)
        if k % 2 == 0:
            put(t, blip(CH[key][0] * 2, dur=0.32, tau=0.12), 0.05 if k % 4 == 0 else 0.03)
        k += 1
        t += BEAT / 2

    for c in [L(n)[0] for n in range(1, 15)]:
        put(c - 0.35, whoosh(0.8, 400, 2600, peak=0.6), 0.06, rnd.uniform(-0.2, 0.2))

    # night: wind from the start to the landing, a big gust on "storm", the camp fire crackles through the first three beats
    w_end = L(6)[0]
    put(0, wind(w_end, rnd, [(W(3, 'storm') + 0.2, 1.6), (W(3, 'sleet'), 0.9), (W(3, 'ice'), 0.7)]), 0.05, -0.1)
    crackle(0.0, L(3)[0], put, rnd, 0.035, 0.35)
    put(W(0, '1776'), pop(420, 900, dur=0.16), 0.08)
    put(W(0, 'losing'), blip(146.83, dur=0.6, tau=0.25), 0.06)
    # the army: shivers, the sign on "year", a crunch of steps as one man walks home
    for i in range(3):
        put(W(1, 'freezing') + i * 0.07, click(2600 - i * 300, dur=0.02), 0.03, -0.2)
    t = W(1, 'home') - 0.05
    while t < L(1)[1] + 0.4:
        n = int(0.09 * SR)
        put(t, norm1(np.array(bandnoise(n, lambda q: 900, q=0.5)) * np.exp(-np.arange(n) / (0.025 * SR))), 0.035, 0.4)
        t += 0.33
    put(W(1, 'year') - 0.05, pop(420, 900, dur=0.16), 0.08)
    # the plan: paper rustle, a tap on the map, the sign on "surprise", a rising sting on "Trenton"
    n = int(0.4 * SR)
    put(L(2)[0] + 0.1, norm1(np.array(bandnoise(n, lambda q: 3000, q=0.7)) * np.exp(-np.arange(n) / (0.12 * SR))), 0.03)
    put(W(2, 'surprise') - 0.05, click(700, dur=0.05), 0.07)
    put(W(2, 'surprise'), pop(420, 900, dur=0.16), 0.08)
    put(W(2, 'trenton'), chime([293.66, 440.0, 587.33], dur=0.9, tau=0.3), 0.045)
    # the river: oar splashes on the stroke, ice knocks, the sign pops
    t, i = L(3)[0] + 0.3, 0
    while t < L(5)[1]:
        splash(t, put, rnd, 0.04, -0.3 if i % 2 else 0.3)
        t += 1.23
        i += 1
    for tt in [W(3, 'ice') + 0.1, W(3, 'ice') + 0.5, L(4)[0] + 1.6, L(4)[0] + 4.2, L(5)[0] + 0.8]:
        knock(tt, put, 0.06, rnd.uniform(-0.4, 0.4))
    put(W(3, 'sleet') - 0.05, pop(420, 900, dur=0.16), 0.08)
    put(W(4, 'marblehead') - 0.05, pop(420, 900, dur=0.16), 0.08)
    put(W(4, 'horses'), pop(500, 300, dur=0.2), 0.05, 0.4)
    put(W(4, 'twentyfour') - 0.05, pop(460, 1000, dur=0.16), 0.09)
    put(W(4, 'eighteen'), blip(110.0, dur=0.4, tau=0.1), 0.07)
    # late: a clock tick then two pops for the cards, a tired low note on "three"
    for i in range(6):
        put(L(5)[0] + 0.2 + i * 0.25, click(1500 if i % 2 else 1200, dur=0.02), 0.03)
    put(W(5, 'midnight') - 0.05, pop(420, 900, dur=0.16), 0.08)
    put(W(5, 'three') - 0.05, pop(460, 1000, dur=0.16), 0.08)
    put(W(5, 'three') + 0.2, blip(220.0, dur=0.5, tau=0.2), 0.04)
    # the march: a field drum and boots in the snow; the sign pops
    t, i = L(6)[0] + 0.05, 0
    while t < L(7)[0]:
        drum(t, put, 0.05, i % 4 == 0)
        t += BEAT / 2
        i += 1
    put(W(6, 'trenton') - 0.05, pop(420, 900, dur=0.16), 0.08)
    # Hessians: a brassy pair of notes, the sign
    put(W(7, 'hessians') - 0.05, pop(420, 900, dur=0.16), 0.08)
    for i, f in enumerate([220.0, 293.66]):
        put(W(7, 'german') + i * 0.18, blip(f, dur=0.3, tau=0.1), 0.05)
    # the myth: clinking mugs and a hiccup, then a bright pop and a wrong-buzzer slide on "myth"
    for i in range(3):
        put(W(8, 'drunk') - 0.2 + i * 0.12, chime([1760.0 + i * 120], dur=0.3, tau=0.08), 0.03, -0.3 + i * 0.3)
    put(W(8, 'christmas'), pop(700, 1200, dur=0.1), 0.04)
    put(W(8, 'myth'), click(480, dur=0.06), 0.1)
    put(W(8, 'myth'), pop(460, 1000, dur=0.16), 0.09)
    put(W(8, 'myth') + 0.12, pop(300, 160, dur=0.35), 0.06)
    # the attack: a riser, the cannon boom on "charged", running steps from both sides
    put(W(9, 'charged') - 0.7, riser(0.7, 300, 2400), 0.04)
    put(W(9, 'charged'), impact(0.9), 0.1)
    for side in (-0.6, 0.6):
        t = L(9)[0] + 0.1
        while t < L(9)[1] + 0.3:
            put(t, click(900 if side < 0 else 760, dur=0.03), 0.035, side)
            t += 0.2
    # captured: hands up (a pop ripple), the sign on "nine"
    for i in range(6):
        put(L(10)[0] + 0.15 + i * 0.1, pop(500 + i * 50, 900 + i * 50, dur=0.08), 0.04, -0.5 + i / 5)
    put(W(10, 'nine') - 0.05, pop(420, 900, dur=0.16), 0.08)
    # the cost: quiet wind and one soft bell
    put(L(11)[0], wind(L(11)[1] - L(11)[0] + 0.4, rnd), 0.035)
    put(W(11, 'froze'), chime([293.66, 349.23], dur=1.2, tau=0.5), 0.035)
    # the win: a bright major chord and the sign
    put(W(12, 'win') - 0.05, pop(460, 1000, dur=0.16), 0.08)
    put(W(12, 'win'), chime([293.66, 369.99, 440.0, 587.33], dur=1.4, tau=0.5), 0.08)
    # the painting: a frame "ta-da" sparkle, the sign; the cards on "daylight" and "flag"
    for i, f in enumerate([1046.5, 1318.51, 1567.98]):
        put(W(13, 'painting') + i * 0.07, blip(f, dur=0.22, tau=0.07), 0.04, 0.3)
    put(W(13, 'seventyfive') - 0.05, pop(420, 900, dur=0.16), 0.08)
    put(W(14, 'daylight') - 0.05, pop(420, 900, dur=0.16), 0.08)
    put(W(14, 'flag') - 0.05, pop(460, 1000, dur=0.16), 0.09)
    e = W(14, 'yet')
    put(e, click(480, dur=0.06), 0.1)
    put(e, chime([349.23, 440.0, 523.25, 698.46], dur=1.6, tau=0.6), 0.1)
