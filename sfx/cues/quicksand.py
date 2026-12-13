"""Sound for sims/quicksand ("In movies, quicksand swallows you whole."). Narrated.

    python3 -m sfx sfx/cues/quicksand.py

Series sound: a movie gulp and bubbles on the myth, a thick squelch as it stops at the waist,
a pop per label, a strained creak and a car-horn blip on "lift a car", wet wiggles and a pop
out, gulls and slow waves on the tidal flat, and a soft chord under the closing question.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, scratch, whoosh

TIMELINE = "sims/quicksand/timeline.json"
OUT = "out/quicksand/sfx.wav"
TARGET_LUFS = -14.0

AM = [55.0, 110.0, 164.81, 220.0, 261.63]
C = [65.41, 130.81, 164.81, 196.0, 261.63]
F = [87.31, 130.81, 174.61, 220.0, 261.63]
G = [98.0, 146.83, 196.0, 246.94, 293.66]
ARP = {"C": [523.25, 659.25, 783.99, 659.25], "F": [523.25, 698.46, 880.0, 698.46], "G": [493.88, 587.33, 783.99, 587.33]}
BEAT = 60 / 108


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(23)
    sections = [(0, AM, None), (b["real"], C, "C"), (b["feet"], F, "F"), (b["escape"], G, "G"), (b["tide"], AM, None), (b["ask"], C, "C")]
    vol = envelope([(0, 0.6), (b["real"], 1.0), (dur - 0.3, 1.0), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(t, ch) for t, ch, _ in sections], volume=vol, detune=0.5, tremolo=0.2), gain=0.032)
    for si, (t0, ch, kk) in enumerate(sections):
        t1 = sections[si + 1][0] if si + 1 < len(sections) else dur
        if kk is None:
            continue
        k, t = 0, t0
        while t < t1 - 0.05:
            put(t, blip(ARP[kk][k % 4], dur=0.2, tau=0.05), 0.03 if k % 2 else 0.04, -0.25 if k % 2 else 0.25)
            if k % 4 == 0:
                put(t, blip(ch[0] * 2, dur=0.3, tau=0.1), 0.06)
            k += 1
            t += BEAT / 2
    # movie: a dramatic hit, bubbles, a gulp
    put(0.0, impact(1.0), 0.13)
    for i in range(14):
        put(0.2 + rnd.random() * 1.7, pop(300 + rnd.random() * 300, 600 + rnd.random() * 300, dur=0.08), 0.05, rnd.uniform(-0.4, 0.4))
    put(b["real"] - 0.35, pop(500, 150, dur=0.3), 0.1)
    # real: a squelch that stops
    put(b["real"] + 0.2, scratch(0.5), 0.06)
    put(b["real"] + 1.0, click(180, dur=0.12), 0.1)
    for key in ("dense", "float", "pull"):
        put(b[key] + (0.6 if key == "dense" else 0), pop(500, 820), 0.09)
    t = b["pull"] + 0.2
    while t < b["car"]:
        put(t, blip(130 + rnd.random() * 30, dur=0.25, tau=0.1), 0.04)
        t += 0.3
    put(b["car"], whoosh(0.4, 2200, 400, peak=0.8), 0.07)
    put(b["car"] + 0.35, click(200, dur=0.1), 0.12)
    put(b["car"] + 0.5, blip(392.0, dur=0.18, tau=0.06), 0.06)
    # wiggle, lean, out
    t = b["escape"] + 0.3
    while t < b["lean"]:
        put(t, scratch(0.12), 0.05, rnd.uniform(-0.3, 0.3))
        t += 0.18
    put(b["out"] + 0.6, pop(300, 900, dur=0.2), 0.1)
    # the tidal flat: gulls and slow waves
    t = b["tide"]
    while t < b["ask"]:
        put(t, whoosh(1.6, 300, 600, peak=0.6, q=0.4), 0.05)
        t += 1.2
    for i in range(4):
        t0 = b["tide"] + 0.3 + rnd.random() * 3
        put(t0, blip(1800 + rnd.random() * 400, dur=0.15, tau=0.05), 0.025)
        put(t0 + 0.12, blip(1500 + rnd.random() * 300, dur=0.2, tau=0.06), 0.02)
    put(b["ask"], chime([523.25, 659.25, 783.99, 1046.5], dur=2.0, tau=0.8), 0.08)
