"""Sound for sims/tentwo ("Hands at ten and two can make you punch yourself in the face.").

    python3 -m sfx sfx/cues/tentwo.py

A crash-test lab: the punch rings from frame 0, a tape rewind, the same punch on the word "punch", a bag that opens inside a blink,
then the same crash with a soft landing. An old car with a gentle engine, and a last run whose rise ends exactly on the loop.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "sims/tentwo/timeline.json"
OUT = "out/tentwo/sfx.wav"
TARGET_LUFS = -14.0

DM = [36.71, 73.42, 146.83, 174.61, 220.0]
F = [43.65, 87.31, 174.61, 220.0, 261.63]
BB = [58.27, 116.54, 174.61, 233.08, 293.66]
C = [65.41, 130.81, 164.81, 196.0, 261.63]


def score(mix, tl):
    b, dur = tl["beats"], tl["duration"]
    put = mix.put
    rnd = random.Random(12)
    vol = envelope([(0, 0.7), (b["wheel"], 0.5), (b["blink"], 0.45), (b["arms"], 0.8), (b["so"], 0.7), (b["same"], 1.0), (b["now"], 0.7), (b["dad"] - 0.05, 0.8), (b["dad"], 0.35), (b["but"], 0.35), (b["but"] + 0.1, 1.0), (dur, 1.0)])
    mix.put_stereo(0, *pad(dur, [(0, DM), (b["wheel"], BB), (b["arms"], DM), (b["so"], F), (b["same"], DM), (b["now"], C), (b["only"], F), (b["dad"], BB), (b["but"], DM)], volume=vol, detune=0.4, tremolo=0.2), gain=0.04)

    def smack(t, g):
        put(t, impact(0.5), 0.17 * g)
        for pan in (-0.4, 0.4):
            put(t + (0.012 if pan > 0 else 0), click(480, dur=0.06), 0.16 * g, pan)
            put(t + 0.01, whoosh(0.16, 2600, 500, peak=0.1, q=0.7), 0.13 * g, pan)
        put(t - 0.02, whoosh(0.3, 1500, 220, peak=0.12, q=0.5), 0.13 * g)

    def rails(t0, t1, g):
        t, gap = t0, 0.17
        while t < t1 - 0.03:
            put(t, click(210 + 40 * rnd.random(), dur=0.04), g, rnd.uniform(-0.2, 0.2))
            t += gap
            gap = max(0.055, gap * 0.9)

    # the hit, the rewind, the hit again
    smack(0.0, 0.8)
    put(0.7, whoosh(0.42, 500, 3200, peak=0.8, q=1.4), 0.07)
    for i in range(10):
        put(0.72 + i * 0.038, click(1500 + 120 * i, dur=0.02), 0.03)
    smack(1.34, 1.0)
    for i in range(6):
        put(1.85 + i * 0.22, blip([1046.5, 1318.5, 1568.0][i % 3], dur=0.22, tau=0.08), 0.02, [-0.5, 0.0, 0.5][i % 3])
    # the bag inside the wheel
    put(b["wheel"] - 0.05, whoosh(0.35, 300, 900, peak=0.6), 0.055)
    put(b["wheel"] + 0.5, pop(280, 440), 0.045)
    put(b["blink"] - 0.02, whoosh(0.2, 700, 300, peak=0.4), 0.05)
    put(b["blink"] + 0.13, impact(0.45), 0.14)
    put(b["blink"] + 0.13, whoosh(0.35, 2400, 420, peak=0.08, q=0.5), 0.15)
    put(b["blink"] + 0.34, pop(420, 700, dur=0.12), 0.04)
    # right back
    for i in range(3):
        put(b["arms"] + 0.12 + i * 0.36, blip(220.0, dur=0.14, tau=0.05), 0.045)
    put(b["flying"] - 0.32, whoosh(0.28, 500, 2200, peak=0.85, q=0.8), 0.11)
    smack(b["flying"] - 0.06, 0.95)
    # hands down
    put(b["down"] - 0.05, whoosh(0.8, 620, 260, peak=0.35), 0.032)
    put(b["three"] - 0.05, click(700, dur=0.05), 0.07, -0.3)
    put(b["three"] + 0.0, click(620, dur=0.05), 0.07, 0.3)
    put(b["three"] + 0.14, chime([523.25, 783.99], dur=0.7, tau=0.25), 0.045)
    # the same crash, a soft landing
    hit = b["crash"] + 0.12
    rails(b["same"] - 0.15, hit, 0.06)
    put(hit - 0.02, impact(0.6), 0.14)
    put(hit, whoosh(0.7, 1300, 200, peak=0.1, q=0.5), 0.17)
    put(hit + 0.35, whoosh(1.3, 3600, 2600, peak=0.15, q=0.6), 0.025)
    put(b["now"] + 0.15, pop(480, 720, dur=0.1), 0.04, -0.4)
    put(b["now"] + 0.3, pop(540, 800, dur=0.1), 0.04, 0.4)
    put(b["job"], chime([523.25, 659.25, 783.99], dur=0.9, tau=0.3), 0.05)
    # ten inches
    put(b["only"] + 0.35, whoosh(0.9, 180, 240, peak=0.5, q=1.2), 0.11)
    for i in range(6):
        put(b["only"] + 0.42 + i * 0.13, click(900, dur=0.02), 0.035)
    put(b["ten"] - 0.1, blip(783.99, dur=0.4, tau=0.14), 0.02)
    put(b["wheel2"], chime([587.33, 880.0], dur=0.6, tau=0.22), 0.035)
    # back then
    put(b["dad"] - 0.03, click(300, dur=0.05), 0.07)
    t = b["dad"]
    while t < b["but"] - 0.1:
        put(t, whoosh(0.16, 100, 130, peak=0.5, q=1.6), 0.11, 0.1)
        t += 0.115
    put(b["dad"] + 0.45, pop(260, 400), 0.04, -0.3)
    put(b["learned"] + 0.25, pop(300, 460), 0.04, 0.3)
    # and the last run ends on frame 0
    put(b["but"] - 0.03, click(260, dur=0.06), 0.09)
    rails(b["but"], dur, 0.055)
    put(b["but"] + 0.1, riser(dur - b["but"] - 0.1, 220, 2400), 0.05)
