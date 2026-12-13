"""Sound for sims/train ("A freight train at 55 mph needs a mile or more to stop.").

    python3 -m sfx sfx/cues/train.py

Wheel clacks and a horn from frame 0, a tick per football field, a long brake screech from "Even with
the emergency brakes", the crossing bell and the train roaring through at the end.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, whoosh

TIMELINE = "sims/train/timeline.json"
OUT = "out/train/sfx.wav"
TARGET_LUFS = -14.0

D = [73.42, 146.83, 220.0, 293.66]
G = [98.0, 146.83, 196.0, 233.08]


def horn(mix, t, dur, gain):
    for f in (311.13, 369.99, 466.16):
        mix.put(t, blip(f, dur=dur), gain)


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(5)
    vol = envelope([(0, 0.7), (b["brakes"], 1.0), (dur - 0.3, 1.0), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(0, D), (b["tracks"], G)], volume=vol, detune=0.5, tremolo=0.3), gain=0.035)
    horn(mix, 0.0, 0.9, 0.03)
    t = 0.0
    while t < dur - 0.2:
        put(t, click(220, dur=0.04), 0.06, rnd.uniform(-0.2, 0.2))
        put(t + 0.11, click(200, dur=0.04), 0.05, rnd.uniform(-0.2, 0.2))
        t += 0.42
    n = 0
    while n < 18:
        put(b["eighteen"] + n * 0.065, blip(880 + n * 30, dur=0.05), 0.03)
        n += 1
    put(b["eighteen"] + 1.0, pop(500, 800), 0.08)
    t = b["brakes"]
    while t < dur - 0.3:
        put(t, whoosh(0.6, 3500, 5200, peak=0.5, q=2.0), 0.05, rnd.uniform(-0.4, 0.4))
        t += 0.3
    put(b["brakes"], impact(0.6), 0.1)
    t = b["tracks"]
    while t < dur - 0.2:
        put(t, chime([1318.5], dur=0.4, tau=0.2), 0.035)
        t += 0.45
    horn(mix, b["tracks"] + 0.3, 1.3, 0.035)
    put(b["you"] + 0.1, whoosh(1.6, 150, 900, peak=0.3), 0.12)
    put(b["you"] + 0.1, impact(1.0), 0.1)
