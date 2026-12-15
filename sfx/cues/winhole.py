"""Sound for sims/winhole ("There's a tiny hole in almost every airplane window.").

    python3 -m sfx sfx/cues/winhole.py

Cabin hum (engine drone) the whole way, a pop per label and per layer, an air hiss through the hole,
thumps as cabin air loads the outer pane, a crack and a metallic "backup holds" when the outer pane
fails, soft drips for the moisture, and a chime on "big job".
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "sims/winhole/timeline.json"
OUT = "out/winhole/sfx.wav"
TARGET_LUFS = -14.0

AM = [55.0, 110.0, 164.81, 220.0, 261.63]
DM = [73.42, 146.83, 220.0, 293.66]
C = [65.41, 130.81, 164.81, 196.0, 261.63]


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(14)
    vol = envelope([(0, 0.8), (dur - 0.3, 0.9), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(0, AM), (b["layers"], DM), (b["job"], C)], volume=vol, detune=0.4, tremolo=0.25), gain=0.035)
    # cabin engine drone
    t = 0.0
    while t < dur - 0.3:
        put(t, whoosh(1.2, 120, 350, peak=0.5, q=0.6), 0.03, rnd.uniform(-0.3, 0.3))
        t += 1.0
    put(0.0, impact(0.6), 0.1)
    for k in ("name", "layers", "outer", "hole", "backup", "moisture"):
        put(b[k] - 0.02, pop(500, 800), 0.07)
    # air hiss through the hole
    put(b["air"], whoosh(1.4, 1500, 5000, peak=0.5, q=0.5), 0.07)
    # load thumps while the outer pane carries the load
    t = b["load"]
    while t < b["fails"] - 0.1:
        put(t, impact(0.3), 0.09)
        t += 0.55
    # fail and hold
    put(b["fails"], click(2200, dur=0.04), 0.14)
    put(b["fails"] + 0.02, impact(0.5), 0.16)
    put(b["fails"] + 0.3, chime([293.66, 440.0], dur=0.8, tau=0.4), 0.08)
    # moisture drips
    t = b["moisture"] + 0.2
    while t < b["job"] - 0.3:
        put(t, pop(900 + rnd.random() * 300, 500, dur=0.08), 0.07, rnd.uniform(-0.4, 0.4))
        t += 0.28
    put(b["job"], chime([523.25, 659.25, 783.99, 1046.5], dur=2.0, tau=0.8), 0.07)
