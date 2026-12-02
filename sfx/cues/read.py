"""Sound for sims/read (the janitor who left $8 million), keyed to the narration.

    python3 -m sfx sfx/cues/wayne.py

Same recipe as franklin.py: a plucked bed in G that drops out for the "does he regret
it?" line, cash and coin clinks on money words, one riser into the payoff and one
impact on "dollars".
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, scratch, whoosh

TIMELINE = "sims/read/timeline.json"
OUT = "out/read/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/read/narracao-fit-words.json", encoding="utf-8"))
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
                (L(7)[0], EM, "EM"), (L(8)[0], C, "C"), (L(9)[0], G, "G"), (L(10)[0], D, "D"), (L(11)[0], D, None), (L(12)[0], C, "C"),
                (L(13)[0], G, "G"), (L(14)[0], EM, "EM"), (L(15)[0], G, "G")]
    vol = envelope([(0, 0.8), (0.5, 1), (L(11)[0], 1), (L(11)[0] + 0.3, 0.5), (L(12)[0], 0.5), (L(12)[0] + 0.4, 1), (dur - 0.6, 1.1), (dur, 0)])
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

    # hook: pump, mop, pins, then the fortune
    put(W(0, "pumped"), click(900, dur=0.06), 0.15)
    put(W(0, "mopped"), scratch(0.4), 0.1)
    put(W(0, "pins"), pop(800, 1400, dur=0.1), 0.12)
    put(W(0, "died"), chime([783.99, 659.25, 523.25], dur=1.2, tau=0.5), 0.07)
    put(W(0, "eight") - 0.1, impact(0.9), 0.25)
    coins(W(0, "eight"), 40, 0.8, 0.05)
    for t0 in (L(1)[0], L(2)[0], W(2, "janitor"), L(3)[0], L(5)[0], L(8)[0], L(9)[0], L(12)[0], W(12, "bought"), L(15)[0]):
        put(t0 - 0.15, whoosh(0.3, 2200, 500, peak=0.45), 0.09, rnd.uniform(-0.3, 0.3))
    # chopping wood
    t = W(3, "cut")
    while t < L(4)[0] - 0.1:
        put(t, click(420, dur=0.07), 0.14)
        t += 2 * 3.14159 / 7
    put(W(3, "dime"), blip(2600.0, dur=0.15, tau=0.04), 0.1)
    for i in range(4):
        put(W(4, "nobody") - 0.2 + i * 0.08, pop(450 + i * 60, 800 + i * 80, dur=0.1), 0.07)
    # the will
    put(W(5, "will"), scratch(0.5), 0.12)
    put(W(6, "two"), pop(500, 950), 0.12)
    put(W(7, "part") - 0.4, riser(W(7, "expected") - W(7, "part") + 0.6, f0=200, f1=1600), 0.06)
    # the gifts
    put(W(8, "four"), pop(500, 1000), 0.14)
    coins(W(8, "hospital"), 14, 0.6, 0.05)
    put(W(9, "one"), pop(600, 1100), 0.14)
    coins(W(9, "library"), 10, 0.5, 0.05)
    put(W(10, "biggest"), chime([587.33, 739.99, 880.0], dur=1.0, tau=0.35), 0.1)
    # the question: a clock in the quiet
    t = L(11)[0]
    while t < L(12)[0] - 0.1:
        put(t, click(1100, dur=0.04), 0.09)
        t += 0.5
    # the explanation
    put(W(12, "journal"), scratch(0.4), 0.1)
    for i in range(6):
        put(W(12, "bought") + i * 0.12, pop(450 + i * 60, 850 + i * 80, dur=0.12), 0.09)
    put(W(13, "tech"), blip(150.0, dur=0.3, tau=0.1), 0.15)
    a, b = W(13, "cash"), W(14, "sold")
    t = a
    while t < b:
        put(t, blip(2400 + 800 * ((t - a) / (b - a)), dur=0.1, tau=0.03), 0.04, rnd.uniform(-0.4, 0.4))
        t += 0.13
    a, b = W(14, "owned"), W(14, "ninety") + 0.6
    for i in range(20):
        put(a + (b - a) * i / 19, click(1600 + i * 40, dur=0.02), 0.06)
    # payoff
    t_pay = W(15, "paycheck")
    t_dol = W(15, "dollars")
    put(t_pay, riser(t_dol - t_pay, f0=220, f1=3600), 0.12)
    put(t_dol, impact(1.2), 0.4)
    coins(t_dol, 70, 1.0, 0.05)
    put(t_dol, chime([392.0, 493.88, 587.33, 783.99], dur=1.6, tau=0.6), 0.14)
