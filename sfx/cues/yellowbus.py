"""Sound for sims/yellowbus ("There's a reason every American school bus is yellow.").

    python3 -m sfx sfx/cues/yellowbus.py

A bus engine idle and morning birds at the start and end, a soft room tone in the 1939 hall, paper-strip
ticks as the fifty shades appear, a stamp when one is picked, dim-light ambience for the lettering test and
the bus air brakes at the end.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "sims/yellowbus/timeline.json"
OUT = "out/yellowbus/sfx.wav"
TARGET_LUFS = -14.0

AM = [55.0, 110.0, 164.81, 220.0, 261.63]
DM = [73.42, 146.83, 220.0, 293.66]
C = [65.41, 130.81, 164.81, 196.0, 261.63]


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(39)
    vol = envelope([(0, 0.8), (dur - 0.3, 0.9), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(0, AM), (b["y1939"], DM), (b["why"], C), (b["still"], AM)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)
    put(0.0, impact(0.6), 0.1)
    # engine idle and birds under the bus scenes
    for a, z in ((0.0, b["y1939"]), (b["still"], dur - 0.3)):
        t = a
        while t < z:
            put(t, whoosh(0.7, 80, 240, peak=0.5, q=0.6), 0.04, rnd.uniform(-0.2, 0.2))
            if rnd.random() < 0.5:
                put(t + 0.2, blip(2600 + rnd.random() * 900, dur=0.06), 0.025, rnd.uniform(-0.7, 0.7))
            t += 0.6
    for k in ("y1939", "prof", "narrow", "called", "why", "dim", "still"):
        put(b[k] - 0.02, pop(500, 800), 0.07)
    # 48 squares popping, 50 strips
    t = b["states"] - 0.4
    for i in range(48):
        put(t + i * 0.03, click(1500 + (i % 6) * 120, dur=0.02), 0.03)
    for i in range(50):
        put(b["fifty"] + (i / 50) * 2.3, click(900 + (i % 7) * 90, dur=0.025), 0.035)
    put(b["narrow"], whoosh(0.6, 300, 1500, peak=0.4), 0.07)
    put(b["picked"], impact(0.7), 0.15)
    put(b["picked"] + 0.05, chime([392.0, 493.88, 587.33], dur=1.4, tau=0.5), 0.08)
    put(b["black"], pop(700, 300, dur=0.15), 0.08)
    put(b["still"] + 2.6, whoosh(0.7, 2500, 5000, peak=0.5, q=0.6), 0.08)
    put(b["still"] + 3.2, impact(0.4), 0.09)
    put(b["still"] + 3.3, chime([523.25, 659.25, 783.99, 1046.5], dur=2.0, tau=0.8), 0.06)
