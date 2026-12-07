"""Sound for the stickman video "Yes, Virginia" (1897), keyed to the narration.

    python3 -m sfx sfx/cues/virginia.py

A warm music-box bed, a ticking clock and pen scratches in the editor's office, a little girl's question,
the letter landing on the desk, a heartbeat before "what would a man like that tell a little girl?",
one soft impact and a bright chime on "Yes, Virginia", street bustle and a horse, letters raining on the
teacher's desk, and sleigh-bell sparkle at the end.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, scratch, whoosh

TIMELINE = "stickman/code/src/videos/04_virginia/voice/timeline.json"
OUT = "out/virginia/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("stickman/code/src/videos/04_virginia/voice/narracao-fit-words.json", encoding="utf-8"))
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
    rnd = random.Random(71)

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

    sections = [(0, C, "C"), (L(1)[0], F, "F"), (L(2)[0], AM, "AM"), (L(3)[0], E, "E"), (L(4)[0], E, None), (L(5)[0], C, "C"), (L(6)[0], F, "F"), (L(7)[0], C, "C"), (L(8)[0], G, "G")]
    bed(sections, L(4)[0], L(5)[0])
    for t0 in (L(1)[0], L(2)[0], L(3)[0], L(4)[0], L(5)[0], W(5, "exists") - 0.12, L(6)[0], L(7)[0], L(8)[0]):
        put(t0 - 0.15, whoosh(0.3, 2200, 500, peak=0.45), 0.07, rnd.uniform(-0.3, 0.3))
    # the office: a clock ticking, a pen scratching
    for a, b in ((0, L(1)[0]), (L(3)[0], L(5)[0])):
        t = a
        while t < b:
            put(t, click(1500, dur=0.02), 0.03, 0.4)
            t += 0.5
    for i in range(14):
        put(1.0 + rnd.random() * 2.5, scratch(0.08), 0.03)
    put(W(0, "september"), pop(500, 800, dur=0.1), 0.08)
    # writing the letter
    t = W(2, "write")
    while t < L(3)[0] - 0.3:
        put(t, scratch(0.1), 0.035)
        t += 0.25 + rnd.random() * 0.1
    put(W(3, "landed"), scratch(0.2), 0.08)
    put(W(3, "landed") + 0.15, click(500, dur=0.06), 0.08)
    put(W(3, "civil"), blip(98.0, dur=0.4, tau=0.15), 0.08)
    # the answer
    ty = W(5, "yes")
    put(ty - 0.05, impact(0.9), 0.18)
    put(ty, chime([523.25, 659.25, 783.99, 1046.5], dur=1.8, tau=0.7), 0.12)
    # street: bustle and a horse
    a = W(5, "exists") - 0.12
    for i in range(50):
        put(a + rnd.random() * (L(6)[0] - a), click(700 + rnd.random() * 900, dur=0.03), 0.02, rnd.uniform(-0.8, 0.8))
    t = a
    while t < L(6)[0]:
        put(t, click(380, dur=0.05), 0.05, -0.3)
        put(t + 0.22, click(340, dur=0.05), 0.04, -0.3)
        t += 0.55
    put(W(6, "name"), blip(146.83, dur=0.5, tau=0.2), 0.06)
    # letters raining on the teacher's desk
    for i in range(40):
        put(W(7, "answered") - 0.2 + rnd.random() * 2.4, scratch(0.05), 0.035, rnd.uniform(-0.6, 0.6))
    # sleigh-bell sparkle and a last chime
    t = L(8)[0]
    while t < dur - 0.3:
        for k in range(3):
            put(t + k * 0.05, click(5200 + rnd.random() * 2400, dur=0.03), 0.025, rnd.uniform(-0.7, 0.7))
        t += 0.45
    put(W(8, "ever"), chime([392.0, 493.88, 587.33, 783.99], dur=1.8, tau=0.7), 0.12)
