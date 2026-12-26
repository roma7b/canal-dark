"""Sound for sims/crash ("Hollywood lied to you about car crashes.").

    python3 -m sfx sfx/cues/crash.py

Two big movie booms, then real life: almost silence, a hiss of steam, two crickets and a hubcap that rolls and falls. A
scrape for the drag, a crack and a low tone for the neck, dry ticks for the cards, a far siren. The last boom starts half a
second before the end and its tail is what frame 0 opens on (loop).
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "sims/crash/timeline.json"
OUT = "out/crash/sfx.wav"
TARGET_LUFS = -14.0

DM = [36.71, 73.42, 146.83, 220.0, 293.66]
AM = [55.0, 110.0, 164.81, 220.0, 261.63]
F = [43.65, 87.31, 174.61, 261.63, 349.23]


def score(mix, tl):
    b, dur = tl["beats"], tl["duration"]
    put = lambda t, x, g, pan=0.0: mix.put(t, x, g, -pan)  # the picture is mirrored, so are the pans
    rnd = random.Random(17)

    def boom(t, g, tail=1.6):
        put(t, impact(1.3), 0.2 * g)
        put(t + 0.02, impact(0.8), 0.12 * g, 0.2)
        put(t, whoosh(tail, 1400, 160, peak=0.06, q=0.4), 0.2 * g)
        for i in range(12):
            put(t + 0.1 + rnd.random() * tail * 0.7, click(400 + rnd.random() * 1500, dur=0.04), 0.045 * g, rnd.uniform(-0.6, 0.6))

    vol = envelope([(0, 0.9), (b["real"] - 0.1, 0.9), (b["real"], 0.12), (b["people"], 0.2), (b["neck"], 0.9), (b["unless"], 0.7), (b["walk"], 0.9), (dur, 0.9)])
    mix.put_stereo(0, *pad(dur, [(0, DM), (b["neck"], AM), (b["call"], F), (b["walk"], DM)], volume=vol, detune=0.4, tremolo=0.2), gain=0.04)
    # tail of the boom that ended the reel
    put(0.0, whoosh(1.2, 900, 140, peak=0.02, q=0.4), 0.13)
    put(0.0, impact(0.9), 0.07)
    boom(b["explodes"], 1.0)
    # real life
    put(b["real"] - 0.03, click(300, dur=0.05), 0.06)
    put(b["real"] + 0.1, whoosh(2.3, 5200, 4200, peak=0.3, q=0.5), 0.028, 0.5)
    for k in (0.95, 1.95):
        for i in range(3):
            put(b["real"] + k + i * 0.07, blip(4300, dur=0.05, tau=0.02), 0.03, -0.6)
    for i in range(9):
        put(b["real"] + 0.35 + i * 0.13, click(900 + 60 * (i % 2), dur=0.03), 0.028, 0.6 - 0.09 * i)
    for i in range(7):
        put(b["real"] + 1.78 + 0.16 * (1 - 0.86 ** i) * 5, blip(1250 - 20 * i, dur=0.12, tau=0.04), 0.05 * 0.86 ** i, 0.1)
    # drag
    put(b["people"] - 0.05, whoosh(0.35, 400, 1400, peak=0.6), 0.06)
    t = b["people"] + 0.15
    while t < b["neck"] - 0.25:
        put(t, whoosh(0.3, 200, 330, peak=0.4, q=0.8), 0.07, 0.1)
        t += 0.42
    put(b["neck"] + 0.03, pop(420, 700), 0.028, 0.4)
    put(b["para"] - 0.02, click(1500, dur=0.05), 0.15, 0.2)
    put(b["para"], impact(0.5), 0.12)
    put(b["para"] + 0.03, blip(98, dur=0.9, tau=0.35), 0.1)
    # dangers
    for k, f in (("fire", 420), ("water", 500), ("traffic", 590)):
        put(b[k] - 0.02, pop(f, f * 1.55), 0.07)
    for i in range(3):
        put(b["leave"] + 0.06 * i, click(520 - 60 * i, dur=0.05), 0.08, 0.3 - 0.3 * i)
    put(b["leave"] + 0.2, chime([523.25, 698.46], dur=0.9, tau=0.3), 0.035)
    # three steps
    for i, f in enumerate((941, 697, 697)):
        put(b["call"] + 0.12 + i * 0.17, blip(f, dur=0.11, tau=0.06), 0.04, -0.4)
        put(b["call"] + 0.12 + i * 0.17, blip(1336 if i == 0 else 1209, dur=0.11, tau=0.06), 0.03, -0.4)
    put(b["hold"], pop(480, 820), 0.06)
    t, k = b["stay"] + 0.25, 0
    while t < b["walk"] - 0.25:
        put(t, blip(740 if k % 2 else 587, dur=0.32, tau=0.2), 0.02 + 0.004 * k, -0.7)
        t += 0.29
        k += 1
    # back to the movie
    put(b["walk"] - 0.3, whoosh(0.45, 300, 1200, peak=0.6), 0.06)
    put(b["walk"] + 0.72, click(2100, dur=0.04), 0.08, -0.2)
    put(b["walk"] + 0.9, riser(b["boom"] - b["walk"] - 0.9, 160, 1400), 0.05)
    put(b["boom"], impact(1.2), 0.2)
    put(b["boom"], whoosh(dur - b["boom"], 1400, 500, peak=0.1, q=0.4), 0.2)
