"""Sound for sims/wayne (the man who sold 10% of Apple for $800), keyed to the narration.

    python3 -m sfx sfx/cues/wayne.py

Same recipe as franklin.py: a plucked bed in G that drops out for the "does he regret
it?" line, cash and coin clinks on money words, one riser into the payoff and one
impact on "dollars".
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, scratch, whoosh

TIMELINE = "sims/wayne/timeline.json"
OUT = "out/wayne/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/wayne/narracao-fit-words.json", encoding="utf-8"))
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


G = [98.0, 146.83, 196.0, 246.94, 293.66]
EM = [82.41, 123.47, 164.81, 196.0, 246.94]
C = [65.41, 130.81, 164.81, 196.0, 261.63]
D = [73.42, 146.83, 185.0, 220.0, 293.66]
AM = [55.0, 110.0, 164.81, 220.0, 261.63]
ARP = {"G": [392.0, 493.88, 587.33, 493.88], "EM": [329.63, 392.0, 493.88, 392.0], "C": [329.63, 392.0, 523.25, 392.0],
       "D": [369.99, 440.0, 587.33, 440.0], "AM": [329.63, 440.0, 523.25, 440.0]}
BEAT = 60 / 96


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(9)

    def coins(t, n, spread=0.25, gain=0.07):
        for i in range(n):
            f = 2600 + rnd.random() * 1800
            dt = rnd.random() * spread
            put(t + dt, blip(f, dur=0.12, tau=0.03), gain * (0.6 + 0.4 * rnd.random()), rnd.uniform(-0.5, 0.5))
            put(t + dt, click(f * 1.3, dur=0.02), gain * 0.5, rnd.uniform(-0.5, 0.5))

    def cash(t, g=0.12):
        put(t, scratch(0.18), g)
        put(t + 0.05, pop(700, 1200, dur=0.1), g * 0.7)

    sections = [(0, G, "G"), (L(1)[0], C, "C"), (L(2)[0], EM, "EM"), (L(3)[0], G, "G"), (L(4)[0], D, "D"), (L(5)[0], AM, "AM"),
                (L(6)[0], EM, "EM"), (L(7)[0], C, "C"), (L(8)[0], G, "G"), (L(9)[0], D, None), (L(10)[0], C, "C"), (L(11)[0], G, "G")]
    vol = envelope([(0, 0.8), (0.5, 1), (L(9)[0], 1), (L(9)[0] + 0.3, 0.5), (L(10)[0], 0.5), (L(10)[0] + 0.4, 1), (dur - 0.6, 1.1), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(t, ch) for t, ch, _ in sections], volume=vol, detune=0.5, tremolo=0.2), gain=0.03)
    for si, (t0, ch, key) in enumerate(sections):
        t1 = sections[si + 1][0] if si + 1 < len(sections) else dur - 0.3
        if key is None:
            continue
        k, t = 0, t0
        while t < t1 - 0.05:
            put(t, blip(ARP[key][k % 4], dur=0.22, tau=0.06), 0.035 if k % 2 else 0.045, -0.25 if k % 2 else 0.25)
            if k % 4 == 0:
                put(t, blip(ch[0] * 2, dur=0.35, tau=0.12), 0.07)
            k += 1
            t += BEAT / 2

    # hook: the certificate, then $800
    put(W(0, "percent"), pop(500, 950), 0.14)
    cash(W(0, "eight"))
    # cuts and moves
    for t0 in (L(1)[0], L(4)[0], L(5)[0], L(6)[0], L(8)[0], L(9)[0]):
        put(t0 - 0.15, whoosh(0.3, 2200, 500, peak=0.45), 0.09, rnd.uniform(-0.3, 0.3))
    # the argument
    for i in range(6):
        put(W(2, "arguing") + i * 0.12, blip(220.0 + 30 * (i % 2), dur=0.1, tau=0.03), 0.07, -0.3 if i % 2 else 0.3)
    put(W(2, "ronald") - 0.2, whoosh(0.8, 600, 1800, peak=0.5), 0.06)
    put(W(3, "drew"), scratch(0.6), 0.1)
    put(W(3, "wrote"), scratch(0.6), 0.1)
    put(W(3, "ten"), pop(500, 950), 0.14)
    # the order and the loan
    put(W(4, "order"), pop(450, 900), 0.12)
    cash(W(4, "borrowed"))
    # the worry: debt lands on him
    put(W(5, "math"), blip(330.0, dur=0.3, tau=0.1), 0.08)
    put(W(5, "debts") - 0.1, whoosh(0.5, 2600, 400, peak=0.8), 0.08)
    put(W(5, "land"), blip(70.0, dur=0.35, tau=0.08), 0.3)
    put(W(5, "land"), click(500, dur=0.06), 0.15)
    # quitting, $800, $1,500, the door rolls down
    put(W(6, "twelve"), pop(520, 980), 0.12)
    put(W(6, "quit"), blip(196.0, dur=0.4, tau=0.15), 0.12)
    cash(W(6, "eight"))
    put(W(7, "year"), pop(500, 900), 0.1)
    cash(W(7, "fifteen"))
    put(W(7, "forever") - 0.2, whoosh(0.8, 900, 200, peak=0.3), 0.1)
    put(W(7, "forever") + 0.55, blip(65.0, dur=0.3, tau=0.07), 0.3)
    # the boom
    a, b = W(8, "apple"), W(8, "trillions") + 0.2
    for i in range(12):
        put(a + (b - a) * i / 11, blip(392.0 * (2 ** (i / 12)), dur=0.14, tau=0.04), 0.06)
    put(W(8, "ipod"), pop(500, 1000), 0.12)
    put(W(8, "iphone"), pop(600, 1100), 0.12)
    put(W(8, "trillions"), chime([587.33, 739.99, 880.0], dur=1.0, tau=0.35), 0.1)
    # the question: a clock in the quiet
    t = L(9)[0]
    while t < L(10)[0] - 0.1:
        put(t, click(1100, dur=0.04), 0.09)
        t += 0.5
    put(W(10, "cemetery") - 0.05, pop(400, 800, dur=0.2), 0.12)
    # payoff
    t_ten = W(11, "ten")
    t_dol = W(11, "dollars")
    put(t_ten - 0.3, riser(t_dol - t_ten + 0.3, f0=220, f1=3600), 0.12)
    put(t_dol, impact(1.2), 0.4)
    coins(t_dol, 70, 1.0, 0.05)
    put(t_dol, chime([392.0, 493.88, 587.33, 783.99], dur=1.6, tau=0.6), 0.14)
