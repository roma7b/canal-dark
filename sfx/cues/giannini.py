"""Sound for shorts3d giannini (the 1906 quake, the gold under the oranges, the plank on two barrels), keyed to the narration word timings.

    python3 -m sfx sfx/cues/giannini.py

Plucked bed in D minor while the city burns, F major from the wharf on. A whoosh on every cut, crate thunks as the
oranges cover the gold, the one impact and a low rumble on "earthquake", crackle under the fires, coin clinks, hooves as
the wagon leaves, a hiss on the hot vault, a wooden thunk for the plank, hammer taps for the rebuild, a whoosh as the
giant bank rises, a riser into the last word and a chime on it.
"""
import json
import random
import unicodedata

import numpy as np

from sfx.synth import SR, bandnoise, blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "shorts3d/stories/giannini/timeline.json"
OUT = "out/giannini/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("shorts3d/stories/giannini/narracao-fit-words.json", encoding="utf-8"))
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
BB = [58.27, 116.54, 174.61, 233.08, 293.66]
C = [65.41, 130.81, 196.0, 261.63, 329.63]
DM = [73.42, 146.83, 174.61, 220.0, 293.66]
GM = [98.0, 146.83, 196.0, 233.08, 293.66]
A = [55.0, 110.0, 164.81, 220.0, 277.18]
CH = {"F": F, "BB": BB, "C": C, "DM": DM, "GM": GM, "A": A}
ARP = {"F": [349.23, 440.0, 523.25, 440.0], "BB": [293.66, 349.23, 466.16, 349.23], "C": [329.63, 392.0, 523.25, 392.0],
       "DM": [293.66, 349.23, 440.0, 349.23], "GM": [293.66, 392.0, 466.16, 392.0], "A": [277.18, 329.63, 440.0, 329.63]}
BEAT = 60 / 110


def rumble(dur, f0=50, f1=180):
    n = int(dur * SR)
    x = bandnoise(n, lambda k: f0 + (f1 - f0) * (1 - k / n), q=0.7)
    e = np.minimum(1, np.arange(n) / (0.05 * SR)) * np.exp(-np.arange(n) / (0.45 * dur * SR))
    return x * e / (np.abs(x).max() + 1e-9)


def hiss(dur):
    n = int(dur * SR)
    x = bandnoise(n, lambda k: 5200 + 1800 * k / n, q=1.2)
    e = np.minimum(1, np.arange(n) / (0.03 * SR)) * np.exp(-np.arange(n) / (0.35 * dur * SR))
    return x * e / (np.abs(x).max() + 1e-9)


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(11)
    MINOR, MAJOR = ["DM", "BB", "GM", "A"], ["F", "BB", "C", "F"]
    secs = [(0.0, MINOR), (L(5)[0] - 0.15, MAJOR)]
    chords = []
    for si, (t0, prog) in enumerate(secs):
        t1 = secs[si + 1][0] if si + 1 < len(secs) else dur
        t, i = t0, 0
        while t < t1:
            chords.append((t, prog[i % 4]))
            t += 4 * BEAT
            i += 1
    chord_at = lambda t: [k for t0, k in chords if t0 <= t][-1]
    vol = envelope([(0, 0.8), (0.5, 1), (dur - 0.6, 1.1), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(t0, CH[k]) for t0, k in chords], volume=vol, detune=0.5, tremolo=0.2), gain=0.028)
    k, t = 0, 0.0
    while t < dur - 0.3:
        key = chord_at(t)
        minor = key in ("DM", "GM", "A")
        put(t, blip(ARP[key][k % 4] * (2 if k % 8 >= 6 and not minor else 1), dur=0.2, tau=0.05), 0.035 if k % 2 else 0.045, -0.25 if k % 2 else 0.25)
        if k % 2 == 0:
            put(t, blip(CH[key][0] * 2, dur=0.3, tau=0.1), 0.06 if k % 4 == 0 else 0.035)
        k += 1
        t += BEAT / 2

    # a whoosh on every cut (two cuts fall inside a line: the wagon, the vault)
    for c in [L(1)[0], L(2)[0], W(2, 'he'), L(3)[0], L(4)[0], W(4, 'their'), L(5)[0], L(6)[0], L(7)[0], L(8)[0]]:
        put(c - 0.35, whoosh(0.8, 400, 2600, peak=0.6), 0.07, rnd.uniform(-0.2, 0.2))

    def thunk(t, g=0.11):
        put(t, pop(240, 120, dur=0.12), g)
        put(t, click(700, dur=0.03), g * 0.5)

    def clink(t, g=0.05):
        put(t, blip(rnd.choice([2093.0, 2349.3, 2637.0]), dur=0.18, tau=0.04), g, rnd.uniform(-0.3, 0.3))

    def crackle(t0, t1, g=1.0):
        t = t0
        while t < t1:
            put(t, click(900 + rnd.random() * 2400, dur=0.015), g * (0.03 + rnd.random() * 0.04), rnd.uniform(-0.4, 0.4))
            t += 0.05 + rnd.random() * 0.12

    # the hook: six crates of oranges land on the gold
    for i in range(6):
        thunk(W(0, 'crates') - 0.2 + i * 5 / 30, 0.09)
    # the quake: the one impact, a rumble under the shake, debris ticks, then the roofs crackle
    q = W(1, 'earthquake')
    put(q, impact(1.4), 0.24)
    put(q, rumble(1.6), 0.16)
    for i in range(10):
        put(q + 0.1 + i * 0.09, click(500 + rnd.random() * 900, dur=0.02), 0.05, rnd.uniform(-0.5, 0.5))
    put(W(1, 'burning') - 0.1, whoosh(1.1, 180, 1400, peak=0.25), 0.1)
    crackle(W(1, 'burning'), L(1)[1] + 0.3, 0.8)
    # the little bank: a bright ding
    put(W(2, 'bank'), chime([880.0, 1174.66], dur=0.7, tau=0.25), 0.05)
    # the wagon: sacks of gold clink on, $80,000 pops, crates thunk, then hooves
    w0 = W(2, 'he')
    for i in range(6):
        clink(w0 + (2 + 5 * i) / 30, 0.045)
    put(W(2, 'eighty'), pop(420, 900, dur=0.16), 0.11)
    for i in range(6):
        thunk(W(2, 'covered') + i * 4 / 30, 0.08)
    h = W(2, 'drove') - 0.05
    for i in range(10):
        put(h + i * 0.17, click(1150 if i % 2 else 900, dur=0.035), 0.08 * (1 - i / 14), 0.2 + i * 0.05)
    put(h, whoosh(1.2, 300, 1800, peak=0.3), 0.05, 0.4)
    # the fire takes the bank; its sign comes down
    put(W(3, 'fire') - 0.1, whoosh(1.2, 180, 1400, peak=0.25), 0.12)
    crackle(W(3, 'fire'), L(3)[1] + 0.2)
    put(W(3, 'down') - 0.05, whoosh(0.5, 1600, 300, peak=0.5), 0.07)
    put(W(3, 'down') + 0.25, pop(200, 90, dur=0.18), 0.12)
    # CLOSED: a stamp; the vault: a hiss and a yelp
    put(W(4, 'closed'), click(500, dur=0.06), 0.18)
    put(W(4, 'closed') + 0.05, blip(146.83, dur=0.5, tau=0.2), 0.08)
    put(W(4, 'hot') - 0.05, hiss(0.9), 0.06)
    put(W(4, 'hot'), pop(600, 1400, dur=0.14), 0.09)
    # the wharf: the plank lands, coins, a chime on the handshake
    thunk(W(5, 'plank') + 0.05, 0.13)
    for i in range(3):
        clink(W(5, 'money') + i * 0.08, 0.05)
    put(W(5, 'handshake'), chime([349.23, 440.0, 523.25, 698.46], dur=1.6, tau=0.6), 0.1)
    # the rebuild: hammer taps, OPEN pops on "shops"
    t = L(6)[0] + 0.1
    while t < L(6)[1]:
        put(t, click(1500 + rnd.random() * 300, dur=0.03), 0.06, rnd.uniform(0.0, 0.4))
        t += 0.24
    put(W(6, 'shops') - 0.05, pop(500, 1100, dur=0.16), 0.11)
    # the giant bank rises; a chime on "world"
    put(W(7, 'became') - 0.1, whoosh(1.3, 200, 2400, peak=0.7), 0.1)
    put(W(7, 'became'), rumble(1.1, 60, 140), 0.07)
    put(W(7, 'world'), chime([523.25, 659.25, 783.99], dur=1.0, tau=0.35), 0.08)
    # the estate sign, then the riser into the last word and the chime on it
    put(W(8, 'half') - 0.05, pop(420, 900, dur=0.16), 0.1)
    e = W(8, 'millionaire')
    put(e - 1.8, riser(1.8, 300, 3200), 0.05)
    put(e, chime([698.46, 880.0, 1046.5, 1396.91], dur=2.0, tau=0.7), 0.13)
    for i, f in enumerate([1396.91, 1760.0, 2093.0]):
        put(e + 0.35 + i * 0.07, blip(f, dur=0.25, tau=0.08), 0.04, 0.3)
