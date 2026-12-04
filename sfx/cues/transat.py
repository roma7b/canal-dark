"""Sound for sims/transat (Air Transat 236, the Atlantic glide), keyed to the narration.

    python3 -m sfx sfx/cues/transat.py

Short format: wind and silence where the engines should be, a hiss of leaking fuel, a jet hum
that dies twice, a heartbeat before "could a plane glide that far?", one impact on "hit",
tyres bursting, then cheers on "survived" and a chime at the end.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, scratch, whoosh

TIMELINE = "sims/transat/timeline.json"
OUT = "out/transat/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/transat/narracao-fit-words.json", encoding="utf-8"))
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
    rnd = random.Random(41)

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

    sections = [(0, AM, "AM"), (L(1)[0], F, "F"), (L(2)[0], C, "C"), (L(3)[0], E, None), (L(4)[0], AM, "AM"), (L(5)[0], E, None), (L(6)[0], F, "F"), (L(7)[0], C, "C"), (L(8)[0], G, "G")]
    bed(sections, L(5)[0], L(6)[0])
    for t0 in (L(1)[0], W(1, "cracked") - 0.3, L(2)[0], L(3)[0], W(3, "gliding") - 0.3, L(4)[0], L(5)[0], L(6)[0], W(6, "zigzagging") - 0.3, L(7)[0], L(8)[0]):
        put(t0 - 0.15, whoosh(0.3, 2200, 500, peak=0.45), 0.08, rnd.uniform(-0.3, 0.3))
    # wind over a silent airframe all through
    t = 0.0
    while t < dur - 0.5:
        put(t, whoosh(1.4, 500, 900, peak=0.5, q=0.4), 0.035, rnd.uniform(-0.5, 0.5))
        t += 0.9
    # jet hum while the engines run, and each one dying
    t = L(1)[0]
    while t < W(3, "left") + 0.1:
        g = 0.05 if t < W(3, "died") else 0.025
        put(t, whoosh(0.6, 160, 220, peak=0.5, q=0.6), g)
        t += 0.4
    for w in ("died", "left"):
        put(W(3, w), blip(110.0, dur=0.8, tau=0.4), 0.12)
        put(W(3, w), scratch(0.3), 0.06)
    # fuel spray hiss
    t = W(1, "cracked")
    while t < L(2)[0]:
        put(t, whoosh(0.4, 4000, 3600, peak=0.5, q=2.0), 0.03, 0.4)
        t += 0.3
    # the gauges: alarm beeps
    t = W(2, "gauges")
    while t < L(3)[0] - 0.2:
        put(t, blip(880.0, dur=0.12, tau=0.04), 0.05)
        t += 0.45
    put(W(4, "island"), chime([523.25, 659.25], dur=0.8, tau=0.3), 0.06)
    # touchdown: one impact, tyres bursting, scraping
    th = W(6, "hit") + 0.05
    put(th, impact(1.2), 0.32)
    for i in range(4):
        put(th + 0.1 + i * 0.12, pop(200, 400, dur=0.15), 0.12, rnd.uniform(-0.5, 0.5))
    for i in range(30):
        put(th + rnd.random() * 2.0, click(2500 + rnd.random() * 2500, dur=0.02), 0.04, rnd.uniform(-0.6, 0.6))
    put(th, scratch(1.6), 0.07)
    # cheers, and the end
    a = W(7, "all") - 0.1
    for i in range(160):
        tt = a + rnd.random() * (dur - a - 0.3)
        put(tt, click(1400 + rnd.random() * 2400, dur=0.025), 0.03 * min(1.0, (tt - a) / 0.5), rnd.uniform(-0.8, 0.8))
    put(W(7, "survived"), chime([392.0, 493.88, 587.33], dur=1.4, tau=0.5), 0.1)
    put(W(8, "longest"), chime([392.0, 493.88, 587.33, 783.99], dur=1.6, tau=0.6), 0.12)
