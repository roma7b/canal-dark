"""Sound for sims/fourway ("Four cars reach an American four-way stop. Who goes first?").

    python3 -m sfx sfx/cues/fourway.py

A low engine hum, a soft brake chirp as each car stops, a blinker tick for the left turn, a whoosh each
time a car drives off, a rising ding for the order numbers 1-4 and a chime at the end.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "sims/fourway/timeline.json"
OUT = "out/fourway/sfx.wav"
TARGET_LUFS = -14.0

AM = [55.0, 110.0, 164.81, 220.0, 261.63]
DM = [73.42, 146.83, 220.0, 293.66]
C = [65.41, 130.81, 164.81, 196.0, 261.63]
STOPS = [1.0, 1.5, 2.2, 4.5, 5.2, 8.5, 13.1, 15.0, 15.9, 17.4]   # when cars stop
GOES = [5.5, 6.1, 9.5, 10.4, 12.75, 13.6, 20.8, 21.35, 21.9, 22.5]


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(2)
    vol = envelope([(0, 0.7), (dur - 0.3, 0.9), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(0, AM), (b["rule1"], DM), (b["final"], C)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)
    t = 0.0
    while t < dur - 0.3:
        put(t, whoosh(1.1, 90, 260, peak=0.5, q=0.6), 0.03, rnd.uniform(-0.3, 0.3))
        t += 0.9
    put(0.0, impact(0.6), 0.1)
    for k in ("rule1", "rule2", "rule3", "final", "order"):
        put(b[k] - 0.02, pop(500, 800), 0.07)
    for t0 in STOPS:
        put(t0 - 0.1, whoosh(0.3, 1800, 3200, peak=0.4, q=0.6), 0.05)
        put(t0, click(220, dur=0.06), 0.08)
    t = b["rule3"] + 1.2
    while t < 13.7:
        put(t, click(1300, dur=0.03), 0.07)
        t += 0.33
    for t0 in GOES:
        put(t0, whoosh(0.9, 200, 1400, peak=0.4), 0.06)
    for i, k in enumerate(("o_red", "o_blue", "o_yel", "o_green")):
        put(b[k], blip([523.25, 659.25, 783.99, 987.77][i], dur=0.3), 0.08)
    put(b["o_green"] + 0.5, chime([523.25, 659.25, 783.99, 1046.5], dur=2.0, tau=0.8), 0.06)
