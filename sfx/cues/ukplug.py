"""Sound for sims/ukplug ("Every British plug has a fuse inside.").

    python3 -m sfx sfx/cues/ukplug.py

Mains hum under everything, a pop per label/shot, a soft tick as the current runs round the ring, a rising
buzz and crackle when the fault starts, a sharp snap when the fuse blows, silence after it, and a chime
on the closing line.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "sims/ukplug/timeline.json"
OUT = "out/ukplug/sfx.wav"
TARGET_LUFS = -14.0

AM = [55.0, 110.0, 164.81, 220.0, 261.63]
DM = [73.42, 146.83, 220.0, 293.66]
C = [65.41, 130.81, 164.81, 196.0, 261.63]


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(8)
    vol = envelope([(0, 0.8), (b["wrong"], 1.0), (b["blows"], 0.2), (b["back"], 0.8), (dur - 0.3, 0.9), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(0, AM), (b["ring"], DM), (b["back"], C)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)
    # mains hum (50 Hz)
    t = 0.0
    while t < b["blows"]:
        put(t, blip(50, dur=0.26), 0.03)
        t += 0.25
    put(0.0, impact(0.6), 0.1)
    for k in ("many", "ring", "amps", "fuse", "wrong", "back"):
        put(b[k] - 0.02, pop(500, 800), 0.07)
    put(b["why"], pop(300, 120, dur=0.25), 0.08)
    # current round the ring and down the flex
    t = b["loop"]
    while t < b["fuse"] - 0.2:
        put(t, click(1800, dur=0.03), 0.04)
        t += 0.35
    # fault: buzz and crackle, then the snap
    put(b["wrong"], riser(b["blows"] - b["wrong"], 300, 3200), 0.05)
    t = b["wrong"] + 0.2
    while t < b["blows"] - 0.05:
        put(t, click(1500 + rnd.random() * 2500, dur=0.02), 0.06, rnd.uniform(-0.6, 0.6))
        t += rnd.uniform(0.05, 0.14)
    put(b["blows"], click(3000, dur=0.03), 0.2)
    put(b["blows"] + 0.01, impact(0.6), 0.2)
    put(b["blows"] + 0.15, whoosh(0.6, 400, 2500, peak=0.3), 0.07)
    put(b["protects"] + 0.2, chime([392.0, 493.88, 587.33], dur=1.4, tau=0.5), 0.07)
    put(b["back"], chime([523.25, 659.25, 783.99, 1046.5], dur=2.0, tau=0.8), 0.06)
