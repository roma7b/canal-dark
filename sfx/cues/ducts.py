"""Sound for sims/ducts ("In movies, the hero always escapes through the air ducts.").

    python3 -m sfx sfx/cues/ducts.py

Sly movie glide, a comic boing when the head hits the tiny duct, metal creaks under the crawl, four
sheet-metal BONGs in the pause, the crash onto the desk and a sad trombone-ish fall at the end.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, whoosh

TIMELINE = "sims/ducts/timeline.json"
OUT = "out/ducts/sfx.wav"
TARGET_LUFS = -14.0

DM = [73.42, 146.83, 174.61, 220.0, 293.66]
GM = [98.0, 146.83, 196.0, 233.08, 293.66]


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(9)
    vol = envelope([(0, 0.7), (b["real"], 0.6), (b["sounds"], 0.9), (b["bang"] - 0.05, 0.0), (b["ends"], 0.0), (b["land"], 0.7), (dur - 0.3, 0.7), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(0, DM), (b["office"], GM)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)
    # movie: sneaky plucks
    t = 0.0
    for i in range(8):
        put(t, blip([293.66, 349.23, 440.0, 349.23][i % 4], dur=0.12), 0.05)
        t += 0.33
    put(b["real"], pop(300, 120, dur=0.25), 0.1)
    put(b["six"], pop(500, 800), 0.07)
    put(b["thin"], pop(500, 800), 0.07)
    put(b["straps"], pop(500, 800), 0.07)
    # crawl creaks
    t = b["air"] + 0.2
    while t < b["bang"] - 0.2:
        put(t, click(180 + rnd.random() * 120, dur=0.06), 0.06, rnd.uniform(-0.4, 0.4))
        t += rnd.uniform(0.35, 0.6)
    # the bongs
    for i, d in enumerate((0, 0.5, 1.0, 1.45)):
        f = [196.0, 207.65, 185.0, 233.08][i]
        put(b["bang"] + d, impact(0.5), 0.16)
        put(b["bang"] + d, chime([f, f * 2.41, f * 3.77], dur=0.9, tau=0.35), 0.12, [-0.4, 0.4, -0.2, 0.3][i])
    put(b["crash"], impact(1.2), 0.18)
    put(b["crash"], whoosh(0.5, 400, 1600, peak=0.6), 0.1)
    put(b["crash"] + 0.1, chime([180.0, 433.0, 679.0], dur=0.8, tau=0.3), 0.1)
    put(b["land"], impact(0.9), 0.2)
    put(b["land"] + 0.15, pop(700, 300, dur=0.15), 0.07)
    put(b["land"] + 0.55, blip(880, dur=0.08), 0.04)
    for i, f in enumerate((392.0, 369.99, 349.23, 329.63)):
        put(b["land"] + 0.9 + i * 0.32, blip(f, dur=0.3 if i < 3 else 0.8), 0.06)
