"""Sound for sims/icefall ("Hollywood lied to you about falling through ice.").

    python3 -m sfx sfx/cues/icefall.py

Under the ice everything is low: dull knocks (two per second, synced to his fists) and bubbles. Popping up is a splash and a
balloon-like squeak for the coat. Kicks splash, the slide scrapes, the roll thumps. Then ice cracking, a big splash, and the
same knocks again (loop).
"""
import math
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, whoosh

TIMELINE = "sims/icefall/timeline.json"
OUT = "out/icefall/sfx.wav"
TARGET_LUFS = -14.0

DM = [73.42, 146.83, 174.61, 220.0, 293.66]
F = [87.31, 174.61, 220.0, 261.63, 349.23]
C = [65.41, 130.81, 196.0, 261.63, 329.63]


def score(mix, tl):
    b, dur, put = tl["beats"], tl["duration"], mix.put
    rnd = random.Random(31)

    def bubbles(a, z, g, step=0.16):
        t = a
        while t < z:
            f = rnd.uniform(280, 700)
            put(t, pop(f, f * rnd.uniform(1.5, 2.1), dur=0.07), g * rnd.uniform(0.5, 1), rnd.uniform(-0.6, 0.6))
            t += step * rnd.uniform(0.6, 1.6)

    def knocks(a, z, g):
        """One knock at every peak of sin(11 w), w measured from the loop point, as in main.js."""
        k = math.ceil(((a if a < dur / 2 else a - dur) * 11 - math.pi / 2) / math.pi)
        while True:
            w = (math.pi / 2 + k * math.pi) / 11
            t = w if a < dur / 2 else w + dur
            if t > z:
                break
            if t >= a:
                put(t, impact(0.28), g, -0.15 if k % 2 == 0 else 0.15)
                put(t, blip(150, dur=0.16, tau=0.05), g * 0.5)
            k += 1

    def splash(t, g, d=0.7):
        put(t, whoosh(d, 900, 3400, peak=0.12, q=0.4), g)
        put(t, whoosh(d * 0.8, 260, 160, peak=0.1, q=0.6), g * 0.8)
        for _ in range(int(10 * d)):
            put(t + 0.12 + rnd.random() * d, pop(rnd.uniform(500, 1100), rnd.uniform(900, 1700), dur=0.05), g * 0.25, rnd.uniform(-0.5, 0.5))

    vol = envelope([(0, 0.8), (b["real"], 0.7), (b["turn"], 0.8), (b["stand"], 0.9), (b["said"], 0.4), (b["fall"], 0.8), (dur, 0.8)])
    mix.put_stereo(0, *pad(dur, [(0, DM), (b["coat"], F), (b["turn"], C), (b["roll"], F), (b["fall"], DM)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)
    knocks(0.0, b["real"] - 0.05, 0.085)
    bubbles(0.1, b["real"] + 1.1, 0.03, 0.24)
    put(b["movies"] - 0.12, whoosh(0.3, 200, 600, peak=0.6, q=0.8), 0.05)
    put(b["punch"] - 0.15, whoosh(0.3, 600, 200, peak=0.5, q=0.8), 0.045)
    # up he goes
    put(b["real"] + 0.35, whoosh(0.95, 180, 700, peak=0.85, q=0.8), 0.06, 0.2)
    splash(b["real"] + 1.3, 0.09, 0.6)
    put(b["air"] - 0.1, pop(240, 560, dur=0.26), 0.05)
    put(b["air"] + 0.35, chime([523.25, 698.46], dur=0.8, tau=0.3), 0.035)
    # turn around
    put(b["turn"] + 0.4, whoosh(0.4, 400, 1100, peak=0.5), 0.06)
    for i in range(9):
        put(b["behind"] + 0.2 + i * 0.1, blip(523.25 * 2 ** (i / 12), dur=0.1, tau=0.04), 0.028, 0.3 - 0.1 * i)
    # kick, slide
    t = b["kick"]
    while t < b["chest"] + 0.35:
        splash(t, 0.045, 0.3)
        t += 0.42
    put(b["slide"], whoosh(1.5, 700, 420, peak=0.3, q=0.7), 0.075, -0.2)
    # roll
    for i in range(4):
        put(b["roll"] + 0.25 + i * 0.36, impact(0.2), 0.05, 0.1)
        put(b["roll"] + 0.2 + i * 0.36, whoosh(0.3, 500, 800, peak=0.4, q=0.7), 0.05)
    put(b["stand"] + 0.1, whoosh(0.6, 300, 900, peak=0.6), 0.05)
    put(b["stand"] + 0.78, chime([523.25, 659.25, 783.99], dur=0.5, tau=0.16), 0.045)
    # the ice gives way
    for i in range(16):
        put(b["crack"] + 0.75 * (i / 16) ** 0.8, click(700 + rnd.random() * 1700, dur=0.05), 0.035 + 0.0045 * i, rnd.uniform(-0.3, 0.4))
    put(b["fall"] - 0.02, click(500, dur=0.08), 0.16, 0.2)
    put(b["fall"], impact(0.7), 0.17)
    splash(b["fall"] + 0.06, 0.17, 0.8)
    knocks(b["fall"] + 0.68, dur, 0.085)
    bubbles(b["fall"] + 0.35, dur - 0.05, 0.035, 0.12)
