"""Sound for sims/housefire ("Hollywood lied to you about house fires.").

    python3 -m sfx sfx/cues/housefire.py

Movie version: a big whoosh of flames and a heroic pad. Real version: fire crackle under everything, the smoke
alarm's three-beep pattern, a muffled heartbeat while the smoke comes down, scuffs as he crawls, the door slam,
crickets outside and a soft chime on "stay out".
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "sims/housefire/timeline.json"
OUT = "out/housefire/sfx.wav"
TARGET_LUFS = -14.0

DM = [73.42, 146.83, 174.61, 220.0, 293.66]
AM = [55.0, 110.0, 164.81, 220.0, 261.63]
FM = [87.31, 130.81, 174.61, 220.0, 261.63]


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(17)
    vol = envelope([(0, 0.7), (b["real"], 0.9), (b["close"], 0.6), (dur - 0.3, 0.8), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(0, DM), (b["real"], AM), (b["stay"], FM)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)
    put(0.0, whoosh(1.2, 200, 1800, peak=0.3), 0.12)
    put(0.0, impact(0.7), 0.1)
    # crackle: loud in the movie, constant in the house, muffled once the door shuts
    t = 0.0
    while t < dur - 0.2:
        g = 0.05 if t < b["close"] else 0.015
        put(t, click(1200 + rnd.random() * 3000, dur=0.02), g, rnd.uniform(-0.6, 0.6))
        t += rnd.uniform(0.04, 0.13)
    t = 0.3
    while t < b["real"]:
        put(t, whoosh(0.8, 150, 700, peak=0.5, q=0.6), 0.05, rnd.uniform(-0.5, 0.5))
        t += 0.7
    for k in ("movies", "real", "kills", "eye", "two", "steps"):
        put(b[k] - 0.02, pop(500, 800), 0.07)
    # smoke alarm: three beeps, pause (temporal-3 pattern)
    t = b["real"] + 0.2
    while t < b["close"]:
        for i in range(3):
            put(t + i * 0.5, blip(3100, dur=0.4), 0.025)
        t += 2.5
    # heartbeat while the smoke comes down
    t = b["smoke"]
    while t < b["low"]:
        put(t, impact(0.25), 0.07)
        put(t + 0.22, impact(0.2), 0.05)
        t += 0.85
    # crawl scuffs, door slam, crickets
    t = b["low"] + 0.1
    while t < b["close"] - 0.1:
        put(t, whoosh(0.18, 600, 1400, peak=0.5, q=0.6), 0.05)
        t += 0.22
    put(b["out"] + 0.1, click(500, dur=0.05), 0.08)
    put(b["close"] + 0.25, impact(0.6), 0.18)
    t = b["close"] + 0.5
    while t < dur - 0.3:
        put(t, blip(4200, dur=0.05), 0.02, rnd.uniform(-0.5, 0.5))
        put(t + 0.08, blip(4200, dur=0.05), 0.02, rnd.uniform(-0.5, 0.5))
        t += 0.45
    put(b["stay"], chime([523.25, 659.25, 783.99, 1046.5], dur=2.0, tau=0.8), 0.06)
