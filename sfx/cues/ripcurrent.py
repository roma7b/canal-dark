"""Sound for sims/ripcurrent ("Hollywood lied to you about the ocean.").

    python3 -m sfx sfx/cues/ripcurrent.py

Movie: a rising roar as the giant wave builds. Real: surf washing in on a loop, gulls, a hiss in the rip channel,
splashing and heavy breathing while he fights it, a calmer pad when he swims parallel, a whistle when he waves,
and a chime when he gets back to the beach.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "sims/ripcurrent/timeline.json"
OUT = "out/ripcurrent/sfx.wav"
TARGET_LUFS = -14.0

DM = [73.42, 146.83, 174.61, 220.0, 293.66]
AM = [55.0, 110.0, 164.81, 220.0, 261.63]
C = [65.41, 130.81, 164.81, 196.0, 261.63]


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(23)
    vol = envelope([(0, 0.7), (b["real"], 0.8), (b["parallel"], 0.9), (dur - 0.3, 0.9), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(0, DM), (b["real"], AM), (b["parallel"], C)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)
    put(0.0, riser(b["real"] - 0.3, 120, 1600), 0.06)
    put(0.0, impact(0.7), 0.1)
    put(b["real"] - 0.3, whoosh(1.2, 100, 900, peak=0.3), 0.14)
    # surf
    t = b["real"]
    while t < dur - 0.3:
        put(t, whoosh(1.6, 300, 1600, peak=0.4, q=0.5), 0.05, rnd.uniform(-0.5, 0.5))
        t += 1.2
    # gulls
    for t0 in (b["real"] + 0.6, b["gap"] + 0.8, b["angle"] + 0.5):
        put(t0, blip(1900, dur=0.12), 0.025, 0.4)
        put(t0 + 0.15, blip(1700, dur=0.14), 0.025, 0.4)
    for k in ("movies", "real", "rip", "under", "out", "fight", "steps"):
        put(b[k] - 0.02, pop(500, 800), 0.07)
    put(b["rip"], whoosh(2.5, 900, 3000, peak=0.5, q=0.5), 0.05)
    # fighting: splashes and breath
    t = b["fight"]
    while t < b["parallel"]:
        put(t, whoosh(0.2, 1200, 3500, peak=0.4, q=0.6), 0.07, rnd.uniform(-0.3, 0.3))
        t += 0.25
    t = b["fight"] + 0.1
    while t < b["parallel"]:
        put(t, whoosh(0.35, 300, 900, peak=0.5, q=0.6), 0.04)
        t += 0.6
    put(b["against"], blip(220, dur=0.25), 0.07)
    put(b["parallel"], blip(660, dur=0.15), 0.06)
    put(b["wave"], blip(2400, dur=0.6), 0.04)
    put(b["angle"] + 1.3, chime([523.25, 659.25, 783.99, 1046.5], dur=2.0, tau=0.8), 0.06)
