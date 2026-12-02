"""Sound for sims/gimli (the Gimli Glider), keyed to the narration.

    python3 -m sfx sfx/cues/gimli.py

Same recipe as franklin.py in A minor, resolving to C major for the ending: a jet drone
that dies engine by engine, a fuel alarm, the little ram-air propeller whirring, race
cars on the strip, a riser through the glider trick, an impact when the nose collapses,
scraping until it stops, a chime on "stopped short of the crowd" and applause at the end.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, scratch, whoosh

TIMELINE = "sims/gimli/timeline.json"
OUT = "out/gimli/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/gimli/narracao-fit-words.json", encoding="utf-8"))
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
C = [65.41, 130.81, 164.81, 196.0, 261.63]
G = [98.0, 146.83, 196.0, 246.94, 293.66]
DM = [73.42, 146.83, 174.61, 220.0, 293.66]
E = [82.41, 123.47, 164.81, 207.65, 246.94]
ARP = {"AM": [329.63, 440.0, 523.25, 440.0], "F": [349.23, 440.0, 523.25, 440.0], "C": [329.63, 392.0, 523.25, 392.0],
       "G": [392.0, 493.88, 587.33, 493.88], "DM": [293.66, 349.23, 440.0, 349.23], "E": [329.63, 415.3, 493.88, 415.3]}
BEAT = 60 / 100


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(17)

    sections = [(0, AM, "AM"), (L(1)[0], C, "C"), (L(2)[0], F, "F"), (L(3)[0], DM, "DM"), (L(4)[0], E, "E"), (L(5)[0], AM, "AM"),
                (L(6)[0], F, "F"), (L(7)[0], DM, "DM"), (W(7, "gimli"), G, "G"), (L(8)[0], C, "C"), (L(9)[0], E, None),
                (L(10)[0], AM, "AM"), (W(10, "sideways"), F, "F"), (L(11)[0], E, None), (L(12)[0], C, "C"), (L(13)[0], C, "C")]
    q0, q1 = L(9)[0], L(10)[0]
    vol = envelope([(0, 0.8), (0.5, 1), (q0, 1), (q0 + 0.3, 0.4), (q1, 0.4), (q1 + 0.4, 1), (L(11)[0], 1), (L(11)[0] + 0.3, 0.5),
                    (L(12)[0], 0.5), (L(12)[0] + 0.4, 1.1), (dur - 0.6, 1.1), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(t, ch) for t, ch, _ in sections], volume=vol, detune=0.5, tremolo=0.2), gain=0.03)
    for si, (t0, ch, kk) in enumerate(sections):
        t1 = sections[si + 1][0] if si + 1 < len(sections) else dur - 0.3
        if kk is None:
            continue
        k, t = 0, t0
        while t < t1 - 0.05:
            put(t, blip(ARP[kk][k % 4], dur=0.22, tau=0.06), 0.034 if k % 2 else 0.044, -0.25 if k % 2 else 0.25)
            if k % 4 == 0:
                put(t, blip(ch[0] * 2, dur=0.35, tau=0.12), 0.07)
            k += 1
            t += BEAT / 2

    # ---- cuts
    for t0 in (L(1)[0], L(4)[0], W(4, "left") - 0.35, L(6)[0], W(6, "tiny") - 0.25, L(7)[0], L(8)[0], L(10)[0], L(11)[0]):
        put(t0 - 0.15, whoosh(0.3, 2200, 500, peak=0.45), 0.08, rnd.uniform(-0.3, 0.3))

    # ---- the jet drone in the air, until both engines are gone
    def drone(a, b, g):
        t = a
        while t < b:
            put(t, whoosh(1.2, 260, 240, peak=0.5, q=0.4), g, rnd.uniform(-0.2, 0.2))
            t += 0.9
    drone(0, L(1)[0], 0.05)
    drone(W(4, "left") - 0.35, W(4, "died"), 0.06)
    drone(W(4, "died"), W(4, "right") + 0.2, 0.035)
    for t0 in (W(4, "died"), W(4, "right") + 0.2):
        put(t0 - 0.05, whoosh(1.6, 900, 70, peak=0.15, q=0.6), 0.12)
        put(t0, blip(65.0, dur=0.5, tau=0.2), 0.12)
    put(W(0, "fuel"), whoosh(1.4, 900, 70, peak=0.15, q=0.6), 0.08)
    put(W(0, "forty"), pop(400, 800), 0.1)
    put(W(0, "hobby") - 0.2, whoosh(1.4, 1200, 2600, peak=0.5, q=0.5), 0.05)

    # ---- the ramp: the math
    put(W(2, "metric"), click(1200, dur=0.05), 0.08)
    put(W(3, "pounds") - 0.1, scratch(0.4), 0.1)
    put(W(3, "pounds") + 0.25, blip(196.0, dur=0.3, tau=0.1), 0.08)
    put(W(3, "half") - 0.2, pop(380, 600, dur=0.2), 0.1)
    put(W(3, "half"), blip(155.56, dur=0.5, tau=0.2), 0.08)

    # ---- cockpit: the fuel alarm, screens going dark, the little propeller
    t = W(4, "alarm") - 0.05
    for i in range(8):
        put(t + i * 0.23, blip(880.0 if i % 2 == 0 else 740.0, dur=0.12, tau=0.04), 0.05, 0.1)
    for i in range(4):
        put(W(6, "screens") + i * 0.22, click(700 - i * 80, dur=0.05), 0.09)
    put(W(6, "dark"), blip(55.0, dur=0.6, tau=0.25), 0.15)
    put(W(6, "tiny") - 0.1, click(900, dur=0.06), 0.1)
    for i in range(6):
        put(W(6, "tiny") + i * 0.3, whoosh(0.5, 600 + i * 300, 1400 + i * 300, peak=0.5, q=1.4), 0.03)
    put(W(7, "officer"), pop(450, 900), 0.1)
    put(W(7, "gimli"), chime([392.0, 493.88, 587.33], dur=0.9, tau=0.3), 0.08)

    # ---- the strip: race cars, then a silent jet in the sky
    for i in range(4):
        put(L(8)[0] + 0.3 + i * 0.9, whoosh(0.8, 500, 1500, peak=0.5), 0.07, -0.6 + 0.4 * i)
    put(W(8, "families"), pop(500, 1000), 0.1)
    t = q0
    while t < q1 - 0.1:
        put(t, click(1100, dur=0.04), 0.09)
        t += 0.5

    # ---- the glider trick, then the landing
    put(W(10, "sideways") - 0.2, whoosh(1.6, 300, 1200, peak=0.6, q=0.5), 0.12)
    t_r, t_hit = W(10, "drop"), W(11, "collapsed")
    put(t_r, riser(t_hit - t_r, f0=200, f1=3000), 0.11)
    td = L(11)[0] - 0.12 + 0.9
    put(td, blip(60.0, dur=0.3, tau=0.08), 0.25)
    put(td, click(400, dur=0.08), 0.12)
    put(t_hit, impact(1.2), 0.38)
    t = t_hit
    while t < W(12, "stopped") + 0.2:
        put(t, scratch(0.14), 0.09, rnd.uniform(-0.3, 0.3))
        put(t + 0.03, click(2000 + rnd.random() * 2000, dur=0.02), 0.04, rnd.uniform(-0.5, 0.5))
        t += 0.1
    put(W(12, "stopped") + 0.25, chime([261.63, 329.63, 392.0, 523.25], dur=1.8, tau=0.7), 0.13)
    # cheers: applause from the crowd
    a = W(13, "serious") - 0.2
    for i in range(240):
        tt = a + rnd.random() * (dur - a - 0.3)
        put(tt, click(1400 + rnd.random() * 2400, dur=0.025), 0.035 * min(1.0, (tt - a) / 0.6), rnd.uniform(-0.8, 0.8))
    put(W(13, "twenty"), pop(420, 840), 0.09)
