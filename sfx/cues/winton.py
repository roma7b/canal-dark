"""Sound for sims/winton (669 children, a secret, and an audience that stood up).

    python3 -m sfx sfx/cues/winton.py

Same recipe as franklin.py, darker key (D minor) that turns to D major for the payoff:
an old phone bell, wind and thunder over the camp, typewriter keys, a stamp, a train
pulling out, a low boom when the war starts, a clock in the quiet before the question,
and applause on the last line.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, key, pad, pop, riser, scratch, whoosh

TIMELINE = "sims/winton/timeline.json"
OUT = "out/winton/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/winton/narracao-fit-words.json", encoding="utf-8"))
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
F = [87.31, 130.81, 174.61, 220.0, 261.63]
BB = [58.27, 116.54, 174.61, 233.08, 293.66]
C = [65.41, 130.81, 164.81, 196.0, 261.63]
GM = [49.0, 98.0, 146.83, 196.0, 233.08]
A = [55.0, 110.0, 164.81, 220.0, 277.18]
D = [73.42, 146.83, 185.0, 220.0, 293.66]
ARP = {"DM": [293.66, 349.23, 440.0, 349.23], "F": [349.23, 440.0, 523.25, 440.0], "BB": [293.66, 349.23, 466.16, 349.23],
       "C": [329.63, 392.0, 523.25, 392.0], "GM": [293.66, 392.0, 466.16, 392.0], "A": [329.63, 440.0, 554.37, 440.0],
       "D": [369.99, 440.0, 587.33, 440.0]}
BEAT = 60 / 92


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(13)

    sections = [(0, DM, "DM"), (L(1)[0], F, "F"), (W(2, "thousands") - 0.4, DM, "DM"), (L(3)[0], BB, "BB"), (W(3, "everyone"), A, "A"),
                (L(4)[0], F, "F"), (L(5)[0], DM, "DM"), (L(6)[0], BB, "BB"), (L(7)[0], C, "C"), (L(8)[0], F, "F"), (W(8, "six"), C, "C"),
                (L(9)[0], GM, "GM"), (W(9, "war"), A, None), (L(10)[0], DM, "DM"), (L(11)[0], DM, None), (L(12)[0], BB, "BB"),
                (L(13)[0], GM, "GM"), (L(14)[0], A, None), (L(15)[0], D, "D")]
    q0, q1 = L(11)[0], L(12)[0]
    vol = envelope([(0, 0.8), (0.5, 1), (W(9, "war"), 1), (W(9, "war") + 0.3, 0.5), (L(10)[0], 0.7), (q0, 0.7), (q0 + 0.3, 0.4), (q1, 0.4),
                    (q1 + 0.4, 0.8), (L(14)[0], 0.8), (L(14)[0] + 0.2, 0.55), (L(15)[0], 0.6), (L(15)[0] + 0.5, 1.15), (dur - 0.6, 1.15), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(t, ch) for t, ch, _ in sections], volume=vol, detune=0.5, tremolo=0.2), gain=0.032)
    for si, (t0, ch, kk) in enumerate(sections):
        t1 = sections[si + 1][0] if si + 1 < len(sections) else dur - 0.3
        if kk is None:
            continue
        soft = 0.6 if L(10)[0] <= t0 < L(15)[0] else 1.0
        k, t = 0, t0
        while t < t1 - 0.05:
            put(t, blip(ARP[kk][k % 4], dur=0.24, tau=0.07), (0.034 if k % 2 else 0.044) * soft, -0.25 if k % 2 else 0.25)
            if k % 4 == 0:
                put(t, blip(ch[0] * 2, dur=0.4, tau=0.14), 0.07 * soft)
            k += 1
            t += BEAT / 2

    # ---- cuts
    for t0 in (L(1)[0], W(2, "thousands") - 0.4, L(4)[0], L(5)[0], L(7)[0], L(8)[0], L(10)[0], W(12, "invited") - 0.15):
        put(t0 - 0.15, whoosh(0.3, 2200, 500, peak=0.45), 0.08, rnd.uniform(-0.3, 0.3))

    # ---- hook
    put(W(0, "six"), pop(420, 900), 0.13)
    put(W(0, "secret"), whoosh(0.5, 2400, 900, peak=0.3, q=0.6), 0.05)
    put(W(0, "fifty"), pop(380, 760), 0.11)

    # ---- London: packing, the phone bell
    put(W(1, "packing"), scratch(0.3), 0.08)
    t = W(2, "called") - 0.1
    for i in range(14):
        put(t + i * 0.055, blip(1320.0 if i % 2 else 1480.0, dur=0.06, tau=0.02), 0.05, 0.35)

    # ---- the camp: wind, then thunder as the clouds roll in
    a = W(2, "thousands") - 0.4
    for i in range(4):
        put(a + i * 1.6, whoosh(2.2, 300, 900, peak=0.5, q=0.5), 0.05, rnd.uniform(-0.6, 0.6))
    put(W(3, "hitler") - 0.1, whoosh(2.0, 120, 60, peak=0.3), 0.18)
    put(W(3, "grabbed"), blip(49.0, dur=0.9, tau=0.4), 0.28)
    put(W(3, "grabbed") + 0.05, whoosh(1.4, 500, 120, peak=0.1, q=0.5), 0.1)

    # ---- he goes: skis clatter, the lid, out the door
    put(W(4, "canceled") + 0.35, click(500, dur=0.08), 0.14)
    put(W(4, "canceled") + 0.42, blip(130.0, dur=0.2, tau=0.05), 0.12)
    put(W(4, "canceled") + 0.4, click(900, dur=0.05), 0.08)
    put(W(4, "went"), whoosh(0.7, 700, 2000, peak=0.5), 0.07)

    # ---- the office: the rules, typewriter, photos, letters, the stamp
    put(W(5, "foster"), pop(450, 900), 0.11)
    put(W(5, "fifty"), pop(520, 1000), 0.11)
    for i in range(16):
        put(L(5)[0] + 0.15 + i * 0.16 + rnd.random() * 0.05, key(), 0.07, rnd.uniform(-0.2, 0.2))
    a, b = W(6, "photos") - 0.3, W(6, "begged") + 0.6
    for i in range(12):
        put(a + (b - a) * i / 11, pop(380 * 2 ** (i / 24), 760 * 2 ** (i / 24), dur=0.1), 0.05, rnd.uniform(-0.5, 0.5))
    for i in range(5):
        put(W(6, "begged") + i * 0.18, whoosh(0.5, 1200, 2800, peak=0.4), 0.035, rnd.uniform(-0.4, 0.4))
    put(W(7, "forged"), blip(90.0, dur=0.25, tau=0.06), 0.25)
    put(W(7, "forged"), click(500, dur=0.06), 0.16)
    put(W(7, "forged") + 0.25, blip(587.33, dur=0.25, tau=0.08), 0.05)

    # ---- the station: whistle, chugs speeding up, the board ticking
    for f in (587.33, 698.46, 880.0):
        put(W(8, "march") - 0.2, blip(f, dur=1.0, tau=0.55), 0.05, 0.3)
    t, gap = W(8, "march") - 0.2, 0.42
    while t < L(8)[1] + 0.3:
        put(t, scratch(0.08), 0.06, 0.25)
        put(t, blip(70.0, dur=0.1, tau=0.03), 0.1)
        t += gap
        gap = max(0.12, gap * 0.9)
    a, b = W(8, "march") - 0.2, W(8, "six")
    for i in range(8):
        put(a + (b - a) * (i + 1) / 8.999, click(1500 + 60 * i, dur=0.04), 0.09)
    put(W(9, "september"), pop(400, 800), 0.1)
    # war: a low boom, the board flips, then silence for "it never left"
    put(W(9, "war") - 0.1, whoosh(1.6, 200, 60, peak=0.2), 0.2)
    put(W(9, "war"), blip(41.2, dur=1.4, tau=0.6), 0.32)
    put(W(9, "war") + 0.08, click(800, dur=0.06), 0.1)
    put(W(9, "never"), blip(146.83, dur=1.2, tau=0.5), 0.07)

    # ---- the attic: years pass, the question, the lid opens
    a, b = L(10)[0] + 0.2, W(11, "learn") - 0.3
    for i in range(10):
        put(a + (b - a) * i / 9, click(2200, dur=0.03), 0.04)
    t = q0
    while t < q1 - 0.1:
        put(t, click(1100, dur=0.04), 0.09)
        t += 0.5
    put(W(12, "found") - 0.15, scratch(0.5), 0.08)
    put(W(12, "found") - 0.1, whoosh(0.7, 400, 1100, peak=0.6), 0.06)
    put(W(12, "found") + 0.4, chime([293.66, 349.23, 440.0], dur=1.0, tau=0.4), 0.07)

    # ---- the studio: the question, then they stand
    put(W(13, "held"), pop(420, 840), 0.09)
    t_r, t_up = W(14, "please"), W(15, "stood")
    put(t_r, riser(t_up - t_r, f0=200, f1=2400), 0.09)
    put(t_up, impact(1.2), 0.22)
    put(t_up, chime([293.66, 369.99, 440.0, 587.33], dur=2.2, tau=0.9), 0.15)
    # applause: many small claps
    a = W(15, "around")
    for i in range(260):
        tt = a + 0.2 + rnd.random() * (dur - a - 0.4) * (0.4 + 0.6 * rnd.random())
        put(tt, click(1400 + rnd.random() * 2400, dur=0.025), 0.035 * min(1.0, (tt - a) / 0.8), rnd.uniform(-0.8, 0.8))
