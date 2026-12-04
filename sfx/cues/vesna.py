"""Sound for sims/vesna (Vesna Vulovic, the 33,000 ft fall), keyed to the narration.

    python3 -m sfx sfx/cues/vesna.py

Short format: wind around a falling tail from the first frame, a calm jet hum, a muffled blast
on "explosion", wind howling through the fall, a soft snowy forest with crunching steps, X-ray
clicks, a heartbeat before "how did she survive?", one impact when the tail lands in the snow,
a warm lift for "walking again" and a chime on the record. The share card gets a soft pop.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, scratch, whoosh

TIMELINE = "sims/vesna/timeline.json"
OUT = "out/vesna/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/vesna/narracao-fit-words.json", encoding="utf-8"))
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


AM = [55.0, 110.0, 164.81, 220.0, 261.63]
F = [87.31, 130.81, 174.61, 220.0, 261.63]
E = [82.41, 123.47, 164.81, 207.65, 246.94]
C = [65.41, 130.81, 164.81, 196.0, 261.63]
G = [98.0, 146.83, 196.0, 246.94, 293.66]
ARP = {"AM": [329.63, 440.0, 523.25, 440.0], "F": [349.23, 440.0, 523.25, 440.0], "E": [329.63, 415.3, 493.88, 415.3], "C": [329.63, 392.0, 523.25, 392.0], "G": [392.0, 493.88, 587.33, 493.88]}
BEAT = 60 / 104


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(53)

    def bed(sections, q0, q1):
        vol = envelope([(0, 0.9), (q0, 1), (q0 + 0.3, 0.4), (q1, 0.4), (q1 + 0.3, 1.1), (dur - 0.5, 1.1), (dur, 0)])
        mix.put_stereo(0, *pad(dur, [(t, ch) for t, ch, _ in sections], volume=vol, detune=0.5, tremolo=0.2), gain=0.03)
        for si, (t0, ch, kk) in enumerate(sections):
            t1 = sections[si + 1][0] if si + 1 < len(sections) else dur - 0.3
            if kk is None:
                continue
            k, t = 0, t0
            while t < t1 - 0.05:
                put(t, blip(ARP[kk][k % 4], dur=0.22, tau=0.06), 0.032 if k % 2 else 0.042, -0.25 if k % 2 else 0.25)
                if k % 4 == 0:
                    put(t, blip(ch[0] * 2, dur=0.35, tau=0.12), 0.07)
                k += 1
                t += BEAT / 2
        t = q0
        while t < q1 - 0.1:
            put(t, blip(55.0, dur=0.15, tau=0.04), 0.14)
            put(t + 0.16, blip(55.0, dur=0.12, tau=0.04), 0.09)
            t += 0.5
        put(q0, riser(q1 - q0, f0=200, f1=3200), 0.1)

    sections = [(0, AM, None), (L(1)[0], C, "C"), (L(2)[0], F, "F"), (L(3)[0], E, None), (L(4)[0], AM, "AM"), (L(5)[0], F, "F"), (L(6)[0], E, None), (L(7)[0], AM, "AM"), (L(8)[0], C, "C"), (L(9)[0], G, "G")]
    bed(sections, L(6)[0], L(7)[0])
    for t0 in (L(1)[0], L(2)[0], W(2, "explosion") - 0.3, L(3)[0], L(4)[0], L(5)[0], L(6)[0], L(7)[0], W(7, "landed") - 0.35, L(8)[0], W(8, "never") - 0.3, L(9)[0]):
        put(t0 - 0.15, whoosh(0.3, 2200, 500, peak=0.45), 0.08, rnd.uniform(-0.3, 0.3))

    def wind(a, b, g):
        t = a
        while t < b:
            put(t, whoosh(1.4, 400, 1100, peak=0.5, q=0.5), g, rnd.uniform(-0.6, 0.6))
            t += 0.8
    # the hook: wind around the falling tail
    wind(0, L(1)[0], 0.09)
    put(W(0, "lived"), chime([440.0, 554.37], dur=0.8, tau=0.3), 0.06)
    # the crew list mix-up
    put(W(1, "mixed"), pop(400, 700, dur=0.12), 0.1)
    put(W(1, "vesna", 1), blip(392.0, dur=0.3, tau=0.1), 0.06)
    # the flight: a calm hum, then the blast
    t = L(2)[0]
    while t < W(2, "explosion"):
        put(t, whoosh(0.6, 160, 220, peak=0.5, q=0.6), 0.04)
        t += 0.4
    te = W(2, "explosion")
    put(te, blip(45.0, dur=1.2, tau=0.5), 0.26)
    put(te, whoosh(1.2, 900, 120, peak=0.05, q=0.5), 0.14)
    for i in range(25):
        put(te + 0.1 + rnd.random() * 1.2, click(1500 + rnd.random() * 2500, dur=0.02), 0.035, rnd.uniform(-0.7, 0.7))
    # the fall: wind howling
    wind(L(3)[0], L(4)[0], 0.11)
    # the forest: snow, footsteps, the scream answered
    t = L(4)[0]
    while t < W(4, "medic"):
        put(t, scratch(0.07), 0.05, -0.2)
        t += 0.42
    put(W(4, "first"), pop(300, 500, dur=0.15), 0.06)
    # X-ray clicks on each injury
    for w in ("skull", "legs", "spine"):
        put(W(5, w), click(2200, dur=0.04), 0.1)
        put(W(5, w) + 0.05, blip(196.0, dur=0.3, tau=0.1), 0.06)
    # the answer: the cart, the trees, one impact in the snow
    put(W(7, "cart"), click(600, dur=0.08), 0.1)
    td = W(7, "wooded") - 0.05
    put(td - 1.0, whoosh(1.0, 300, 2000, peak=0.9, q=0.5), 0.1)
    put(td, impact(1.2), 0.32)
    put(td, scratch(1.4), 0.08)
    for i in range(20):
        put(td + rnd.random() * 1.0, scratch(0.06), 0.04, rnd.uniform(-0.6, 0.6))
    # walking again, flying again
    put(W(8, "walking"), chime([392.0, 493.88, 587.33], dur=1.4, tau=0.5), 0.09)
    put(W(8, "fly"), whoosh(1.0, 200, 260, peak=0.5, q=0.6), 0.05)
    put(W(9, "record"), chime([392.0, 493.88, 587.33, 783.99], dur=1.8, tau=0.7), 0.12)
    put(L(9)[1] + 0.25, pop(500, 900, dur=0.12), 0.08)
