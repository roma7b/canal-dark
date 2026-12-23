"""Sound for sims/shock ("My car shocks me every single day.").

    python3 -m sfx sfx/cues/shock.py

Zaps are the star: a dry crack plus a buzzing tail. Cloth rubbing on the seat, soft ticks for the charges, a clean chime
when the metal frame takes them, a low whoomp for the fire, warm notes at dad's door, and the biggest zap last.
"""
import random

import numpy as np

from sfx.synth import SR, blip, chime, click, envelope, impact, pad, pop, whoosh

TIMELINE = "sims/shock/timeline.json"
OUT = "out/shock/sfx.wav"
TARGET_LUFS = -14.0

G = [49.0, 98.0, 146.83, 196.0, 246.94]
EM = [41.2, 82.41, 164.81, 196.0, 246.94]
C = [65.41, 130.81, 196.0, 261.63, 329.63]


def buzz(dur, seed):
    """Electric crackle: gated noise over a 110 Hz saw, dying away."""
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    t = np.arange(n) / SR
    gate = np.repeat(rng.random(n // 260 + 1) > 0.42, 260)[:n].astype(float)
    saw = 2 * ((110 * t) % 1) - 1
    noise = rng.standard_normal(n) * 0.5
    return (0.55 * saw + noise) * gate * np.exp(-t * 5.5 / dur) * 0.6


def score(mix, tl):
    b, dur = tl["beats"], tl["duration"]
    put = lambda t, x, g, pan=0.0: mix.put(t, x, g, -pan)  # the picture is mirrored, so are the pans
    rnd = random.Random(5)

    def zap(t, size, seed, pan=0.2):
        put(t, impact(0.3), 0.1 * size, pan)
        for i in range(5):
            put(t + i * 0.012, click(2600 + rnd.random() * 3000, dur=0.03), 0.12 * size, pan)
        put(t, buzz(0.28 + 0.16 * size, seed), 0.1 * size, pan)

    vol = envelope([(0, 0.7), (b["slide"], 0.8), (b["pump"], 0.8), (b["home"], 0.9), (dur, 0.7)])
    mix.put_stereo(0, *pad(dur, [(0, EM), (b["slide"], G), (b["pump"], EM), (b["back"], C), (b["home"], G)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)
    zap(0.0, 0.75, 1)
    zap(b["knuckles"] + 0.22, 0.8, 2)
    zap(b["elbow"] + 0.18, 0.8, 3)
    zap(b["hip"] + 0.16, 0.9, 4)
    put(b["nothing"] + 0.5, pop(420, 190, dur=0.3), 0.06)
    # who is guilty
    put(b["notcar"], whoosh(0.7, 900, 300, peak=0.4), 0.06)
    put(b["notcar"] + 0.55, pop(520, 860), 0.07, 0.4)
    for i in range(12):
        put(b["me"] + 0.1 + i * 0.055, blip(900 + 45 * i, dur=0.07, tau=0.025), 0.03, rnd.uniform(-0.5, 0.3))
    # clothes on the seat
    for i in range(5):
        put(b["rub"] - 0.4 + i * 0.185, whoosh(0.2, 1500 + 500 * (i % 2), 3200, peak=0.5, q=0.6), 0.075, -0.2)
    for i in range(14):
        put(b["rub"] - 0.25 + i * 0.07, blip(760 + 40 * i, dur=0.06, tau=0.02), 0.026, rnd.uniform(-0.4, 0.3))
    put(b["leave"] + 0.45, buzz(0.5, 9), 0.03)
    # the frame takes the charge
    put(b["grab"], click(640, dur=0.06), 0.1, 0.3)
    put(b["grab"] + 0.05, chime([587.33, 783.99], dur=1.0, tau=0.35), 0.045, 0.3)
    for i in range(20):
        put(b["grab"] + 0.7 + i * 0.115, blip(1200 - 38 * i, dur=0.07, tau=0.025), 0.022, 0.3)
    put(b["before"], whoosh(0.6, 500, 1300, peak=0.5), 0.05)
    put(b["standing"] + 0.35, chime([587.33, 783.99, 987.77], dur=1.2, tau=0.45), 0.04)
    # gas station
    put(b["pump"] - 0.05, whoosh(0.4, 400, 1500, peak=0.6), 0.07)
    put(b["spark"], buzz(0.75, 11), 0.045, 0.2)
    put(b["fire"], impact(0.9), 0.19)
    put(b["fire"], whoosh(1.15, 220, 900, peak=0.2, q=0.6), 0.16, 0.3)
    t = b["fire"] + 0.2
    while t < b["back"] - 0.1:
        put(t, click(700 + rnd.random() * 900, dur=0.04), 0.045, rnd.uniform(0, 0.6))
        t += rnd.uniform(0.04, 0.11)
    put(b["back"] - 0.3, whoosh(0.35, 1800, 400, peak=0.4), 0.06)
    put(b["touch"], click(640, dur=0.06), 0.09, 0.4)
    put(b["touch"] + 0.03, pop(520, 880), 0.06, 0.3)
    put(b["nozzle"] + 0.45, pop(620, 1040), 0.06, 0.2)
    # home
    put(b["home"] - 0.05, whoosh(0.4, 400, 1500, peak=0.6), 0.06)
    for i in range(5):
        put(b["home"] + 0.12 + i * 0.27, click(240 + 40 * (i % 2), dur=0.05), 0.05, -0.4 + i * 0.1)
    for i in range(12):
        put(b["home"] + 0.4 + i * 0.06, blip(800 + 45 * i, dur=0.06, tau=0.02), 0.02, -0.3)
    zap(b["zap"], 1.6, 21, 0.1)
    put(b["zap"] + 0.42, pop(330, 170, dur=0.3), 0.08)
    put(dur - 0.25, whoosh(0.25, 800, 3000, peak=0.9), 0.06)
