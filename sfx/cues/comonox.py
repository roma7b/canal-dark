"""Sound for sims/comonox ("Hollywood lied to you about poison gas.").

    python3 -m sfx sfx/cues/comonox.py

Movie: a loud hiss and a menacing riser as the green cloud spreads. Real: a quiet house at night (clock, furnace
hum, a car idling in the garage), a low rising drone under the CO level, a heartbeat while asleep, then the CO
alarm's four-beep pattern, the door, night crickets and a phone dial tone outside.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "sims/comonox/timeline.json"
OUT = "out/comonox/sfx.wav"
TARGET_LUFS = -14.0

DM = [73.42, 146.83, 174.61, 220.0, 293.66]
AM = [55.0, 110.0, 164.81, 220.0, 261.63]
C = [65.41, 130.81, 164.81, 196.0, 261.63]


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(41)
    vol = envelope([(0, 0.7), (b["real"], 0.5), (b["flu"], 0.8), (b["goes"], 0.9), (dur - 0.3, 0.8), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(0, DM), (b["real"], AM), (b["out"], C)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)
    put(0.0, impact(0.6), 0.1)
    t = 0.3
    while t < b["real"] - 0.2:
        put(t, whoosh(0.8, 3000, 7000, peak=0.5, q=0.5), 0.06, rnd.uniform(-0.4, 0.4))
        t += 0.4
    put(0.3, riser(b["real"] - 0.6, 200, 1200), 0.05)
    # quiet house: clock, furnace hum, idling car
    t = b["real"]
    while t < b["out"]:
        put(t, click(2000, dur=0.02), 0.03)
        t += 1.0
    t = b["furnace"]
    while t < b["out"]:
        put(t, blip(60, dur=0.26), 0.025)
        t += 0.25
    t = b["car"]
    while t < b["out"]:
        put(t, whoosh(0.35, 60, 200, peak=0.5, q=0.6), 0.04, 0.4)
        t += 0.3
    put(b["furnace"], riser(b["goes"] - b["furnace"], 70, 220), 0.03)
    for k in ("movies", "real", "sources", "flu", "asleep", "steps"):
        put(b[k] - 0.02, pop(500, 800), 0.07)
    t = b["asleep"] + 0.3
    while t < b["goes"]:
        put(t, impact(0.25), 0.06)
        put(t + 0.22, impact(0.2), 0.045)
        t += 0.9
    # CO alarm: four quick beeps, pause
    t = b["goes"]
    while t < b["out"] + 0.2:
        for i in range(4):
            put(t + i * 0.15, blip(3300, dur=0.1), 0.035)
        t += 1.2
    put(b["out"], impact(0.4), 0.1)
    t = b["out"] + 0.3
    while t < dur - 0.3:
        put(t, blip(4200, dur=0.05), 0.02, rnd.uniform(-0.5, 0.5))
        t += 0.5
    put(b["help"] + 0.2, blip(440, dur=0.5), 0.03)
    put(b["help"] + 0.25, blip(350, dur=0.5), 0.03)
    put(b["help"] + 0.9, chime([523.25, 659.25, 783.99, 1046.5], dur=2.0, tau=0.8), 0.06)
