"""Sound for sims/ba5390 (the captain sucked out of the window), keyed to the narration.

    python3 -m sfx sfx/cues/ba5390.py

Short format: a bang and a roar of wind from the first frame, papers flapping in the
cockpit, a bed in D minor that drops out for "was the captain alive?", one impact on
"He was", and a chime that turns on "wrong bolts".
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, scratch, whoosh

TIMELINE = "sims/ba5390/timeline.json"
OUT = "out/ba5390/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/ba5390/narracao-fit-words.json", encoding="utf-8"))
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
BB = [58.27, 116.54, 174.61, 233.08, 293.66]
A = [55.0, 110.0, 164.81, 220.0, 277.18]
F = [87.31, 130.81, 174.61, 220.0, 261.63]
ARP = {"DM": [293.66, 349.23, 440.0, 349.23], "BB": [293.66, 349.23, 466.16, 349.23], "A": [329.63, 440.0, 554.37, 440.0], "F": [349.23, 440.0, 523.25, 440.0]}
BEAT = 60 / 104


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(29)
    sections = [(0, DM, "DM"), (L(2)[0], BB, "BB"), (L(4)[0], A, "A"), (L(6)[0], DM, "DM"), (L(7)[0], A, None), (L(8)[0], F, "F"), (L(9)[0], BB, "BB")]
    q0, q1 = L(7)[0], L(8)[0]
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
    for t0 in (L(1)[0], L(2)[0], L(3)[0], L(4)[0], L(5)[0], L(6)[0], L(8)[0], L(9)[0]):
        put(t0 - 0.15, whoosh(0.3, 2200, 500, peak=0.45), 0.08, rnd.uniform(-0.3, 0.3))
    # the bang and the wind
    put(0.0, impact(0.8), 0.18)
    put(W(0, "blew"), click(300, dur=0.1), 0.15)
    t = 0.05
    while t < L(6)[0]:
        put(t, whoosh(1.4, 500, 900, peak=0.5, q=0.4), 0.05 if L(2)[0] <= t < L(3)[0] or t >= L(4)[0] else 0.08, rnd.uniform(-0.5, 0.5))
        t += 0.9
    # papers flapping in the cockpit
    for i in range(20):
        tt = L(2)[0] + rnd.random() * (L(6)[0] - L(2)[0])
        put(tt, scratch(0.08), 0.04, rnd.uniform(-0.6, 0.6))
    put(W(2, "grabbed"), pop(300, 600, dur=0.2), 0.1)
    put(W(3, "roar"), whoosh(1.6, 200, 600, peak=0.4, q=0.4), 0.12)
    put(W(5, "dead"), blip(146.83, dur=0.6, tau=0.25), 0.07)
    # landing
    td = L(6)[0] - 0.12 + 0.9
    put(td, blip(60.0, dur=0.3, tau=0.08), 0.22)
    put(td, click(400, dur=0.08), 0.12)
    t = q0
    while t < q1 - 0.1:
        put(t, click(1100, dur=0.04), 0.09)
        t += 0.5
    put(q0 + 0.2, riser(q1 - q0 - 0.2, f0=220, f1=2600), 0.09)
    put(q1, impact(1.2), 0.3)
    put(q1, chime([349.23, 440.0, 523.25], dur=1.4, tau=0.5), 0.1)
    put(W(9, "wrong"), blip(98.0, dur=0.3, tau=0.08), 0.18)
    put(W(9, "bolts"), click(900, dur=0.05), 0.12)
