"""Sound for sims/polecan ("That gray can on the utility pole is a transformer.").

    python3 -m sfx sfx/cues/polecan.py

Outdoor wind and a 60 Hz hum, a pop per label, a crackle on the high-voltage lines, a low transformer buzz
inside the can that drops in pitch as the voltage steps down, soft clicks for the three wires and a
chime for the last stop.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "sims/polecan/timeline.json"
OUT = "out/polecan/sfx.wav"
TARGET_LUFS = -14.0

AM = [55.0, 110.0, 164.81, 220.0, 261.63]
DM = [73.42, 146.83, 220.0, 293.66]
C = [65.41, 130.81, 164.81, 196.0, 261.63]


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(19)
    vol = envelope([(0, 0.8), (dur - 0.3, 0.9), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(0, AM), (b["inside"], DM), (b["hotn"], C)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)
    t = 0.0
    while t < dur - 0.3:
        put(t, whoosh(1.2, 300, 900, peak=0.5, q=0.6), 0.02, rnd.uniform(-0.5, 0.5))
        t += 1.0
    put(0.0, impact(0.6), 0.1)
    for k in ("lines", "inside", "many", "few", "steps", "wires", "hot", "hotn", "hoth", "last"):
        put(b[k] - 0.02, pop(500, 800), 0.07)
    # high voltage crackle on the lines
    t = b["lines"] + 0.3
    while t < b["inside"] - 0.3:
        put(t, click(1500 + rnd.random() * 2500, dur=0.02), 0.05, rnd.uniform(-0.6, 0.6))
        t += rnd.uniform(0.06, 0.2)
    # transformer buzz: 120 Hz hum, then lower as it steps down
    t = b["inside"]
    while t < b["steps"]:
        put(t, blip(120, dur=0.2), 0.04)
        t += 0.17
    put(b["steps"], riser(b["to240"] - b["steps"], 600, 140), 0.04)
    t = b["to240"]
    while t < b["wires"] - 0.1:
        put(t, blip(60, dur=0.26), 0.04)
        t += 0.25
    for k, f in (("hot", 880.0), ("neutral", 1046.5)):
        put(b[k], click(f, dur=0.05), 0.1)
    put(b["hotn"] + 0.1, blip(660, dur=0.15), 0.06)
    put(b["hoth"] + 0.1, blip(440, dur=0.2), 0.07)
    put(b["last"], chime([523.25, 659.25, 783.99, 1046.5], dur=2.0, tau=0.8), 0.07)
