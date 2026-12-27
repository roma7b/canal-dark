"""Sound for sims/zipper ("This driver is not cutting the line.").

    python3 -m sfx sfx/cues/zipper.py

Horns from frame 0, halos that ring one after another, cones that pop, a tick for every car that takes its turn, a real "zzzip",
wind when the road is free, and dad's horn just before the loop.
"""
import math
import random

from sfx.synth import SR, blip, chime, click, envelope, impact, pad, pop, whoosh

TIMELINE = "sims/zipper/timeline.json"
OUT = "out/zipper/sfx.wav"
TARGET_LUFS = -14.0

F = [43.65, 87.31, 174.61, 220.0, 261.63]
BB = [58.27, 116.54, 174.61, 233.08, 293.66]
C = [65.41, 130.81, 164.81, 196.0, 261.63]
DM = [36.71, 73.42, 146.83, 174.61, 220.0]


def honk(freqs, dur=0.3):
    """Car horn: two buzzy tones, soft edges."""
    n, out, lp = int(dur * SR), [], 0.0
    for k in range(n):
        t = k / SR
        x = sum(math.tanh(2.2 * math.sin(2 * math.pi * f * t) + 0.5 * math.sin(4 * math.pi * f * t)) for f in freqs) / len(freqs)
        lp += 0.28 * (x - lp)
        out.append(lp * min(1, k / (0.012 * SR), (n - k) / (0.04 * SR)))
    return out


def score(mix, tl):
    b, dur = tl["beats"], tl["duration"]
    put = mix.put
    rnd = random.Random(4)
    vol = envelope([(0, 0.7), (b["closes"], 0.8), (b["dot"], 0.9), (b["fast"], 1.0), (b["here"] - 0.05, 1.0), (b["here"], 0.4), (b["right"], 0.9), (b["nobody"], 0.6), (dur, 0.7)])
    mix.put_stereo(0, *pad(dur, [(0, F), (b["closes"], DM), (b["turns"], BB), (b["dot"], C), (b["fast"], F), (b["here"], C), (b["nobody"], DM)], volume=vol, detune=0.4, tremolo=0.2), gain=0.04)
    LOW, MID, HIGH = (311.13, 392.0), (369.99, 466.16), (440.0, 554.37)

    # engines idling
    def idle(t0, t1, g, pan=0.0):
        t = t0
        while t < t1 - 0.05:
            put(t, whoosh(min(0.5, t1 - t), 95, 120, peak=0.5, q=1.2), g, pan)
            t += 0.25

    idle(0, b["polite"], 0.09)
    idle(b["here"], dur, 0.08)
    # everybody hates him
    put(0.0, honk(MID, 0.34), 0.075, -0.4)
    put(0.62, honk(LOW, 0.16), 0.05, -0.6)
    put(0.82, honk(LOW, 0.3), 0.05, -0.6)
    put(1.24, honk(HIGH, 0.36), 0.05, -0.4)
    # the polite ones
    for i in range(9):
        put(b["polite"] + 0.12 + i * 0.07, chime([1046.5 * 2 ** (n / 12) for n in ([0, 4, 7, 12, 16, 19, 24, 28, 31][i],)], dur=0.5, tau=0.2), 0.026 * 0.93 ** i, -0.3 + 0.05 * i)
    put(b["longer"] - 0.15, whoosh(1.2, 220, 1300, peak=0.8, q=0.8), 0.075, 0.2)
    put(b["longer"] + 0.85, impact(0.4), 0.07)
    # he drives up, the others wait
    put(b["closes"] - 0.04, click(420, dur=0.05), 0.06)
    put(b["closes"] + 0.25, whoosh(2.0, 130, 260, peak=0.45, q=0.9), 0.12, -0.2)
    for i in range(6):
        put(b["both"] + 0.05 + i * 0.16, whoosh(0.4, 300, 620, peak=0.5, q=0.8), 0.045, -0.3 + 0.1 * i)
    for i in range(9):
        put(b["cones"] + i * 0.05, pop(420 + 38 * i, 720 + 60 * i, dur=0.09), 0.04, -0.5 + 0.07 * i)
    # one from each lane
    for j in range(4):
        t = b["turns"] + 0.29 + j * 0.8
        put(t, blip(349.23 if j % 2 else 261.63, dur=0.25, tau=0.09), 0.07, -0.35 if j % 2 else 0.35)
        put(t - 0.12, whoosh(0.35, 260, 480, peak=0.5, q=0.8), 0.045, -0.35 if j % 2 else 0.35)
    # zzzip
    for i in range(30):
        x = i / 29
        put(b["zipper"] - 0.08 + 0.46 * x ** 0.85, click(1100 + 2300 * x, dur=0.018), 0.05 + 0.03 * x, -0.5)
    put(b["zipper"] - 0.08, whoosh(0.5, 900, 3600, peak=0.8, q=1.2), 0.04, -0.5)
    # the comparison
    put(b["dot"] + 0.08, pop(300, 480), 0.05, -0.4)
    put(b["dot"] + 0.24, pop(360, 580), 0.05, 0.4)
    for i in range(3):
        put(b["shorten"] + 0.12 + i * 0.12, blip(392.0 * 2 ** (i * 2 / 12), dur=0.14, tau=0.05), 0.05, 0.4)
    put(b["shorten"] + 0.1, whoosh(1.1, 240, 900, peak=0.6), 0.07, 0.4)
    put(b["forty"] - 0.08, impact(0.5), 0.1, 0.3)
    put(b["forty"] - 0.06, chime([523.25, 783.99], dur=0.9, tau=0.3), 0.04, 0.3)
    # free road
    t = b["fast"] - 0.02
    while t < b["here"] - 0.1:
        put(t, whoosh(min(0.7, b["here"] - t), 420, 560, peak=0.5, q=0.5), 0.085, rnd.uniform(-0.4, 0.4))
        t += 0.3
    put(b["fast"] + 0.62, whoosh(0.5, 1500, 380, peak=0.45, q=0.7), 0.07, -0.8)
    for i in range(5):
        put(b["early"] - 0.5 + i * 0.3125 / 1.0, click(950 if i % 2 == 0 else 760, dur=0.03), 0.05)
    # right
    put(b["here"], click(300, dur=0.05), 0.06)
    put(b["right"] - 0.02, chime([523.25, 659.25, 783.99], dur=1.0, tau=0.35), 0.055, -0.2)
    # nobody
    put(b["nobody"] + 0.3, whoosh(0.7, 110, 320, peak=0.7, q=0.9), 0.16, -0.5)
    put(b["nobody"] + 0.88, whoosh(0.16, 2400, 1700, peak=0.3, q=2.0), 0.05, -0.5)
    put(b["nobody"] + 0.9, impact(0.35), 0.08, -0.4)
    put(b["ever"] + 0.3, pop(420, 760, dur=0.2), 0.05, 0.4)
    put(b["merge"] + 0.6, honk(LOW, 0.2), 0.085, -0.5)
    put(b["end"] + 0.1, honk(HIGH, 0.18), 0.045, -0.6)
    put(b["end"] + 0.42, honk(LOW, 0.3), 0.05, -0.4)
