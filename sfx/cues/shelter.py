"""Sound for sims/shelter ("Would you ride out a tornado under your garage floor?"). No narration.

    python3 -m sfx sfx/cues/shelter.py

A tornado siren wailing under a low minor pad, footsteps and a steel lid scraping open, a riser
into the storm, wind and debris over a calm warm room below, the kid snoring softly, then birds,
the lid again and a bright chord on "You'd never know it's there."
"""
import random

from sfx.synth import blip, chime, click, envelope, pad, pop, riser, scratch, whoosh

TIMELINE = "sims/shelter/timeline.json"
OUT = "out/shelter/sfx.wav"
TARGET_LUFS = -14.0

AM = [55.0, 110.0, 164.81, 220.0, 261.63]
F = [87.31, 130.81, 174.61, 220.0, 261.63]
E = [82.41, 123.47, 164.81, 207.65, 246.94]
C = [65.41, 130.81, 164.81, 196.0, 261.63]
G = [98.0, 146.83, 196.0, 246.94, 293.66]


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(5)
    chords = [(0, AM), (b["descend"], F), (b["storm"], E), (b["calm"], C), (b["final"], G)]
    vol = envelope([(0, 0.9), (b["storm"], 1.0), (b["storm"] + 0.5, 0.6), (b["calm"], 0.6), (b["calm"] + 0.5, 1.1), (dur - 0.4, 1.1), (dur, 0)])
    mix.put_stereo(0, *pad(dur, chords, volume=vol, detune=0.5, tremolo=0.2), gain=0.035)
    # siren: a slow wail up and down until they are below
    t = 0.0
    while t < b["descend"] + 2.0:
        for k in range(10):
            f = 520 + 260 * (k / 9 if (int(t / 2.0) % 2 == 0) else 1 - k / 9)
            put(t + k * 0.2, blip(f, dur=0.3, tau=0.18), 0.022, -0.4)
        t += 2.0
    # footsteps in, the lid, footsteps down
    for i in range(10):
        put(b["enter"] + i * 0.17, click(300 + rnd.random() * 120, dur=0.04), 0.06, rnd.uniform(-0.2, 0.2))
    put(b["lidOpen"], scratch(0.6), 0.08)
    put(b["lidOpen"] + 0.55, click(500, dur=0.06), 0.08)
    for i in range(14):
        put(b["descend"] + 0.4 + i * 0.22, click(260 + rnd.random() * 80, dur=0.05), 0.06)
    put(b["lidClose"], scratch(0.6), 0.08)
    put(b["lidClose"] + 0.6, click(380, dur=0.08), 0.12)
    put(b["label"], pop(500, 800), 0.09)
    # the storm: riser, roaring wind, debris ticks, door thumps
    put(b["label"] + 0.3, riser(b["storm"] - b["label"] - 0.3, f0=200, f1=2200), 0.06)
    t = b["storm"]
    while t < b["calm"]:
        put(t, whoosh(0.9, 250, 1100, peak=0.5, q=0.45), 0.09, rnd.uniform(-0.6, 0.6))
        put(t + 0.35, whoosh(0.8, 900, 300, peak=0.4, q=0.5), 0.07, rnd.uniform(-0.6, 0.6))
        if rnd.random() < 0.6:
            put(t + rnd.random() * 0.4, click(900 + rnd.random() * 1500, dur=0.03), 0.04, rnd.uniform(-0.8, 0.8))
        if rnd.random() < 0.25:
            put(t + 0.1, click(160, dur=0.1), 0.08)
        t += 0.45
    # soft snores
    t = b["zzz"]
    while t < b["calm"]:
        put(t, whoosh(0.9, 180, 320, peak=0.6, q=0.8), 0.03)
        t += 1.6
    # morning: birds, the lid, steps up
    for i in range(10):
        t0 = b["calm"] + 0.3 + rnd.random() * 4.5
        put(t0, blip(2400 + rnd.random() * 900, dur=0.08, tau=0.02), 0.025, rnd.uniform(-0.7, 0.7))
        put(t0 + 0.09, blip(2900 + rnd.random() * 700, dur=0.06, tau=0.02), 0.02, rnd.uniform(-0.7, 0.7))
    put(b["lidOpen2"], scratch(0.6), 0.08)
    for i in range(16):
        put(b["climb"] + 0.3 + i * 0.2, click(280 + rnd.random() * 80, dur=0.05), 0.06)
    put(b["lidClose2"], scratch(0.6), 0.08)
    put(b["lidClose2"] + 0.6, click(380, dur=0.08), 0.1)
    put(b["final"], chime([392.0, 493.88, 587.33, 783.99], dur=1.6, tau=0.6), 0.1)
