"""Sound for sims/coldwater ("Hollywood lied to you about cold water.").

    python3 -m sfx sfx/cues/coldwater.py

Movie: footsteps on ice, a crack, a splash and a glassy "freeze" chime. Real: icy wind, sharp rapid gasps
during the cold shock, a gulp when water reaches the mouth, then slow calm breaths while floating, scrapes as
he pulls himself onto the ice, and a warm chime when he stands up.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "sims/coldwater/timeline.json"
OUT = "out/coldwater/sfx.wav"
TARGET_LUFS = -14.0

DM = [73.42, 146.83, 174.61, 220.0, 293.66]
AM = [55.0, 110.0, 164.81, 220.0, 261.63]
C = [65.41, 130.81, 164.81, 196.0, 261.63]


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(29)
    vol = envelope([(0, 0.7), (b["real"], 0.8), (b["one"], 0.6), (b["ten"], 0.9), (dur - 0.3, 0.9), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(0, DM), (b["real"], AM), (b["ten"], C)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)
    t = 0.0
    while t < dur - 0.3:
        put(t, whoosh(1.4, 400, 1400, peak=0.5, q=0.5), 0.025, rnd.uniform(-0.6, 0.6))
        t += 1.1
    # opens already in the water: splash, then fast gasps until he freezes
    put(0.0, impact(0.6), 0.12)
    put(0.0, whoosh(0.7, 300, 2400, peak=0.1), 0.1)
    t = 0.35
    while t < b["movies"] + 1.1:
        put(t, whoosh(0.22, 900, 2600, peak=0.2, q=0.6), 0.06)
        t += 0.31
    put(b["movies"] + 1.2, chime([1318.5, 1760.0, 2093.0], dur=1.2, tau=0.4), 0.06)
    for k in ("real", "first", "rule", "one", "ten", "hour"):
        put(b[k] - 0.02, pop(500, 800), 0.07)
    # cold shock: fast gasps
    t = b["gasp"]
    while t < b["rule"] - 0.2:
        put(t, whoosh(0.22, 900, 2600, peak=0.2, q=0.6), 0.07)
        t += 0.33
    put(b["drown"] + 0.2, pop(300, 120, dur=0.3), 0.1)
    # calm breathing while floating
    t = b["one"] + 0.8
    while t < b["ten"]:
        put(t, whoosh(1.0, 500, 1400, peak=0.5, q=0.6), 0.05)
        t += 1.4
    # pulling onto the ice
    t = b["ten"] + 0.2
    while t < b["ten"] + 1.6:
        put(t, whoosh(0.25, 1500, 4000, peak=0.4, q=0.6), 0.06)
        t += 0.3
    put(b["hour"] + 0.6, chime([523.25, 659.25, 783.99, 1046.5], dur=2.0, tau=0.8), 0.06)
