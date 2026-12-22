"""Sound for sims/hammer ("I'm in a sinking car. Again.").

    python3 -m sfx sfx/cues/hammer.py

Water and bubbles under the lake shots, a hard knock and a cartoon bonk for the hammer, glass sheets sliding apart, six
rising pops for the six tools and one clunk when they all fail, a click and falling glass for the tempered window, a
muffled last shot. Bed and bubbles sit at the same level at both ends because the reel loops.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "sims/hammer/timeline.json"
OUT = "out/hammer/sfx.wav"
TARGET_LUFS = -14.0

DM = [73.42, 146.83, 174.61, 220.0, 293.66]
BB = [58.27, 116.54, 174.61, 233.08, 293.66]
F = [87.31, 174.61, 220.0, 261.63, 349.23]


def score(mix, tl):
    b, dur = tl["beats"], tl["duration"]
    put = lambda t, x, g, pan=0.0: mix.put(t, x, g, -pan)  # the picture is mirrored, so are the pans
    rnd = random.Random(7)

    def bubbles(a, z, g, step=0.17):
        t = a
        while t < z:
            f = rnd.uniform(300, 760)
            put(t, pop(f, f * rnd.uniform(1.5, 2.1), dur=0.07), g * rnd.uniform(0.5, 1), rnd.uniform(-0.6, 0.6))
            t += step * rnd.uniform(0.6, 1.6)

    def water(a, z, g):
        t = a
        while t < z:
            put(t, whoosh(0.9, 240, 520, peak=0.5, q=0.6), g, rnd.uniform(-0.4, 0.4))
            t += 0.45

    vol = envelope([(0, 0.8), (b["lam"], 0.75), (b["back"], 0.8), (b["lake"], 0.8), (dur, 0.8)])
    mix.put_stereo(0, *pad(dur, [(0, DM), (b["lam"], BB), (b["back"], F), (b["lake"], DM)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)
    water(0, b["back"] - 0.5, 0.05)
    bubbles(0.05, b["back"] - 0.2, 0.03, 0.26)
    # the hammer: wind-up, knock on glass, bonk
    put(b["hit"] - 0.3, whoosh(0.32, 400, 2200, peak=0.85), 0.11)
    put(b["hit"], impact(0.5), 0.17)
    put(b["hit"], blip(1450, dur=0.3, tau=0.07), 0.09)
    for i in range(9):
        put(b["hit"] + 0.02 + rnd.random() * 0.16, click(2300 + rnd.random() * 2200, dur=0.03), 0.05, rnd.uniform(0, 0.5))
    put(b["hit"] + 0.2, blip(196, dur=0.35, tau=0.12), 0.17)
    put(b["hit"] + 0.2, pop(720, 260, dur=0.2), 0.12)
    # glass, plastic, glass
    put(b["sheets"] - 0.45, whoosh(0.8, 500, 2600, peak=0.6), 0.08, -0.2)
    for t, f in ((b["sheets"], 1174.66), (b["sheets"] + 0.25, 1396.91), (b["plastic"], 880.0)):
        put(t, blip(f, dur=0.3, tau=0.09), 0.055)
    put(b["aaa"] - 0.32, whoosh(0.35, 2400, 600, peak=0.6), 0.07)
    # six tools, one failure
    for i in range(6):
        put(b["aaa"] + 0.35 + i * 0.13, pop(420 + i * 70, 760 + i * 110), 0.075, -0.5 + i * 0.2)
    put(b["failed"] - 0.35, riser(0.35, 300, 1800), 0.06)
    put(b["failed"], impact(0.6), 0.18)
    for i in range(12):
        put(b["failed"] + rnd.random() * 0.14, click(1500 + rnd.random() * 2600, dur=0.035), 0.055, rnd.uniform(-0.5, 0.5))
    for i in range(6):
        t = b["failed"] + 0.48 + rnd.random() * 0.22
        put(t, whoosh(0.3, 900, 300, peak=0.15, q=0.6), 0.07, rnd.uniform(-0.5, 0.5))
        put(t, pop(300, 640, dur=0.1), 0.05, rnd.uniform(-0.5, 0.5))
    # driveway: click, then the whole window comes down
    put(b["back"] - 0.1, whoosh(0.35, 500, 1800, peak=0.5), 0.07)
    put(b["shatter"] - 0.05, click(900, dur=0.06), 0.15)
    put(b["shatter"], impact(0.35), 0.1)
    put(b["shatter"], whoosh(0.5, 6500, 3200, peak=0.05, q=0.5), 0.12)
    for i in range(70):
        u = rnd.random() ** 1.6 * 0.95
        put(b["shatter"] + 0.02 + u, blip(rnd.uniform(2400, 6200), dur=0.09, tau=0.025), 0.034 * (1.1 - u), rnd.uniform(-0.6, 0.6))
    # the label
    put(b["how"], whoosh(0.7, 300, 1200, peak=0.6), 0.06)
    put(b["printed"] + 0.12, chime([587.33, 880.0], dur=0.9, tau=0.3), 0.05)
    put(b["printed"] + 0.37, pop(330, 260), 0.07, -0.3)
    put(b["corner"] + 0.47, pop(520, 880), 0.07, 0.3)
    put(b["drive"], chime([698.46, 880.0, 1046.5], dur=1.1, tau=0.4), 0.045)
    # back under water, then up again
    put(b["lake"] - 0.05, whoosh(0.7, 900, 120, peak=0.1, q=0.7), 0.16)
    put(b["lake"], impact(0.8), 0.07)
    bubbles(b["lake"] + 0.05, dur - 0.1, 0.05, 0.1)
    put(b["rise"], whoosh(dur - b["rise"], 160, 900, peak=0.85, q=0.7), 0.13)
