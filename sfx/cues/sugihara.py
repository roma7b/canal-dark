"""Sound for sims/sugihara (the visas written by hand), keyed to the narration.

    python3 -m sfx sfx/cues/sugihara.py

Short format: a steam train and a crowd from the first frame, pen scratches and stamps while he
writes, a telegram tap on each "no", a heartbeat before "how many could one man save?", a train
whistle on the platform, and warm chimes for the families at the end. No impact: a soft story.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, scratch, whoosh

TIMELINE = "sims/sugihara/timeline.json"
OUT = "out/sugihara/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/sugihara/narracao-fit-words.json", encoding="utf-8"))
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
    rnd = random.Random(43)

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

    sections = [(0, AM, "AM"), (L(1)[0], F, "F"), (L(2)[0], AM, "AM"), (L(3)[0], C, "C"), (L(4)[0], E, "E"), (L(5)[0], E, None), (L(6)[0], F, "F"), (L(7)[0], C, "C"), (L(8)[0], G, "G")]
    bed(sections, L(5)[0], L(6)[0])
    for t0 in (L(1)[0], L(2)[0], L(3)[0], L(4)[0], L(5)[0], L(6)[0], L(7)[0], L(8)[0]):
        put(t0 - 0.15, whoosh(0.3, 2200, 500, peak=0.45), 0.08, rnd.uniform(-0.3, 0.3))

    def train(a, b, g):
        t = a
        while t < b:
            put(t, whoosh(0.35, 300, 500, peak=0.3, q=0.6), g)
            put(t + 0.22, scratch(0.08), g * 0.6, -0.2)
            t += 0.55
    train(0, L(1)[0], 0.06)
    put(0.15, blip(587.33, dur=0.9, tau=0.5), 0.04)
    put(0.15, blip(739.99, dur=0.9, tau=0.5), 0.035)
    put(W(0, "no"), click(700, dur=0.06), 0.1)
    # murmur of the queue
    for i in range(60):
        put(L(1)[0] + rnd.random() * (L(2)[0] - L(1)[0]), click(500 + rnd.random() * 800, dur=0.03), 0.02, rnd.uniform(-0.7, 0.7))
    # telegram taps, and the "no"
    t = W(2, "tokyo", 1) - 0.4
    for i in range(6):
        put(t + i * 0.07, click(1800, dur=0.02), 0.06)
    put(W(2, "no"), blip(98.0, dur=0.5, tau=0.2), 0.16)
    # writing: pen scratches, a stamp now and then
    t = W(3, "wrote")
    while t < L(5)[0] - 0.2:
        put(t, scratch(0.12), 0.05, rnd.uniform(-0.2, 0.2))
        t += 0.21 + rnd.random() * 0.1
    for w, n in (("hand", 3), ("night", 3), ("kept", 4)):
        put(W(n, w), pop(180, 320, dur=0.12), 0.1)
    put(W(4, "ordered"), blip(98.0, dur=0.4, tau=0.2), 0.12)
    # the platform: train starting, whistle, papers
    train(L(6)[0], L(7)[0], 0.07)
    put(W(6, "train"), blip(587.33, dur=1.0, tau=0.6), 0.05)
    put(W(6, "train"), blip(739.99, dur=1.0, tau=0.6), 0.04)
    for i in range(10):
        put(L(6)[0] + rnd.random() * (L(7)[0] - L(6)[0]), scratch(0.06), 0.04, rnd.uniform(-0.6, 0.6))
    # visas popping, then the families
    for i in range(12):
        put(W(7, "two") + i * 0.08, pop(500 + i * 40, 900 + i * 40, dur=0.08), 0.04, rnd.uniform(-0.5, 0.5))
    a = W(8, "today") - 0.1
    for i in range(120):
        tt = a + rnd.random() * (dur - a - 0.3)
        put(tt, click(1400 + rnd.random() * 2400, dur=0.025), 0.025 * min(1.0, (tt - a) / 0.6), rnd.uniform(-0.8, 0.8))
    put(W(8, "alive"), chime([392.0, 493.88, 587.33], dur=1.4, tau=0.5), 0.1)
    put(W(8, "saved"), chime([392.0, 493.88, 587.33, 783.99], dur=1.6, tau=0.6), 0.12)
