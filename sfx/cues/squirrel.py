"""Sound for the AI reel "Day 47. He brought gear." No narration.

    python3 -m sfx sfx/cues/squirrel.py

A sneaky plucked bass line in E minor with a ticking hi-hat, a rope creak going down, a tick per
checklist item, crunchy seed-eating, a zip back up, and a cheeky chord on "See you tomorrow, Kevin."
"""
import random

from sfx.synth import blip, chime, click, envelope, pad, pop, whoosh

TIMELINE = "src/squirrel/timeline.json"
OUT = "out/squirrel/sfx.wav"
TARGET_LUFS = -14.0

EM = [82.41, 123.47, 164.81, 196.0, 246.94]
C = [65.41, 130.81, 164.81, 196.0, 261.63]
BEAT = 60 / 120


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(47)
    vol = envelope([(0, 0.8), (1.0, 1.0), (dur - 0.4, 1.0), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(0, EM), (tl["final"], C)], volume=vol, detune=0.5, tremolo=0.2), gain=0.03)
    bass = [82.41, 82.41, 98.0, 82.41, 110.0, 103.83, 98.0, 92.5]
    t, k = 0.0, 0
    while t < tl["final"] - 0.05:
        put(t, blip(bass[k % 8], dur=0.22, tau=0.07), 0.12)
        put(t + BEAT / 2, click(7000, dur=0.02), 0.02, 0.3)
        k += 1
        t += BEAT / 2
    put(0.0, whoosh(0.5, 600, 2400, peak=0.3), 0.06)
    put(tl["hookEnd"], whoosh(0.4, 2200, 600, peak=0.5), 0.05)
    # rope creaks on the way down
    for i in range(6):
        put(0.9 + i * 0.5, blip(180 + rnd.random() * 40, dur=0.12, tau=0.05), 0.04)
    for i, c in enumerate(tl["checks"]):
        put(c["t"], click(2600, dur=0.03), 0.08)
        put(c["t"] + 0.03, pop(700 + 120 * i, 1100 + 120 * i), 0.07)
    # crunching seeds
    t = 4.6
    while t < 7.0:
        put(t, click(1200 + rnd.random() * 1800, dur=0.025), 0.05, rnd.uniform(-0.2, 0.2))
        t += 0.06 + rnd.random() * 0.08
    put(7.2, whoosh(1.6, 400, 2600, peak=0.8), 0.08)
    put(tl["final"], chime([523.25, 659.25, 783.99, 1046.5], dur=1.6, tau=0.6), 0.1)
    put(tl["final"] + 0.25, blip(1318.5, dur=0.25, tau=0.08), 0.05)
