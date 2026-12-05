"""Sound for sims/juliane (Juliane Koepcke, the Amazon fall), keyed to the narration.

    python3 -m sfx sfx/cues/juliane.py

Short format: wind and a storm from the first frame, cabin hum and thunder, a lightning crack,
the break-up, then the jungle: birds, insects, running water while she wades, a heartbeat
before "how long could she survive?", a canoe arriving, one impact-free warm chime on "found"
and on "biologist". The single impact is the lightning crack that breaks the plane.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, scratch, whoosh

TIMELINE = "sims/juliane/timeline.json"
OUT = "out/juliane/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/juliane/narracao-fit-words.json", encoding="utf-8"))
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
    rnd = random.Random(59)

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

    sections = [(0, AM, None), (L(1)[0], C, "C"), (L(2)[0], E, None), (L(3)[0], AM, "AM"), (L(4)[0], F, "F"), (L(5)[0], C, "C"), (L(6)[0], AM, "AM"), (L(7)[0], E, None), (L(8)[0], F, "F"), (L(9)[0], C, "C"), (L(10)[0], G, "G")]
    bed(sections, L(7)[0], L(8)[0])
    for t0 in (L(1)[0], L(2)[0], W(2, "broke") - 0.3, L(3)[0], L(4)[0], L(5)[0], L(6)[0], L(7)[0], L(8)[0], W(8, "next") - 0.3, L(9)[0], L(10)[0]):
        put(t0 - 0.15, whoosh(0.3, 2200, 500, peak=0.45), 0.08, rnd.uniform(-0.3, 0.3))

    def wind(a, b, g):
        t = a
        while t < b:
            put(t, whoosh(1.4, 400, 1100, peak=0.5, q=0.5), g, rnd.uniform(-0.6, 0.6))
            t += 0.8
    wind(0, L(1)[0], 0.09)
    put(0.3, blip(42.0, dur=1.6, tau=0.8), 0.12)
    # the cabin: engine drone, distant thunder
    t = L(1)[0]
    while t < L(2)[0]:
        put(t, whoosh(0.6, 180, 240, peak=0.5, q=0.6), 0.04)
        t += 0.4
    put(W(1, "mother") - 0.3, blip(40.0, dur=1.4, tau=0.7), 0.1)
    # the storm: thunder, the lightning crack, the break-up
    wind(L(2)[0], L(3)[0], 0.07)
    tl = W(2, "lightning")
    put(tl, impact(1.2), 0.3)
    put(tl, click(3000, dur=0.08), 0.15)
    put(W(2, "struck") + 0.1, click(2600, dur=0.06), 0.08)
    tb = W(2, "broke")
    put(tb, blip(45.0, dur=1.2, tau=0.5), 0.2)
    for i in range(25):
        put(tb + 0.1 + rnd.random() * 1.2, click(1500 + rnd.random() * 2500, dur=0.02), 0.035, rnd.uniform(-0.7, 0.7))
    # the jungle: birds and insects
    a = L(3)[0]
    for i in range(70):
        tt = a + rnd.random() * (dur - a - 0.5)
        f = 1800 + rnd.random() * 1800
        put(tt, blip(f, dur=0.08, tau=0.03), 0.015, rnd.uniform(-0.8, 0.8))
        if i % 3 == 0:
            put(tt + 0.09, blip(f * 1.2, dur=0.07, tau=0.03), 0.012, rnd.uniform(-0.8, 0.8))
    put(W(3, "collarbone"), blip(98.0, dur=0.4, tau=0.15), 0.1)
    put(W(5, "father"), chime([523.25, 659.25], dur=0.9, tau=0.35), 0.06)
    # running water while she wades
    t = L(6)[0]
    while t < L(8)[0]:
        put(t, whoosh(0.7, 1500, 1200, peak=0.5, q=1.5), 0.03, rnd.uniform(-0.4, 0.4))
        put(t + 0.3, scratch(0.06), 0.02)
        t += 0.45
    # the canoe and the workers
    put(W(8, "next") - 0.2, whoosh(1.2, 600, 900, peak=0.5, q=1.0), 0.06)
    put(W(8, "found", 1), chime([392.0, 493.88, 587.33], dur=1.4, tau=0.5), 0.1)
    put(W(9, "only"), blip(146.83, dur=0.6, tau=0.25), 0.06)
    put(W(10, "biologist"), chime([392.0, 493.88, 587.33, 783.99], dur=1.8, tau=0.7), 0.12)
    put(L(10)[1] + 0.25, pop(500, 900, dur=0.12), 0.08)
