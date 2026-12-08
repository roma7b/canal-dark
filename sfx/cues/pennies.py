"""Sound for the stickman video "Hero or criminal? The penny auctions" (1933), keyed to the narration.

    python3 -m sfx sfx/cues/pennies.py

A plucked folk bed, an auctioneer's gavel on every penny bid, coins clinking back to the bank, a crowd
murmur in the yard, newspaper whooshes, a low pulse and riser under the Le Mars courtroom, a marching
drum for the Guard, and an unresolved chord on the closing question.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, scratch, whoosh

TIMELINE = "stickman/code/src/videos/05_pennies/voice/timeline.json"
OUT = "out/pennies/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("stickman/code/src/videos/05_pennies/voice/narracao-fit-words.json", encoding="utf-8"))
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


DM = [73.42, 146.83, 220.0, 293.66, 349.23]
BB = [58.27, 116.54, 174.61, 233.08, 293.66]
F = [87.31, 130.81, 174.61, 220.0, 261.63]
C = [65.41, 130.81, 164.81, 196.0, 261.63]
A = [55.0, 110.0, 164.81, 220.0, 277.18]
ARP = {"DM": [293.66, 349.23, 440.0, 349.23], "BB": [293.66, 349.23, 466.16, 349.23], "F": [349.23, 440.0, 523.25, 440.0], "C": [329.63, 392.0, 523.25, 392.0], "A": [329.63, 440.0, 554.37, 440.0]}
BEAT = 60 / 100


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(33)

    def bed(sections, q0, q1):
        vol = envelope([(0, 0.9), (q0, 1), (q0 + 0.3, 0.45), (q1, 0.45), (q1 + 0.3, 1.0), (dur - 0.5, 1.0), (dur, 0)])
        mix.put_stereo(0, *pad(dur, [(t, ch) for t, ch, _ in sections], volume=vol, detune=0.5, tremolo=0.2), gain=0.03)
        for si, (t0, ch, kk) in enumerate(sections):
            t1 = sections[si + 1][0] if si + 1 < len(sections) else dur - 0.3
            if kk is None:
                continue
            k, t = 0, t0
            while t < t1 - 0.05:
                put(t, blip(ARP[kk][k % 4], dur=0.2, tau=0.05), 0.032 if k % 2 else 0.042, -0.25 if k % 2 else 0.25)
                if k % 4 == 0:
                    put(t, blip(ch[0] * 2, dur=0.35, tau=0.12), 0.07)
                k += 1
                t += BEAT / 2
        t = q0
        while t < q1 - 0.1:
            put(t, blip(55.0, dur=0.15, tau=0.04), 0.14)
            put(t + 0.16, blip(55.0, dur=0.12, tau=0.04), 0.09)
            t += 0.55
        put(q0, riser(q1 - q0, f0=180, f1=2800), 0.09)

    sections = [(0, DM, "DM"), (L(1)[0], BB, "BB"), (L(2)[0], F, "F"), (L(3)[0], C, "C"), (L(4)[0], F, "F"), (L(5)[0], C, "C"),
                (L(6)[0], DM, None), (L(7)[0], BB, None), (L(8)[0], F, "F"), (L(9)[0], A, None)]
    bed(sections, L(6)[0], L(8)[0])
    for n in range(1, 10):
        put(L(n)[0] - 0.15, whoosh(0.3, 2200, 500, peak=0.45), 0.07, rnd.uniform(-0.3, 0.3))
    gavel = lambda t, g=0.1: (put(t, click(420, dur=0.05), g), put(t + 0.02, pop(300, 160, dur=0.08), g * 0.8))
    # hook: penny bids and the gavel
    gavel(W(0, "pennies"), 0.12)
    for i in range(3):
        put(W(0, "pennies") + 0.25 + i * 0.09, blip(2093.0 + i * 180, dur=0.12, tau=0.03), 0.035, rnd.uniform(-0.4, 0.4))
    # the bank: a stamp on the foreclosure
    put(W(1, "taking"), impact(0.5), 0.07)
    # the neighbours: murmur and footsteps in the yard
    a, b = W(2, "neighbors"), L(3)[0]
    for i in range(70):
        put(a + rnd.random() * (b - a), click(600 + rnd.random() * 800, dur=0.03), 0.018, rnd.uniform(-0.8, 0.8))
    # the bids
    gavel(W(3, "nickel"))
    gavel(W(3, "cents"))
    put(W(3, "warned"), blip(98.0, dur=0.4, tau=0.15), 0.08)
    # handed back; pennies to the bank
    put(W(4, "family"), chime([349.23, 440.0, 523.25], dur=1.2, tau=0.5), 0.08)
    t = W(4, "pennies")
    for i in range(6):
        put(t + i * 0.07, blip(1900.0 + rnd.random() * 900, dur=0.1, tau=0.025), 0.035, rnd.uniform(-0.5, 0.5))
    # the newspaper
    put(W(5, "seventy"), scratch(0.2), 0.06)
    put(W(5, "fifteen"), pop(500, 800, dur=0.1), 0.07)
    # the courtroom and the mob
    gavel(W(6, "judge"), 0.12)
    put(W(7, "dragged"), impact(0.7), 0.12)
    put(W(7, "rope"), blip(73.42, dur=0.8, tau=0.3), 0.1)
    # the Guard: marching drum
    t = W(7, "governor")
    while t < L(8)[0] - 0.1:
        put(t, click(220, dur=0.06), 0.07, -0.2)
        put(t + 0.3, click(260, dur=0.04), 0.04, 0.2)
        t += 0.6
    put(W(7, "national"), impact(0.6), 0.09)
    # the question: an open chord that does not resolve
    put(W(9, "heroes"), blip(1046.5, dur=0.6, tau=0.2), 0.05, -0.4)
    put(W(9, "criminals"), blip(987.77, dur=0.6, tau=0.2), 0.05, 0.4)
    put(W(9, "comments"), chime([440.0, 554.37, 659.25, 987.77], dur=2.2, tau=0.9), 0.1)
