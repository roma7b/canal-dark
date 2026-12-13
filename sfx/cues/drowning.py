"""Sound for sims/drowning ("In movies, drowning is loud. In real life, it's almost silent.").

    python3 -m sfx sfx/cues/drowning.py

Loud movie splashing, then near silence: a soft pool ambience and a low pad, a pop per label,
a ticking clock under "20 to 60 seconds", a light chord when the friend reaches in.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, whoosh

TIMELINE = "sims/drowning/timeline.json"
OUT = "out/drowning/sfx.wav"
TARGET_LUFS = -14.0

AM = [55.0, 110.0, 164.81, 220.0, 261.63]
F = [87.31, 130.81, 174.61, 220.0, 261.63]
C = [65.41, 130.81, 164.81, 196.0, 261.63]


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(31)
    vol = envelope([(0, 0.3), (b["real"], 0.8), (dur - 0.3, 0.9), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(0, AM), (b["body"], F), (b["ask"], C)], volume=vol, detune=0.4, tremolo=0.15), gain=0.035)
    put(0.0, impact(0.8), 0.1)
    t = 0.0
    while t < b["real"] - 0.15:
        put(t, whoosh(0.25, 800, 2600, peak=0.3, q=0.5), 0.09, rnd.uniform(-0.5, 0.5))
        put(t + 0.08, pop(400 + rnd.random() * 400, 200, dur=0.1), 0.05)
        t += 0.14
    # the quiet: faint lapping water
    t = b["real"]
    while t < dur - 0.3:
        put(t, whoosh(1.2, 300, 500, peak=0.5, q=0.6), 0.015, rnd.uniform(-0.3, 0.3))
        t += 1.3
    for key in ("head", "mouth", "arms"):
        put(b[key], pop(500, 800), 0.08)
    t = b["timer"]
    while t < b["nearby"]:
        put(t, click(1600, dur=0.03), 0.05)
        t += 0.5
    put(b["ask"] + 0.4, whoosh(0.5, 400, 1400, peak=0.6), 0.05)
    put(b["ask"], chime([523.25, 659.25, 783.99, 1046.5], dur=2.0, tau=0.8), 0.07)
