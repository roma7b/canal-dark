"""Sound for sims/mirror ("If you can see your own car in this mirror, it's set wrong.").

    python3 -m sfx sfx/cues/mirror.py

Road noise under the driving shots, a wrong-answer buzz on the X, a truck horn out of nowhere, the little motor of the mirror
turning, three rising pings for the three places the truck is seen, and a quiet driveway for dad.
"""
import math
import random

from sfx.synth import SR, blip, chime, click, envelope, impact, pad, pop, whoosh

TIMELINE = "sims/mirror/timeline.json"
OUT = "out/mirror/sfx.wav"
TARGET_LUFS = -14.0

F = [43.65, 87.31, 174.61, 220.0, 261.63]
DM = [36.71, 73.42, 146.83, 174.61, 220.0]
BB = [58.27, 116.54, 174.61, 233.08, 293.66]
C = [65.41, 130.81, 164.81, 196.0, 261.63]


def buzz(freqs, dur, soft=0.28, attack=0.012, release=0.05):
    """Reedy tone: horns, buzzers, small motors."""
    n, out, lp = int(dur * SR), [], 0.0
    for k in range(n):
        t = k / SR
        x = sum(math.tanh(2.2 * math.sin(2 * math.pi * f * t) + 0.5 * math.sin(4 * math.pi * f * t)) for f in freqs) / len(freqs)
        lp += soft * (x - lp)
        out.append(lp * min(1, k / (attack * SR), (n - k) / (release * SR)))
    return out


def score(mix, tl):
    b, dur = tl["beats"], tl["duration"]
    put = mix.put
    rnd = random.Random(8)
    vol = envelope([(0, 0.8), (b["isnt"], 0.5), (b["truck"] - 0.05, 0.5), (b["truck"], 1.0), (b["lean"], 0.8), (b["now"], 1.0), (b["still"], 0.8), (b["dad"], 0.5), (b["end"] - 0.1, 0.5), (b["end"], 0.8), (dur, 0.8)])
    mix.put_stereo(0, *pad(dur, [(0, F), (b["truck"], DM), (b["lean"], BB), (b["now"], C), (b["hide"], F), (b["dad"], DM), (b["end"], F)], volume=vol, detune=0.4, tremolo=0.2), gain=0.04)

    def roadnoise(t0, t1, g):
        t = t0
        while t < t1 - 0.05:
            put(t, whoosh(min(0.8, t1 - t), 240, 300, peak=0.5, q=0.5), g, rnd.uniform(-0.3, 0.3))
            t += 0.35

    roadnoise(0, b["isnt"], 0.07)
    roadnoise(b["isnt"], b["truck"], 0.035)
    roadnoise(b["truck"], b["now"], 0.06)
    roadnoise(b["hide"], b["dad"], 0.06)
    roadnoise(b["end"], dur, 0.07)
    # wrong
    put(b["wrong"] - 0.02, buzz([155.56, 164.81], 0.32, soft=0.2), 0.075, -0.2)
    # his own car, again
    put(b["isnt"] - 0.05, whoosh(0.3, 300, 900, peak=0.6), 0.06)
    put(b["isnt"] + 0.3, pop(300, 480), 0.05, 0.2)
    # the truck
    put(b["truck"] - 0.12, whoosh(0.4, 900, 240, peak=0.3), 0.05, 0.4)
    put(b["truck"] + 0.95, buzz([155.56, 185.0, 233.08], 0.75, soft=0.24, release=0.12), 0.15, 0.4)
    put(b["truck"] + 0.95, impact(0.6), 0.1, 0.3)
    # head on the window
    put(b["lean"] + 0.05, whoosh(0.5, 240, 520, peak=0.6), 0.06, 0.2)
    put(b["window"] - 0.1, impact(0.18), 0.11, 0.3)
    put(b["window"] - 0.1, click(320, dur=0.06), 0.09, 0.3)
    # the mirror's motor
    for t0, t1, pan in ((b["turn"] + 0.15, b["gone"] - 0.15, 0.4), (b["other"] + 0.1, b["now"] - 0.5, -0.4)):
        put(t0, buzz([196.0, 294.5], t1 - t0, soft=0.12, attack=0.05, release=0.06), 0.045, pan)
        put(t1, click(700, dur=0.04), 0.07, pan)
    put(b["back"] + 0.2, chime([523.25, 783.99], dur=0.7, tau=0.25), 0.05, -0.2)
    put(b["back"] + 0.2, whoosh(0.35, 500, 1200, peak=0.5), 0.045, -0.2)
    put(b["middle"] + 0.05, whoosh(0.5, 520, 260, peak=0.5), 0.06, -0.2)
    put(b["other"] + 0.95, chime([587.33, 880.0], dur=0.6, tau=0.22), 0.045, 0.2)
    # one, two, three
    put(b["now"] - 0.05, whoosh(0.4, 300, 1000, peak=0.6), 0.06)
    put(b["now"] + 0.1, whoosh(2.6, 110, 190, peak=0.7, q=0.9), 0.16, -0.3)
    for i, t in enumerate((b["one"] - 0.33, b["two"] - 0.1, b["three"] + 0.05)):
        put(t, blip([523.25, 659.25, 783.99][i], dur=0.4, tau=0.14), [0.07, 0.055, 0.035][i], [0.0, -0.3, -0.5][i])
        put(t, pop(380 + 90 * i, 620 + 140 * i, dur=0.1), [0.035, 0.03, 0.018][i], [0.0, -0.3, -0.5][i])
    # found
    put(b["hide"] - 0.04, whoosh(0.35, 700, 260, peak=0.4), 0.06, 0.3)
    put(b["hide"] + 0.25, buzz([155.56, 196.0], 0.14, soft=0.24), 0.05, 0.5)
    put(b["hide"] + 1.05, chime([523.25, 659.25, 783.99], dur=0.8, tau=0.3), 0.04, -0.2)
    put(b["over"] - 0.25, whoosh(0.35, 260, 620, peak=0.5), 0.07, 0.3)
    # dad
    put(b["dad"] - 0.03, click(260, dur=0.06), 0.08)
    for i in range(3):
        put(b["dad"] + 0.3 + i * 0.13, blip(2637.0 - 220 * (i % 2), dur=0.09, tau=0.03), 0.016, 0.7)
    put(b["who"] - 0.05, pop(260, 420, dur=0.2), 0.06, 0.2)
    put(b["mirrors"] - 0.1, buzz([196.0, 294.5], 0.72, soft=0.12, attack=0.05, release=0.06), 0.04, 0.4)
    put(b["mirrors"] + 0.68, buzz([155.56, 164.81], 0.26, soft=0.2), 0.055, -0.2)
    put(b["end"] - 0.02, whoosh(0.4, 260, 640, peak=0.4), 0.08)
