"""Sound for shorts3d parcel (kids mailed by parcel post, 1913-15), keyed to the narration word timings.

    python3 -m sfx sfx/cues/parcel.py

A bouncy plucked bed in F, a little music-box, that sags into minor for the ban and lifts again for the kids who got through.
Rubber-stamp thunks whenever a stamp lands, a hand-truck rattle and parcel thumps, a cradle creak and a little coo for the baby,
a cash-register ding on the postage, the train chugging in with its whistle, a big stamp and a womp on "banned", footsteps for the
Florida trip, a ripple of stamp pops for the seven kids, and the whistle and a chime to end.
"""
import json
import random
import unicodedata

import numpy as np

from sfx.synth import SR, bandnoise, blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "shorts3d/stories/parcel/timeline.json"
OUT = "out/parcel/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("shorts3d/stories/parcel/narracao-fit-words.json", encoding="utf-8"))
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


F = [87.31, 174.61, 220.0, 261.63, 349.23]
BB = [58.27, 116.54, 233.08, 293.66, 349.23]
C = [65.41, 130.81, 196.0, 261.63, 329.63]
DM = [73.42, 146.83, 174.61, 220.0, 293.66]
GM = [98.0, 146.83, 196.0, 233.08, 293.66]
A7 = [55.0, 110.0, 164.81, 220.0, 277.18]
CH = {"F": F, "BB": BB, "C": C, "DM": DM, "GM": GM, "A7": A7}
ARP = {"F": [349.23, 440.0, 523.25, 440.0], "BB": [349.23, 466.16, 587.33, 466.16], "C": [329.63, 392.0, 523.25, 392.0],
       "DM": [293.66, 349.23, 440.0, 349.23], "GM": [293.66, 392.0, 466.16, 392.0], "A7": [277.18, 329.63, 440.0, 329.63]}
MINORS = ("DM", "GM", "A7")
BEAT = 60 / 124


def norm1(x):
    return x / (np.abs(x).max() + 1e-9)


def thunk(t, put, g=0.12):
    """a rubber stamp landing: a low knock and a papery slap"""
    put(t, click(320, dur=0.07), g)
    put(t, blip(110.0, dur=0.25, tau=0.06), g * 0.6)
    n = int(0.08 * SR)
    put(t + 0.005, norm1(bandnoise(n, lambda k: 2600, q=0.7) * np.exp(-np.arange(n) / (0.015 * SR))), g * 0.4)


def chug(dur, rate, rnd):
    """a steam engine: bursts of hiss on the beat, slowing with rate(t)"""
    n = int(dur * SR)
    x = np.zeros(n)
    t = 0.0
    while t < dur - 0.2:
        m = int(0.16 * SR)
        k = int(t * SR)
        burst = bandnoise(m, lambda q: 1800, q=0.6) * np.exp(-np.arange(m) / (0.05 * SR))
        x[k:k + m] += burst[:max(0, min(m, n - k))] * (0.6 + 0.4 * rnd.random())
        t += 1 / max(0.5, rate(t))
    return norm1(x)


def whistle(dur=0.9):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * t) * a for f, a in [(587.33, 1.0), (739.99, 0.8), (880.0, 0.6)])
    x = x * (1 + 0.1 * np.sin(2 * np.pi * 6 * t)) + 0.15 * np.array(bandnoise(n, lambda k: 2400, q=0.8))
    return norm1(x * np.minimum(1, t / 0.06) * np.minimum(1, (dur - t) / 0.2))


def coo(t, put, g=0.05):
    for i, (f0, f1) in enumerate([(700, 950), (900, 620)]):
        put(t + i * 0.16, pop(f0, f1, dur=0.15), g)


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(41)
    HAPPY, SWEET, TRAIN, BAN, AGAIN, END = (["F", "BB", "C", "F"], ["F", "DM", "BB", "C"], ["F", "C", "BB", "C"], ["DM", "GM", "A7", "DM"],
                                            ["BB", "C", "F", "F"], ["BB", "C", "F", "F"])
    secs = [(0.0, HAPPY), (L(2)[0] - 0.15, SWEET), (L(4)[0] - 0.15, TRAIN), (L(6)[0] - 0.15, BAN), (L(7)[0] + 0.9, AGAIN), (L(9)[0] - 0.15, END)]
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
    mix.put_stereo(0, *pad(dur, [(t0, CH[k]) for t0, k in chords], volume=vol, detune=0.5, tremolo=0.2), gain=0.022)
    k, t = 0, 0.0
    while t < dur - 0.3:
        key = chord_at(t)
        swing = 0.05 if k % 2 else 0.0
        put(t + swing, blip(ARP[key][k % 4] * (2 if k % 8 >= 6 and key not in MINORS else 1), dur=0.16, tau=0.04), 0.03 if k % 2 else 0.04, -0.25 if k % 2 else 0.25)
        if k % 2 == 0:
            put(t, blip(CH[key][0] * 2, dur=0.26, tau=0.09), 0.06 if k % 4 == 0 else 0.035)
        k += 1
        t += BEAT / 2

    for c in [L(n)[0] for n in range(1, 10)]:
        put(c - 0.35, whoosh(0.8, 400, 2600, peak=0.6), 0.07, rnd.uniform(-0.2, 0.2))

    def steps(t0, t1, g=0.04, every=0.32, pan=0.0):
        t, i = t0, 0
        while t < t1:
            put(t, click(700 if i % 2 else 820, dur=0.035), g, pan)
            t += every
            i += 1

    # the hook: the year pops, the scale clanks, a stamp lands on "stamps"
    put(W(0, '1913'), pop(420, 900, dur=0.16), 0.09)
    put(W(0, 'mailing') - 0.1, click(1500, dur=0.05), 0.06, 0.3)
    put(W(0, 'mailing') + 0.05, chime([1318.51], dur=0.5, tau=0.15), 0.03, 0.3)
    thunk(W(0, 'stamps'), put, 0.14)
    # parcel post: the hand truck rattles out, the sign pops, parcels thump onto the pile
    t = L(1)[0] + 0.1
    while t < L(1)[0] + 2.2:
        put(t, click(260 + rnd.random() * 120, dur=0.03), 0.04, -0.2)
        t += 0.09 + rnd.random() * 0.05
    put(W(1, 'parcel') - 0.05, pop(420, 900, dur=0.16), 0.08)
    for i in range(4):
        put(W(1, 'packages') - 0.1 + i * 0.18, pop(180, 90, dur=0.14), 0.08, 0.3)
    put(W(1, 'eleven'), blip(523.25, dur=0.3, tau=0.1), 0.05)
    # the baby: a coo, the basket creaks as he walks off, the sign pops on "mile", Grandma's chime
    coo(W(2, 'baby'), put)
    t = W(2, 'mailed') + 0.4
    while t < W(2, 'mile'):
        put(t, pop(330 + rnd.random() * 40, 260, dur=0.12), 0.025, 0.1)
        t += 0.55
    steps(W(2, 'mailed') + 0.4, W(2, 'mile') - 0.1, 0.035, 0.3)
    put(W(2, 'grandma'), chime([880.0, 1108.73], dur=0.7, tau=0.25), 0.05)
    put(W(2, 'mile') - 0.05, pop(460, 1000, dur=0.14), 0.08)
    # postage: a cash-register ding on "fifteen", a stamp on "insured"
    put(W(3, 'fifteen'), click(2000, dur=0.03), 0.06)
    put(W(3, 'fifteen') + 0.04, chime([1567.98, 2093.0], dur=0.9, tau=0.3), 0.06)
    thunk(W(3, 'insured'), put, 0.11)
    coo(W(3, 'dollars') + 0.2, put, 0.04)
    # the train: chugging that slows as it pulls in, the whistle, rail clacks, stamps on "fifty-three"
    t0, t1 = L(4)[0] - 0.2, L(5)[1]
    put(t0, chug(t1 - t0, lambda t: 5.5 if t < 1.2 else max(1.2, 5.5 - (t - 1.2) * 1.2), rnd), 0.06, 0.2)
    put(W(4, 'train') - 0.3, whistle(1.0), 0.05, 0.3)
    put(W(4, '1914'), pop(420, 900, dur=0.16), 0.08)
    for i in range(6):
        put(L(4)[0] + 0.2 + i * 0.32, click(900, dur=0.03), 0.035, -0.2)
    put(W(4, 'seventy') - 0.05, pop(460, 1000, dur=0.14), 0.08)
    for i in range(3):
        thunk(W(4, 'fifty') + i * 0.1, put, 0.07)
    # the clerk: a wink sparkle on "relative"
    for i, f in enumerate([1318.51, 1567.98, 2093.0]):
        put(W(5, 'relative') + 0.1 + i * 0.07, blip(f, dur=0.2, tau=0.06), 0.04, 0.3)
    # the ban: a riser, a big stamp and a womp on "banned"
    put(W(6, 'banned') - 0.8, riser(0.8, 300, 2400), 0.04)
    thunk(W(6, 'banned'), put, 0.16)
    put(W(6, 'banned'), impact(0.6), 0.08)
    for i, f in enumerate([293.66, 277.18, 261.63]):
        put(W(6, 'people') + 0.1 + i * 0.16, blip(f, dur=0.2, tau=0.08), 0.05)
    # Florida: a sly slide on "didn't", footsteps, the year and the sign pop
    put(W(7, 'didnt'), pop(300, 650, dur=0.3), 0.07)
    steps(L(7)[0] + 0.5, L(7)[1] - 0.3, 0.035, 0.34, 0.1)
    put(W(7, '1915'), pop(420, 900, dur=0.16), 0.08)
    put(W(7, 'seven') - 0.05, pop(460, 1000, dur=0.14), 0.08)
    # the seven kids: a ripple of stamp pops, the sign on "seven"
    for i in range(7):
        put(W(8, 'only') + i * 0.1, pop(600 + i * 60, 1100 + i * 60, dur=0.08), 0.05, -0.5 + i / 6)
    put(W(8, 'seven') - 0.05, pop(420, 900, dur=0.16), 0.08)
    # the end: a womp on "box", the whistle and a chime on "mailman"
    put(W(9, 'box'), pop(300, 200, dur=0.25), 0.06)
    put(W(9, 'rode') - 0.2, whistle(0.7), 0.04, 0.3)
    e = W(9, 'mailman')
    put(e, click(480, dur=0.06), 0.12)
    put(e, chime([523.25, 659.25, 783.99, 1046.5], dur=1.6, tau=0.6), 0.11)
    for i, f in enumerate([1046.5, 1318.51, 1567.98]):
        put(e + 0.3 + i * 0.07, blip(f, dur=0.25, tau=0.08), 0.04, 0.3)
