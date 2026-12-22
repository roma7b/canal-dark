"""Sound for sims/rolling ("I'm rolling backward. At a red light.").

    python3 -m sfx sfx/cues/rolling.py

A low engine hum that belongs to the bus and leaves with it, a double stomp on the brake;
the wide shot goes quiet. Soft pops for the cards, sleepy notes for the inner ear, a chime for the tree, then the
rolling noise comes back up and hands over to frame 0 (loop).
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "sims/rolling/timeline.json"
OUT = "out/rolling/sfx.wav"
TARGET_LUFS = -14.0

AM = [55.0, 110.0, 164.81, 220.0, 261.63]
F = [43.65, 87.31, 174.61, 220.0, 261.63]
C = [65.41, 130.81, 196.0, 261.63, 329.63]


def score(mix, tl):
    b, dur = tl["beats"], tl["duration"]
    put = lambda t, x, g, pan=0.0: mix.put(t, x, g, -pan)  # the picture is mirrored, so are the pans
    rnd = random.Random(21)

    def hum(a, z, g0, g1=None, step=0.3):
        """Bus engine: overlapping low bands."""
        t = a
        while t < z:
            g = g0 + ((g1 if g1 is not None else g0) - g0) * (t - a) / max(0.01, z - a)
            put(t, whoosh(0.75, 95, 130, peak=0.5, q=1.6), g, rnd.uniform(-0.25, 0.25))
            put(t, whoosh(0.7, 300, 380, peak=0.5, q=0.8), g * 0.35, rnd.uniform(-0.5, 0.5))
            t += step

    vol = envelope([(0, 0.8), (b["never"], 0.6), (b["eyes"], 0.8), (b["fix"], 0.8), (dur, 0.8)])
    mix.put_stereo(0, *pad(dur, [(0, AM), (b["never"], F), (b["eyes"], AM), (b["ear"], F), (b["fix"], C), (b["wait"], AM)], volume=vol, detune=0.4, tremolo=0.2), gain=0.035)
    hum(0, b["slam"] - 0.3, 0.13)
    hum(b["still"], b["never"] - 0.2, 0.15)
    hum(b["never"], b["eyes"] - 0.6, 0.15, 0.02)
    hum(b["eyes"], b["fix"] - 0.4, 0.045)
    hum(b["fix"], b["thing"] + 0.2, 0.1, 0.02)
    # brake
    put(b["slam"] - 0.05, whoosh(0.6, 300, 1300, peak=0.85), 0.07)
    for t, g in ((b["stomp"], 0.19), (b["stomp"] + 0.24, 0.14)):
        put(t, impact(0.45), g)
        put(t, click(420, dur=0.06), g * 0.8)
    put(b["still"], whoosh(0.4, 500, 1600, peak=0.3), 0.08)
    # reveal
    put(b["never"] - 0.05, whoosh(1.2, 1800, 260, peak=0.35, q=0.8), 0.11)
    put(b["never"] + 0.75, pop(520, 820), 0.07)
    put(b["bus"] + 0.05, pop(420, 640), 0.07, 0.4)
    # head
    put(b["eyes"] - 0.05, whoosh(0.4, 400, 1500, peak=0.6), 0.07)
    put(b["eyes"] + 0.35, pop(560, 880), 0.075, 0.4)
    put(b["brain"], pop(260, 620, dur=0.2), 0.05)
    for i in range(6):
        put(b["brain"] + 0.3 + i * 0.22, blip(740 + 60 * (i % 2), dur=0.08, tau=0.03), 0.028)
    put(b["ear"] - 0.06, whoosh(0.35, 500, 1500, peak=0.6), 0.06, -0.3)
    put(b["ear"] + 0.1, pop(480, 380, dur=0.2), 0.08, -0.4)
    for i, f in enumerate((440.0, 392.0, 349.23)):
        put(b["nothing"] + 0.35 + i * 0.3, blip(f, dur=0.5, tau=0.18), 0.045, -0.4)
    put(b["changes"] + 0.5, pop(420, 520), 0.05, -0.3)
    put(b["won"] + 0.02, chime([659.25, 880.0], dur=0.9, tau=0.3), 0.05, 0.3)
    put(b["vection"] + 0.35, chime([440.0, 659.25, 880.0], dur=1.2, tau=0.45), 0.05)
    # tree
    put(b["fix"] - 0.05, whoosh(0.4, 400, 1500, peak=0.6), 0.07)
    put(b["thing"] + 0.1, chime([523.25, 659.25, 783.99], dur=1.2, tau=0.45), 0.05)
    put(b["tree"], pop(520, 880), 0.07, -0.2)
    put(b["wait"] - 0.02, pop(820, 300, dur=0.24), 0.1)
    hum(b["roll"] + 0.2, dur - 0.35, 0.03, 0.13)
    put(b["why"], riser(dur - 0.6 - b["why"], 180, 1500), 0.045)
    put(dur - 0.95, whoosh(0.8, 240, 700, peak=0.6, q=0.8), 0.1, -0.4)
