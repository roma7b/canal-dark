"""Sound for sims/quake ("Hollywood lied to you about earthquakes.").

    python3 -m sfx sfx/cues/quake.py

A deep rumble that swells with the shaking and dies when it stops, rattling clicks, thuds as books and the
frame fall, the door knocking in its frame, the lamp crashing onto the table, then quiet and a chime.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "sims/quake/timeline.json"
OUT = "out/quake/sfx.wav"
TARGET_LUFS = -14.0

DM = [73.42, 146.83, 174.61, 220.0, 293.66]
AM = [55.0, 110.0, 164.81, 220.0, 261.63]
C = [65.41, 130.81, 164.81, 196.0, 261.63]


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(31)
    vol = envelope([(0, 0.6), (b["real"], 0.9), (b["stops"] + 0.6, 0.5), (dur - 0.3, 0.8), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(0, DM), (b["real"], AM), (b["stops"], C)], volume=vol, detune=0.4, tremolo=0.25), gain=0.035)
    put(0.0, impact(0.7), 0.1)
    # rumble: low whooshes, louder in the real part
    t = 0.0
    while t < b["stops"] + 0.4:
        g = 0.1 if t < b["real"] else 0.12
        put(t, whoosh(0.9, 40, 160, peak=0.5, q=0.6), g, rnd.uniform(-0.3, 0.3))
        t += 0.45
    # rattle
    for i in range(9):  # the movie part opens with books already falling
        put(max(0.05, -0.25 + 0.09 * i + 0.5), impact(0.25), 0.06, rnd.uniform(-0.5, 0.2))
    t = 0.0
    while t < b["stops"]:
        put(t, click(900 + rnd.random() * 1800, dur=0.02), 0.04, rnd.uniform(-0.7, 0.7))
        t += rnd.uniform(0.05, 0.15)
    for i in range(9):
        put(b["falling"] + 0.12 * i + 0.32, impact(0.25), 0.07, rnd.uniform(-0.5, 0.2))
    put(b["falling"] + 0.9, impact(0.4), 0.1)
    put(b["falling"] + 0.95, click(2600, dur=0.05), 0.08)
    t = b["doorway"]
    while t < b["steps"]:
        put(t, impact(0.2), 0.07, 0.4)
        t += 0.73
    for k in ("movies", "real", "move", "doorway", "steps", "cover", "hold"):
        put(b[k] - 0.02, pop(500, 800), 0.07)
    put(b["hold"] + 0.75, impact(0.7), 0.18)
    put(b["hold"] + 0.78, click(2200, dur=0.05), 0.1)
    put(b["final"], chime([523.25, 659.25, 783.99, 1046.5], dur=2.0, tau=0.8), 0.06)
