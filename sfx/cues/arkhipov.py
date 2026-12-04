"""Sound for sims/arkhipov (the third vote), keyed to the narration.

    python3 -m sfx sfx/cues/arkhipov.py

Short format: a sonar ping and hull creaks, depth charges booming (low, muffled) through the
inside shots, a sting on each card, a heartbeat before "what did the third one say?", one impact
on Arkhipov's "no", bubbles as the sub surfaces, and a calm chime at the end.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, scratch, whoosh

TIMELINE = "sims/arkhipov/timeline.json"
OUT = "out/arkhipov/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/arkhipov/narracao-fit-words.json", encoding="utf-8"))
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
    rnd = random.Random(47)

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

    sections = [(0, AM, "AM"), (L(1)[0], F, "F"), (L(2)[0], E, "E"), (L(3)[0], AM, "AM"), (L(4)[0], F, "F"), (L(5)[0], E, "E"), (L(6)[0], E, None), (L(7)[0], C, "C"), (L(8)[0], G, "G")]
    bed(sections, L(6)[0], L(7)[0])
    for t0 in (L(1)[0], W(1, "soviet") - 0.3, L(2)[0], W(2, "dropping") - 0.3, L(3)[0], L(4)[0], W(4, "ordered") - 0.3, L(5)[0], L(6)[0], L(7)[0], W(7, "submarine") - 0.3, L(8)[0]):
        put(t0 - 0.15, whoosh(0.3, 2200, 500, peak=0.45), 0.08, rnd.uniform(-0.3, 0.3))
    # sonar pings and hull creaks
    for t0 in (0.1, W(1, "soviet"), W(2, "found")):
        put(t0, blip(1318.5, dur=1.2, tau=0.5), 0.05)
    for i in range(8):
        put(L(3)[0] + rnd.random() * (L(5)[0] - L(3)[0]), scratch(0.4), 0.04, rnd.uniform(-0.6, 0.6))
    # the cards in the hook
    put(W(0, "voted") - 0.1, pop(400, 700, dur=0.12), 0.1)
    put(W(0, "voted") + 0.15, pop(400, 700, dur=0.12), 0.1)
    put(W(0, "no") - 0.1, blip(98.0, dur=0.4, tau=0.15), 0.18)
    # depth charges: muffled booms (same times as the picture)
    d0 = W(2, "dropping")
    booms = [d0 + 0.5 + i * 0.72 + (i % 3) * 0.13 for i in range(18)]
    end_b = L(5)[0]
    for tb in booms:
        if tb >= end_b:
            break
        put(tb, blip(48.0, dur=0.9, tau=0.35), 0.22)
        put(tb, whoosh(0.8, 120, 70, peak=0.1, q=0.5), 0.12, rnd.uniform(-0.3, 0.3))
    put(W(3, "contact"), click(1200, dur=0.05), 0.06)
    # the vote
    put(W(5, "yes"), pop(400, 700, dur=0.12), 0.12)
    put(W(5, "yes", 1), pop(400, 700, dur=0.12), 0.12)
    tn = W(7, "no")
    put(tn - 0.05, impact(1.2), 0.3)
    put(W(7, "backed"), blip(146.83, dur=0.6, tau=0.25), 0.07)
    # surfacing: bubbles and a rush of water
    ts = W(7, "submarine") - 0.3
    put(ts, whoosh(2.0, 300, 1200, peak=0.6, q=0.5), 0.1)
    for i in range(40):
        put(ts + rnd.random() * 2.2, pop(600 + rnd.random() * 800, 1200 + rnd.random() * 800, dur=0.05), 0.03, rnd.uniform(-0.6, 0.6))
    put(W(7, "surfaced"), chime([392.0, 493.88, 587.33], dur=1.4, tau=0.5), 0.1)
    put(W(8, "forty"), chime([392.0, 493.88, 587.33, 783.99], dur=1.6, tau=0.6), 0.12)
