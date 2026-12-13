"""Sound for sims/sump ("Millions of American basements have a hole in the floor.").

    python3 -m sfx sfx/cues/sump.py

Steady rain from the start, a click when the float flips the pump on, a pump hum while it runs,
a thunder crack and a dead thunk when the power goes, a battery beep when the backup takes over.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, whoosh

TIMELINE = "sims/sump/timeline.json"
OUT = "out/sump/sfx.wav"
TARGET_LUFS = -14.0

D = [73.42, 146.83, 220.0, 293.66, 349.23]
BB = [58.27, 116.54, 174.61, 233.08, 293.66]
G = [98.0, 146.83, 196.0, 246.94, 293.66]


def hum(mix, a, b, rnd):
    t = a
    while t < b:
        mix.put(t, blip(55 + rnd.uniform(-1, 1), dur=0.26), 0.03)
        t += 0.25


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(7)
    vol = envelope([(0, 0.5), (b["storm"], 0.9), (dur - 0.3, 0.9), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(0, D), (b["storm"], BB), (b["battery"], G)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)
    # rain bed
    t = 0.0
    while t < dur - 0.3:
        put(t, whoosh(0.9, 2500, 6000, peak=0.5, q=0.4), 0.03, rnd.uniform(-0.6, 0.6))
        t += 0.45
    put(0.0, impact(0.6), 0.08)
    put(b["pit"], pop(500, 800), 0.08)
    put(b["rain"] + 1.4, pop(500, 800), 0.07)
    put(b["pipes"], pop(500, 800), 0.07)
    put(b["float"], click(1200, dur=0.05), 0.12)
    hum(mix, b["float"] + 0.1, b["power"], rnd)
    put(b["push"], whoosh(0.8, 300, 1500, peak=0.4), 0.08)
    put(b["storm"], impact(1.4), 0.16)
    put(b["storm"] + 0.05, whoosh(1.6, 80, 400, peak=0.1, q=0.5), 0.12)
    put(b["power"], impact(0.5), 0.12)
    put(b["battery"] + 0.4, blip(1760, dur=0.12), 0.06)
    put(b["battery"] + 0.6, blip(2093, dur=0.12), 0.06)
    hum(mix, b["battery"] + 0.5, dur - 0.4, rnd)
    put(b["ask"], chime([587.33, 739.99, 880.0, 1174.66], dur=2.0, tau=0.8), 0.07)
