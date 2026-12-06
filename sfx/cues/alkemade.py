"""Sound for the stickman video "No parachute, 18,000 feet" (Nicholas Alkemade, 1944), keyed to the narration.

    python3 -m sfx sfx/cues/alkemade.py

Wind roaring past a falling man, a droning bomber, flak on "hit" and crackling fire, the fuselage
fire, a gust as he jumps, then the quiet snowy forest; a heartbeat before "how did he survive?",
branches snapping and one impact into the snow, and a warm chime for the certificate.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, scratch, whoosh

TIMELINE = "stickman/code/src/videos/03_alkemade/voice/timeline.json"
OUT = "out/alkemade/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("stickman/code/src/videos/03_alkemade/voice/narracao-fit-words.json", encoding="utf-8"))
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
    rnd = random.Random(67)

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

    sections = [(0, AM, None), (L(1)[0], AM, "AM"), (L(2)[0], E, None), (L(3)[0], E, None), (L(4)[0], F, "F"), (L(5)[0], C, "C"), (L(6)[0], E, None), (L(7)[0], AM, "AM"), (L(8)[0], F, "F"), (L(9)[0], C, "C")]
    bed(sections, L(6)[0], L(7)[0])
    for t0 in (L(1)[0], L(2)[0], W(2, "his") - 0.3, L(3)[0], W(3, "eighteen") - 0.3, L(4)[0], L(5)[0], L(6)[0], L(7)[0], L(8)[0], W(8, "then") - 0.12, L(9)[0]):
        put(t0 - 0.15, whoosh(0.3, 2200, 500, peak=0.45), 0.07, rnd.uniform(-0.3, 0.3))
    def wind(a, b, g):
        t = a
        while t < b:
            put(t, whoosh(1.2, 500, 1400, peak=0.5, q=0.5), g, rnd.uniform(-0.6, 0.6))
            t += 0.7
    def drone(a, b, g):
        t = a
        while t < b:
            put(t, whoosh(0.6, 90, 130, peak=0.5, q=0.6), g)
            put(t, blip(55.0, dur=0.5, tau=0.25), g * 0.6)
            t += 0.35
    wind(0, L(1)[0], 0.11)
    drone(L(1)[0], L(4)[0], 0.05)
    th = W(2, "hit")
    for k in range(3):
        put(th - 0.2 + k * 0.35, blip(48.0, dur=0.6, tau=0.2), 0.16)
    t = th
    while t < L(3)[0] + 3.2:
        put(t, scratch(0.08), 0.03, rnd.uniform(-0.5, 0.5))
        t += 0.12 + rnd.random() * 0.1
    put(W(3, "jumped") + 0.1, whoosh(1.2, 300, 2000, peak=0.3, q=0.5), 0.12)
    wind(W(3, "jumped") + 0.3, L(4)[0], 0.12)
    # the snowy forest: soft and still
    for i in range(20):
        put(L(4)[0] + rnd.random() * (L(8)[0] - L(4)[0]), click(4800 + rnd.random() * 2000, dur=0.02), 0.012, rnd.uniform(-0.7, 0.7))
    put(W(5, "twisted"), blip(110.0, dur=0.3, tau=0.1), 0.08)
    # the fall through the pine
    tp = W(7, "branches") - 0.1
    for k in range(6):
        put(tp + k * 0.13, click(900 + rnd.random() * 600, dur=0.05), 0.12, rnd.uniform(-0.4, 0.4))
        put(tp + k * 0.13, scratch(0.1), 0.06)
    put(W(7, "snow") + 0.05, impact(1.0), 0.26)
    put(W(7, "snow") + 0.05, whoosh(0.8, 1200, 400, peak=0.1, q=0.6), 0.1)
    put(W(8, "gestapo"), blip(98.0, dur=0.5, tau=0.2), 0.08)
    put(W(8, "parachute"), pop(400, 700, dur=0.12), 0.1)
    put(W(9, "certificate"), chime([392.0, 493.88, 587.33, 783.99], dur=1.8, tau=0.7), 0.12)
    put(L(9)[1] + 0.25, pop(500, 900, dur=0.12), 0.08)
