"""Sound for sims/dadfive ("Your dad told you five things about cars."), 60 seconds.

    python3 -m sfx sfx/cues/dadfive.py

Every claim has its own small world: a click and night crickets, a cold engine, pumping brakes and a skid, an odometer, a blizzard.
The scoreboard gives the video its rhythm: a card lights up with a pop, a wrong one gets a buzz, the only true one a chime.
"""
import math
import random

from sfx.synth import SR, blip, chime, click, envelope, impact, pad, pop, whoosh

TIMELINE = "sims/dadfive/timeline.json"
OUT = "out/dadfive/sfx.wav"
TARGET_LUFS = -14.0

F = [43.65, 87.31, 174.61, 220.0, 261.63]
DM = [36.71, 73.42, 146.83, 174.61, 220.0]
BB = [58.27, 116.54, 174.61, 233.08, 293.66]
C = [65.41, 130.81, 164.81, 196.0, 261.63]


def buzz(freqs, dur, soft=0.2):
    n, out, lp = int(dur * SR), [], 0.0
    for k in range(n):
        t = k / SR
        x = sum(math.tanh(2.2 * math.sin(2 * math.pi * f * t)) for f in freqs) / len(freqs)
        lp += soft * (x - lp)
        out.append(lp * min(1, k / (0.012 * SR), (n - k) / (0.05 * SR)))
    return out


def score(mix, tl):
    b, dur = tl["beats"], tl["duration"]
    put = mix.put
    rnd = random.Random(21)
    vol = envelope([(0, 0.8), (b["light"] - 0.2, 0.8), (b["light"], 0.5), (b["warm"], 0.7), (b["slip"], 0.9), (b["abs"], 0.55), (b["oil"], 0.7), (b["four"], 0.4), (b["tank"], 0.7), (b["stuck"], 0.9), (b["one"], 0.7), (b["back"], 0.8), (dur, 0.8)])
    mix.put_stereo(0, *pad(dur, [(0, F), (b["light"], DM), (b["not1"], BB), (b["warm"], F), (b["today"], C), (b["slip"], DM), (b["abs"], BB), (b["oil"], F), (b["most"], C), (b["four"], DM), (b["right"], BB), (b["tank"], F), (b["stuck"], DM), (b["heater"], C), (b["one"], F)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)

    def wrong(t):
        put(t, buzz([155.56, 164.81], 0.26), 0.055)

    def card(t, i):
        put(t, pop(320 + 50 * i, 520 + 80 * i, dur=0.12), 0.045, -0.6 + 0.3 * i)

    def noise(t0, t1, f0, f1, g, q=0.5, step=0.35, length=0.8):
        t = t0
        while t < t1 - 0.05:
            put(t, whoosh(min(length, t1 - t), f0, f1, peak=0.5, q=q), g, rnd.uniform(-0.4, 0.4))
            t += step

    # intro: road, five cards hop
    noise(0, b["light"] - 0.2, 240, 300, 0.05)
    for i in range(5):
        put(0.83 + i * 0.16, blip([523.25, 587.33, 659.25, 783.99, 880.0][i], dur=0.16, tau=0.06), 0.035, -0.6 + 0.3 * i)
    # 1. the light
    put(b["light"] - 0.2, click(1500, dur=0.04), 0.13)
    card(b["light"] - 0.1, 0)
    noise(b["light"], b["couldnt"] - 0.1, 210, 260, 0.02)
    wrong(b["not1"])
    put(b["not1"], impact(0.35), 0.08)
    put(b["couldnt"] - 0.15, whoosh(0.4, 300, 900, peak=0.6), 0.055)
    put(b["lightend"] + 0.02, click(1300, dur=0.04), 0.15)
    put(b["lightend"] + 0.06, whoosh(0.4, 2100, 900, peak=0.2, q=1.8), 0.07)
    # 2. ten minutes
    card(b["warm"] - 0.2, 1)
    t = b["warm"] - 0.3
    while t < b["road"] - 0.75:
        put(t, whoosh(0.14, 95, 125, peak=0.5, q=1.6), 0.085 if t < b["today"] else 0.05, 0.3)
        t += 0.105
    wrong(b["old"] - 0.5)
    for i in range(3):
        put(b["ten"] + 0.55 + i * 0.75, click(2100, dur=0.025), 0.04, 0.2)
    for i in range(16):
        put(b["today"] + i * 0.048, click(1100 + 60 * i, dur=0.018), 0.045, 0.2)
    put(b["thirty"] + 0.33, chime([783.99, 1046.5], dur=0.4, tau=0.12), 0.026, 0.2)
    put(b["road"] - 0.72, whoosh(1.25, 110, 620, peak=0.6, q=0.8), 0.16, 0.3)
    put(b["road"] + 0.0, whoosh(0.7, 1900, 700, peak=0.3, q=0.6), 0.04, 0.1)
    # 3. pump
    card(b["slip"] - 0.2, 2)
    noise(b["slip"] - 0.3, b["dont"] - 0.1, 1700, 2100, 0.024, q=1.2, step=0.3, length=0.5)
    for i in range(4):
        put(b["pump"] + i * 0.571, impact(0.16), 0.09)
        put(b["pump"] + i * 0.571 + 0.05, whoosh(0.18, 2300, 1700, peak=0.3, q=1.8), 0.04)
    wrong(b["dont"] + 0.05)
    a = b["abs"] + 0.1
    for i in range(16):
        put(a + i * 0.21, click(300, dur=0.03), 0.018, -0.5)
    put(a, whoosh(3.0, 1900, 1200, peak=0.3, q=1.6), 0.011, 0.4)
    put(a + 2.72, impact(0.4), 0.1, -0.4)
    put(a + 2.74, whoosh(0.4, 1200, 300, peak=0.1, q=0.5), 0.07, -0.4)
    put(a + 2.18, chime([587.33, 880.0], dur=0.5, tau=0.16), 0.022, 0.4)
    # 4. oil
    card(b["oil"] - 0.2, 3)
    put(b["three"] - 0.2, click(700, dur=0.05), 0.07)
    wrong(b["most"] + 0.1)
    for t0, n, step in ((b["most"] + 0.35, 14, 0.055), (b["five"] + 0.5, 18, 0.045)):
        for i in range(n):
            put(t0 + i * step, click(900 + 200 * (i % 2), dur=0.02), 0.04)
    put(b["five"] + 1.35, chime([523.25, 783.99], dur=0.6, tau=0.2), 0.035)
    put(b["manual"] - 0.15, pop(260, 480, dur=0.16), 0.055, 0.4)
    put(b["sticker"], whoosh(0.8, 700, 2300, peak=0.3, q=1.0), 0.06, -0.2)
    # four wrong, one left
    for i in range(4):
        put(b["four"] + 0.05 + i * 0.13, blip(311.13 - 22 * i, dur=0.14, tau=0.05), 0.026, -0.6 + 0.3 * i)
    put(b["right"] - 0.4, whoosh(0.8, 260, 900, peak=0.8), 0.05, 0.5)
    put(b["tank"] - 0.1, chime([523.25, 659.25], dur=0.6, tau=0.2), 0.045, 0.6)
    put(b["tank"] + 0.35, pop(300, 460), 0.04)
    noise(b["four"] - 0.2, b["stuck"] - 0.35, 230, 290, 0.035)
    # 5. the blizzard
    noise(b["stuck"] - 0.35, b["one"] - 0.3, 500, 900, 0.06, q=0.8, step=0.4, length=1.1)
    put(b["heater"] + 0.12, chime([523.25, 659.25, 783.99, 1046.5], dur=1.0, tau=0.35), 0.03, 0.4)
    for i in range(5):
        put(b["clear"] + 0.02 + i * 0.2, whoosh(0.17, 1500, 700, peak=0.35, q=0.8), 0.07, -0.3)
    put(b["pipe"] + 0.1, whoosh(0.5, 900, 260, peak=0.1, q=0.5), 0.08, -0.3)
    # dinner
    put(b["one"] - 0.3, click(1900, dur=0.05), 0.05)
    put(b["one"] - 0.18, blip(2093.0, dur=0.3, tau=0.1), 0.02, 0.4)
    for i in range(5):
        put(b["dinner"] - 0.25 + i * 0.27, pop(320 + 50 * i, 520 + 80 * i, dur=0.12), 0.045, -0.4 + 0.2 * i)
    put(b["back"] - 0.08, whoosh(0.4, 260, 640, peak=0.4), 0.06)
    noise(b["back"], dur, 240, 300, 0.05)
