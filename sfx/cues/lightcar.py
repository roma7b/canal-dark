"""Sound for sims/lightcar ("Rubber tires don't save you from lightning.").

    python3 -m sfx sfx/cues/lightcar.py

Steady rain, a crack and rolling thunder with every strike, an electric crackle while the current runs over the
car's shell, a distant strike for "miles from the storm", a door click for "go indoors", slow clock ticks under
the 30-minute bar and a chime at the end.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "sims/lightcar/timeline.json"
OUT = "out/lightcar/sfx.wav"
TARGET_LUFS = -14.0

DM = [73.42, 146.83, 174.61, 220.0, 293.66]
AM = [55.0, 110.0, 164.81, 220.0, 261.63]
C = [65.41, 130.81, 164.81, 196.0, 261.63]


def thunder(put, t0, gain, rnd):
    put(t0, click(3000, dur=0.03), gain * 1.2)
    put(t0, impact(1.2), gain)
    put(t0 + 0.08, whoosh(2.2, 40, 220, peak=0.15, q=0.5), gain * 0.9, rnd.uniform(-0.3, 0.3))


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(37)
    vol = envelope([(0, 0.7), (b["real"], 0.85), (dur - 0.3, 0.85), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(0, DM), (b["real"], AM), (b["steps"], C)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)
    t = 0.0
    while t < dur - 0.3:
        put(t, whoosh(0.9, 2500, 6000, peak=0.5, q=0.4), 0.03, rnd.uniform(-0.6, 0.6))
        t += 0.45
    for t0, g in ((0.55, 0.16), (2.5, 0.14), (b["runs"], 0.2), (b["miles"] + 0.5, 0.08)):
        thunder(put, t0, g, rnd)
    t = b["runs"] + 0.1
    while t < b["only"] - 0.2:
        put(t, click(1500 + rnd.random() * 3000, dur=0.02), 0.05, rnd.uniform(-0.5, 0.5))
        t += rnd.uniform(0.03, 0.09)
    for k in ("most", "real", "only", "convertible", "miles", "steps", "hardtop", "touch"):
        put(b[k] - 0.02, pop(500, 800), 0.07)
    put(b["indoors"] + 0.2, click(500, dur=0.05), 0.08)
    t = b["wait"]
    while t < dur - 0.3:
        put(t, click(1800, dur=0.03), 0.04)
        t += 0.6
    put(b["wait"] + 1.4, chime([523.25, 659.25, 783.99, 1046.5], dur=2.0, tau=0.8), 0.06)
