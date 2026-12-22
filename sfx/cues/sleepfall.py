"""Sound for sims/sleepfall ("You're almost asleep. Then you fall.").

    python3 -m sfx sfx/cues/sleepfall.py

A slide whistle for the fall, a boing and a yowl each time the cat is launched, one rising note per window that lights
up, the brain's alarm and its big button, three thumps on the bedside table, a helmet clonk, and a few music-box notes
for "so relax". The bed keeps the same level at both ends: the reel loops.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, whoosh

TIMELINE = "sims/sleepfall/timeline.json"
OUT = "out/sleepfall/sfx.wav"
TARGET_LUFS = -14.0

F = [43.65, 87.31, 174.61, 220.0, 261.63]
DM = [73.42, 146.83, 174.61, 220.0, 293.66]
C = [65.41, 130.81, 164.81, 196.0, 261.63]


def score(mix, tl):
    b, dur, put = tl["beats"], tl["duration"], mix.put
    rnd = random.Random(5)
    vol = envelope([(0, 0.75), (b["falling"], 1.0), (b["awake"], 0.6), (b["relax"], 0.75), (dur, 0.75)])
    mix.put_stereo(0, *pad(dur, [(0, F), (b["nobody"], DM), (b["coffee"], C), (b["relax"], F)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)

    def yowl(t, g, pan):
        put(t, pop(620, 1150, dur=0.2), g, pan)
        put(t + 0.17, pop(1150, 480, dur=0.4), g * 0.9, pan)

    def jolt(t, g=1.0):
        put(t, impact(0.45), 0.13 * g)
        put(t, pop(140, 520, dur=0.28), 0.1 * g)
        put(t + 0.05, whoosh(0.7, 300, 1900, peak=0.5), 0.07 * g)
        yowl(t + 0.16, 0.045 * g, 0.2)
        put(t + 1.12, impact(0.25), 0.07 * g, 0.2)

    put(0.0, pop(1000, 240, dur=2.3), 0.035)
    for i in range(6):
        put(i * 0.4, whoosh(0.6, 500, 1500, peak=0.5, q=0.6), 0.035, rnd.uniform(-0.5, 0.5))
    jolt(b["jolt"] + 0.04, 0.7)
    for k in range(7):
        put(b["seven"] - 0.1 + k * 0.19, pop(300 * 2 ** (k / 7), 480 * 2 ** (k / 7), dur=0.12), 0.055, -0.3 if k % 2 else 0.3)
    put(b["nobody"] + 0.1, pop(420, 300, dur=0.25), 0.05)
    t = b["theory"]
    while t < b["falling"] - 0.2:
        k = (t - b["theory"]) / (b["falling"] - b["theory"])
        put(t, blip(520 - 260 * k, dur=0.12, tau=0.05), 0.035)
        t += 0.36 + 0.25 * k
    t = b["falling"]
    while t < b["press"] - 0.05:
        put(t, blip(932 if int((t - b["falling"]) / 0.22) % 2 else 698, dur=0.2, tau=0.09), 0.036)
        t += 0.22
    put(b["press"] - 0.2, whoosh(0.25, 300, 1500, peak=0.8), 0.04)
    put(b["press"], impact(0.7), 0.11)
    put(b["press"], click(500, dur=0.06), 0.12)
    jolt(b["awake"] + 0.02, 0.7)
    for i in range(3):
        put(b["coffee"] + 0.1 + i * 0.12, click(700 + 180 * i, dur=0.05), 0.1, -0.3)
        put(b["coffee"] + 0.1 + i * 0.12, impact(0.2), 0.05, -0.3)
    put(b["stress"] + 0.1, impact(0.25), 0.06, 0.2)
    t = b["stress"] + 0.18
    while t < b["nights"]:
        put(t, blip(1320, dur=0.07, tau=0.03), 0.035, 0.2)
        t += 0.09
    put(b["nights"] + 0.11, impact(0.35), 0.09, 0.2)
    for t in (b["nights"] + 0.35, b["nights"] + 0.6, b["nights"] + 0.85):
        put(t, blip(1047, dur=0.12, tau=0.05), 0.035, 0.2)
    jolt(b["oops"], 0.6)
    put(b["except_"] + 0.2, impact(0.4), 0.1)
    put(b["cat"], click(850, dur=0.06), 0.14)
    put(b["cat"], blip(392, dur=0.3, tau=0.1), 0.07)
    for i, f in enumerate((698.46, 880.0, 1046.5, 880.0, 698.46)):
        put(b["relax"] + 0.1 + i * 0.3, chime([f], dur=1.0, tau=0.35), 0.035, 0.15 * (-1) ** i)
    put(b["close"] + 0.27, click(1300, dur=0.03), 0.08, 0.4)
    put(b["and_"] + 0.1, whoosh(0.7, 400, 1500, peak=0.7), 0.06)
    put(b["and_"] + 0.2, pop(1300, 1000, dur=0.55), 0.03)
