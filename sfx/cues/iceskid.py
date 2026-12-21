"""Sound for sims/iceskid ("Your car is sliding on ice.").

    python3 -m sfx sfx/cues/iceskid.py

Tyres hissing over ice whenever the car slides, a pedal stomp, the snowman going up in snow, a tape rewind, a soft pop
per step, a whip for the wrong correction, ten rising ticks for the ten stretches of ice. The bed keeps the same level
at both ends because the reel loops ("Or..." runs into the first line).
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "sims/iceskid/timeline.json"
OUT = "out/iceskid/sfx.wav"
TARGET_LUFS = -14.0

AM = [55.0, 110.0, 164.81, 220.0, 261.63]
F = [43.65, 87.31, 174.61, 220.0, 261.63]
C = [65.41, 130.81, 164.81, 196.0, 261.63]


def score(mix, tl):
    b, dur, put = tl["beats"], tl["duration"], mix.put
    rnd = random.Random(12)

    def slide(a, z, g):
        t = a
        while t < z:
            put(t, whoosh(0.5, 1800, 4200, peak=0.5, q=0.6), g, rnd.uniform(-0.4, 0.4))
            put(t, whoosh(0.6, 120, 260, peak=0.5, q=0.7), g * 0.9, rnd.uniform(-0.3, 0.3))
            t += 0.22

    vol = envelope([(0, 0.8), (b["hit"], 1.0), (b["rewind"], 0.5), (b["one"], 0.75), (b["slow"], 0.8), (dur, 0.8)])
    mix.put_stereo(0, *pad(dur, [(0, AM), (b["one"], F), (b["steer"], C), (b["slow"], AM)], volume=vol, detune=0.4, tremolo=0.22), gain=0.035)
    slide(0.0, b["instinct"] - 0.3, 0.045)
    put(b["slam"] - 0.18, whoosh(0.25, 300, 1400, peak=0.8), 0.08)
    put(b["slam"], impact(0.5), 0.17)
    put(b["slam"], click(420, dur=0.06), 0.14)
    slide(b["lock"], b["slide"] - 0.1, 0.1)
    put(b["slide"], riser(b["hit"] - b["slide"], 200, 2600), 0.07)
    slide(b["slide"], b["hit"] - 0.1, 0.07)
    put(b["hit"], impact(1.1), 0.16)
    put(b["hit"], whoosh(0.8, 3200, 500, peak=0.08, q=0.5), 0.1)
    for i in range(16):
        put(b["hit"] + 0.12 + rnd.random() * 0.5, click(500 + rnd.random() * 700, dur=0.03), 0.035, rnd.uniform(-0.6, 0.6))
    put(b["rewind"], whoosh(1.15, 500, 5200, peak=0.7, q=1.2), 0.13)
    t = b["rewind"]
    while t < b["one"] - 0.12:
        put(t, blip(900 + 1500 * (t - b["rewind"]) + rnd.random() * 500, dur=0.05, tau=0.02), 0.045, rnd.uniform(-0.5, 0.5))
        t += 0.055
    for k, f in (("one", 520), ("two", 620), ("three", 720)):
        put(b[k] - 0.02, pop(f, f * 1.6), 0.09)
    put(b["off"] - 0.05, whoosh(0.5, 400, 900, peak=0.4), 0.06)
    put(b["two"] + 0.75, whoosh(0.8, 500, 1500, peak=0.5), 0.05)
    put(b["hands"] + 0.1, whoosh(0.8, 300, 800, peak=0.5), 0.05)
    slide(b["steer"], b["straighten"] - 0.2, 0.06)
    put(b["straighten"] + 0.2, chime([523.25, 659.25, 783.99], dur=1.3, tau=0.5), 0.05)
    put(b["whips"] + 0.1, whoosh(0.9, 300, 3000, peak=0.5), 0.13, -0.4)
    put(b["whips"] + 1.25, impact(0.4), 0.045, -0.6)
    slide(b["ten"], b["ten"] + 1.7, 0.05)
    for i in range(10):  # the car's nose passes stretch i + 1 (same easing as main.js)
        k = 1 - (1 - (i + 1) / 10) ** (1 / 1.9)
        put(b["ten"] + 0.1 + 2.35 * k, blip(330 * 2 ** (i / 7), dur=0.16, tau=0.06), 0.055, 0.2)
    put(b["slow"], whoosh(1.0, 90, 240, peak=0.8, q=0.7), 0.1)
    slide(b["orr"] - 0.1, dur - 0.4, 0.08)
