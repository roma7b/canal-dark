"""Sound for the stickman-kit test video (the Secret Santa of Canton, B. Virdot), keyed to the narration.

    python3 -m sfx sfx/cues/canton.py

Snowy Christmas street: sleigh-bell sparkle and a soft bed (minor for the Depression, major once the
checks go out), an envelope dropping into the mailbox, newspaper rustle, letters pouring onto the bench,
a snip on "cut", cheers at the doorsteps, a heartbeat before "who was B. Virdot?", the suitcase lid and
letters flying, one soft impact on "Sam Stone", and three chimes for the daughters' names.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, scratch, whoosh

TIMELINE = "stickman/code/src/videos/02_canton/voice/timeline.json"
OUT = "out/canton/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("stickman/code/src/videos/02_canton/voice/narracao-fit-words.json", encoding="utf-8"))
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
    rnd = random.Random(61)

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

    sections = [(0, AM, "AM"), (L(1)[0], AM, None), (L(2)[0], F, "F"), (L(3)[0], C, "C"), (L(4)[0], F, "F"), (L(5)[0], C, "C"), (L(6)[0], E, None), (L(7)[0], AM, "AM"), (L(8)[0], C, "C"), (L(9)[0], G, "G")]
    bed(sections, L(6)[0], L(7)[0])
    for t0 in (L(1)[0], L(2)[0], W(2, "newspaper") - 0.3, L(3)[0], L(4)[0], L(5)[0], L(6)[0], L(7)[0], L(8)[0], L(9)[0]):
        put(t0 - 0.15, whoosh(0.3, 2200, 500, peak=0.45), 0.07, rnd.uniform(-0.3, 0.3))
    # sleigh-bell sparkle on the snowy street (not in the back room)
    def bells(a, b, g):
        t = a
        while t < b:
            for k in range(3):
                put(t + k * 0.05, click(5200 + rnd.random() * 2400, dur=0.03), g, rnd.uniform(-0.7, 0.7))
            t += 0.55 + rnd.random() * 0.3
    bells(0, L(3)[0], 0.02)
    bells(L(5)[0], L(7)[0], 0.025)
    bells(L(8)[0], dur - 0.3, 0.025)
    # the envelope into the mailbox
    put(1.6, scratch(0.12), 0.07)
    put(1.75, click(420, dur=0.08), 0.12)
    # the newspaper, the ad, the signature
    put(W(2, "newspaper") - 0.25, scratch(0.35), 0.09)
    put(W(2, "signed") + 0.1, blip(392.0, dur=0.4, tau=0.15), 0.07)
    # letters pouring in
    for i in range(45):
        put(L(3)[0] + rnd.random() * 2.6, scratch(0.05), 0.04, rnd.uniform(-0.6, 0.6))
    # the count card, the snip, the doubled count
    put(W(4, "seventy-five"), pop(500, 800, dur=0.1), 0.08)
    tc = W(4, "cut")
    put(tc, click(2600, dur=0.03), 0.12)
    put(tc + 0.09, click(2400, dur=0.03), 0.12)
    put(W(4, "hundred"), pop(600, 1000, dur=0.1), 0.1)
    # doorsteps: two families cheer
    a = L(5)[0]
    for i in range(80):
        tt = a + rnd.random() * (L(6)[0] - a - 0.2)
        put(tt, click(1400 + rnd.random() * 2400, dur=0.025), 0.025, rnd.uniform(-0.8, 0.8))
    put(W(5, "five"), chime([523.25, 659.25, 783.99], dur=1.0, tau=0.4), 0.07)
    # 2008: the suitcase lid, letters flying
    to = W(7, "opened")
    put(to, scratch(0.4), 0.08)
    put(to + 0.2, whoosh(0.9, 400, 2000, peak=0.4, q=0.6), 0.08)
    for i in range(20):
        put(to + 0.3 + rnd.random() * 1.2, scratch(0.05), 0.035, rnd.uniform(-0.6, 0.6))
    # the reveal and the daughters
    put(W(8, "sam") - 0.05, impact(1.0), 0.22)
    put(W(8, "sam"), chime([392.0, 493.88, 587.33], dur=1.4, tau=0.5), 0.1)
    for w, f0 in (("barbara", 587.33), ("virginia", 659.25), ("dorothy", 783.99)):
        put(W(9, w), blip(f0, dur=0.5, tau=0.2), 0.08)
    put(W(9, "dorothy") + 0.4, chime([392.0, 493.88, 587.33, 783.99], dur=1.8, tau=0.7), 0.12)
