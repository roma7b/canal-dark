"""Sound for sims/defib ("Hollywood lied to you about defibrillators.").

    python3 -m sfx sfx/cues/defib.py

A monitor beep under the movie scene (flat-line tone, then beeps after the fake shock), a charge whine
and a thump for each shock, a nervous crackle under fibrillation, steady beeps once the SA node takes
over, compression ticks for CPR, the AED's analyzing blips and a low "no shock" tone.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "sims/defib/timeline.json"
OUT = "out/defib/sfx.wav"
TARGET_LUFS = -14.0

A = [55.0, 110.0, 164.81, 220.0, 261.63]
E = [82.41, 123.47, 164.81, 207.65, 246.94]
C = [65.41, 130.81, 164.81, 196.0, 261.63]


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(11)
    vol = envelope([(0, 0.6), (b["fib"], 0.9), (dur - 0.3, 0.9), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(0, A), (b["fib"], E), (b["pacemaker"], C)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)
    # movie: the flat-line tone, the charge, the shock, the miracle beeps
    t = 0.0
    while t < b["clear"]:
        put(t, blip(988, dur=0.42), 0.035)
        t += 0.4
    put(b["clear"], riser(b["shock"] - b["clear"], 600, 2400), 0.05)
    put(b["shock"], impact(1.0), 0.2)
    put(b["shock"], whoosh(0.4, 200, 1200, peak=0.2), 0.08)
    t = b["shock"] + 0.6
    while t < b["cant"] - 0.1:
        put(t, blip(988, dur=0.1), 0.06)
        t += 0.75
    # real life: flat tone again
    t = b["cant"]
    while t < b["fib"] - 0.1:
        put(t, blip(988, dur=0.42), 0.03)
        t += 0.4
    # fibrillation crackle
    t = b["fib"]
    while t < b["reset"] - 0.1:
        put(t, click(800 + rnd.random() * 2400, dur=0.02), 0.035, rnd.uniform(-0.6, 0.6))
        t += rnd.uniform(0.04, 0.12)
    put(b["called"], pop(500, 800), 0.07)
    put(b["reset"] - 0.5, riser(0.5, 600, 2400), 0.04)
    put(b["reset"], impact(1.2), 0.2)
    t = b["pacemaker"]
    while t < b["cpr"] - 0.1:
        put(t, blip(988, dur=0.1), 0.06)
        put(t + 0.22, impact(0.3), 0.04)
        t += 0.8
    put(b["pacemaker"], pop(500, 800), 0.07)
    t = b["cpr"]
    while t < b["aed"] - 0.1:
        put(t, click(300, dur=0.05), 0.07)
        t += 1 / 1.8
    put(b["aed"], whoosh(0.5, 300, 1200, peak=0.5), 0.05)
    t = b["check"]
    while t < b["wont"] - 0.1:
        put(t, blip(1320, dur=0.08), 0.04)
        t += 0.33
    put(b["wont"], blip(392, dur=0.5), 0.07)
    put(b["wont"] + 0.3, chime([440.0, 554.37, 659.25, 880.0], dur=2.0, tau=0.8), 0.06)
