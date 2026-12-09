"""Sound for sims/hydrant ("In movies, this explodes. In real life, it doesn't."). No narration.

    python3 -m sfx sfx/cues/hydrant.py

A playful plucked bed in C, a movie-style roar and boom on the geyser, a car rolling in and a
metal clank on the hit, a descending whoosh into the cutaway with a pop per label, a rewind
sweep, ratchet clicks on the wrench, water rushing up, pops on each cap colour, then the roar again.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, scratch, whoosh

TIMELINE = "sims/hydrant/timeline.json"
OUT = "out/hydrant/sfx.wav"
TARGET_LUFS = -14.0

C = [65.41, 130.81, 164.81, 196.0, 261.63]
F = [87.31, 130.81, 174.61, 220.0, 261.63]
G = [98.0, 146.83, 196.0, 246.94, 293.66]
AM = [55.0, 110.0, 164.81, 220.0, 261.63]
ARP = {"C": [523.25, 659.25, 783.99, 659.25], "F": [523.25, 698.46, 880.0, 698.46], "G": [493.88, 587.33, 783.99, 587.33], "AM": [440.0, 523.25, 659.25, 523.25]}
BEAT = 60 / 112


def roar(put, rnd, t0, t1, gain):
    t = t0
    while t < t1:
        put(t, whoosh(0.5, 900, 2600, peak=0.5, q=0.5), gain, rnd.uniform(-0.4, 0.4))
        put(t + 0.12, whoosh(0.45, 2400, 700, peak=0.4, q=0.6), gain * 0.7, rnd.uniform(-0.4, 0.4))
        t += 0.2


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(7)
    sections = [(0, AM, None), (b["real"], C, "C"), (b["cut"], F, "F"), (b["rewind"], G, "G"), (b["colors"], C, "C"), (b["warm"], AM, None)]
    vol = envelope([(0, 0.6), (b["real"], 1.0), (b["warm"] - 0.2, 1.0), (b["warm"], 0.6), (dur - 0.3, 0.6), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(t, ch) for t, ch, _ in sections], volume=vol, detune=0.5, tremolo=0.2), gain=0.03)
    for si, (t0, ch, kk) in enumerate(sections):
        t1 = sections[si + 1][0] if si + 1 < len(sections) else dur
        if kk is None:
            continue
        k, t = 0, t0
        while t < t1 - 0.05:
            put(t, blip(ARP[kk][k % 4], dur=0.2, tau=0.05), 0.03 if k % 2 else 0.04, -0.25 if k % 2 else 0.25)
            if k % 4 == 0:
                put(t, blip(ch[0] * 2, dur=0.3, tau=0.1), 0.06)
            k += 1
            t += BEAT / 2
    # the movie geyser
    put(0.0, impact(1.0), 0.16)
    roar(put, rnd, 0.0, b["real"] - 0.1, 0.07)
    # real life: a car rolls in, a clank, a few drops
    put(b["real"] - 0.1, whoosh(0.9, 300, 900, peak=0.85, q=0.6), 0.09)
    put(b["hit"], click(420, dur=0.07), 0.16)
    put(b["hit"], pop(900, 300, dur=0.18), 0.12)
    put(b["hit"] + 0.02, blip(1318.5, dur=0.5, tau=0.18), 0.05)
    for i in range(4):
        put(b["hit"] + 0.25 + i * 0.13, blip(1800 + rnd.random() * 600, dur=0.08, tau=0.02), 0.025, rnd.uniform(-0.3, 0.3))
    # down into the cutaway, a pop per label
    put(b["cut"] - 0.1, whoosh(0.8, 2400, 300, peak=0.5), 0.09)
    for i, key in enumerate(["flange", "empty", "valve", "frost", "pressure"]):
        put(b[key], pop(500 + 90 * i, 800 + 90 * i), 0.09)
    # rewind, the cap, ratchet clicks, water rising and the stream
    put(b["rewind"], whoosh(0.8, 300, 2600, peak=0.8), 0.1)
    put(b["rewind"] + 0.1, scratch(0.5), 0.05)
    put(b["capoff"], pop(700, 1000), 0.08)
    t = b["open"] - 0.1
    while t < b["open"] + 0.9:
        put(t, click(2400, dur=0.03), 0.05)
        t += 0.11
    put(b["open"] + 0.4, whoosh(1.2, 200, 1400, peak=0.9, q=0.5), 0.08)
    roar(put, rnd, b["water"], b["colors"] - 0.15, 0.035)
    # cap colours
    for i, key in enumerate(["c1", "c2", "c3", "c4"]):
        put(b[key], pop(600 + 120 * i, 900 + 120 * i), 0.1)
        put(b[key], blip(ARP["C"][i % 3] * 2, dur=0.3, tau=0.1), 0.04)
    put(b["note"], click(1600), 0.04)
    # warm climate: clank, then the roar
    put(b["warm"] - 0.1, whoosh(0.7, 300, 900, peak=0.85, q=0.6), 0.08)
    put(b["hit2"], click(420, dur=0.07), 0.15)
    put(b["hit2"], pop(900, 300, dur=0.18), 0.1)
    put(b["spray"], chime([523.25, 659.25, 783.99, 1046.5], dur=1.6, tau=0.6), 0.05)
    roar(put, rnd, b["spray"], dur - 0.15, 0.065)
