"""Sound for sims/sinkcar ("Hollywood lied to you about sinking cars.").

    python3 -m sfx sfx/cues/sinkcar.py

Lake ambience and gurgling water, a calm pluck under the movie version, a creak and a thud when the movie
door pops open, a ticking clock for the minute, thumps against the door under the pressure beat, the window
motor whine, a splash on "out", and a soft chime on "kids first".
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "sims/sinkcar/timeline.json"
OUT = "out/sinkcar/sfx.wav"
TARGET_LUFS = -14.0

DM = [73.42, 146.83, 174.61, 220.0, 293.66]
AM = [55.0, 110.0, 164.81, 220.0, 261.63]
FM = [87.31, 130.81, 174.61, 220.0, 261.63]


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(21)
    vol = envelope([(0, 0.6), (b["real"], 0.9), (dur - 0.3, 0.9), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(0, DM), (b["real"], AM), (b["kids"], FM)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)
    # lake: soft water, louder as the car goes under
    t = 0.0
    while t < dur - 0.3:
        put(t, whoosh(1.1, 300, 900, peak=0.5, q=0.6), 0.03, rnd.uniform(-0.4, 0.4))
        t += 0.9
    put(0.0, impact(0.7), 0.1)
    for k in ("movies", "real", "float", "pressure", "exit"):
        put(b[k] - 0.02, pop(500, 800), 0.07)
    # movie: the fill, then the door pops
    put(b["fill"], whoosh(1.4, 200, 1200, peak=0.5), 0.1)
    put(b["opens"], click(300, dur=0.06), 0.12)
    put(b["opens"] + 0.05, impact(0.6), 0.14)
    put(b["opens"] + 0.2, whoosh(0.8, 400, 2000, peak=0.4), 0.08)
    # real: clock ticking for the minute
    t = b["float"]
    while t < b["out"]:
        put(t, click(1800, dur=0.03), 0.05)
        t += 0.5
    # door thumps
    t = b["pressure"] + 0.3
    while t < b["exit"] - 0.1:
        put(t, impact(0.35), 0.1, rnd.uniform(-0.2, 0.2))
        t += 0.4
    # belt click, window motor, splash
    put(b["belt"] + 0.35, click(1200, dur=0.05), 0.12)
    for i in range(5):
        put(b["win"] + i * 0.09, blip(260 + i * 20, dur=0.09), 0.05)
    put(b["out"], whoosh(0.9, 200, 1800, peak=0.3), 0.14)
    put(b["out"] + 0.1, pop(400, 100, dur=0.2), 0.08)
    put(b["kids"], chime([523.25, 659.25, 783.99, 1046.5], dur=2.0, tau=0.8), 0.06)
    put(b["kidout"], whoosh(0.7, 200, 1500, peak=0.3), 0.1)
