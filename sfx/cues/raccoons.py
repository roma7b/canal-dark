"""Sound for the AI reel "The raccoons have reviewed your Christmas lights". No narration.

    python3 -m sfx sfx/cues/raccoons.py

A music-box bed in G with sleigh-bell ticks, a game-show ding per score card, a sad trombone
(descending blips) under the 4.0, and a bright chord on the final score.
"""
import json
import random

from sfx.synth import blip, chime, click, envelope, pad, pop, whoosh

TIMELINE = "src/judges/timeline.json"
OUT = "out/raccoons/sfx.wav"
TARGET_LUFS = -14.0

G = [98.0, 146.83, 196.0, 246.94, 293.66]
C = [65.41, 130.81, 164.81, 196.0, 261.63]
D = [73.42, 146.83, 220.0, 293.66, 369.99]
EM = [82.41, 123.47, 164.81, 196.0, 246.94]
ARP = {"G": [783.99, 987.77, 1174.66, 987.77], "C": [783.99, 1046.5, 1318.51, 1046.5], "D": [739.99, 880.0, 1174.66, 880.0], "EM": [659.25, 783.99, 987.77, 783.99]}
BEAT = 60 / 96


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(12)
    s = tl["scores"]
    sections = [(0, G, "G"), (s[0]["t"], C, "C"), (s[1]["t"], D, "D"), (s[2]["t"], EM, "EM"), (tl["final"], G, "G")]
    vol = envelope([(0, 0.9), (s[2]["t"] - 0.1, 1.0), (s[2]["t"], 0.5), (tl["final"], 1.0), (dur - 0.4, 1.0), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(t, ch) for t, ch, _ in sections], volume=vol, detune=0.5, tremolo=0.2), gain=0.03)
    for si, (t0, ch, kk) in enumerate(sections):
        t1 = sections[si + 1][0] if si + 1 < len(sections) else dur - 0.2
        k, t = 0, t0
        while t < t1 - 0.05:
            put(t, blip(ARP[kk][k % 4], dur=0.28, tau=0.09), 0.035 if k % 2 else 0.045, -0.3 if k % 2 else 0.3)
            if k % 4 == 0:
                put(t, blip(ch[0] * 2, dur=0.4, tau=0.15), 0.06)
            k += 1
            t += BEAT / 2
    # sleigh-bell ticks
    t = 0.0
    while t < dur - 0.3:
        for k in range(3):
            put(t + k * 0.04, click(5200 + rnd.random() * 2400, dur=0.025), 0.018, rnd.uniform(-0.7, 0.7))
        t += BEAT
    put(0.0, whoosh(0.5, 600, 2400, peak=0.3), 0.06)
    put(tl["hookEnd"], whoosh(0.4, 2200, 600, peak=0.5), 0.05)
    for i, sc in enumerate(s):
        put(sc["t"], pop(600 + 100 * i, 1000 + 100 * i), 0.1)
        if sc["value"] != "4.0":
            put(sc["t"] + 0.02, chime([1046.5, 1318.51, 1567.98], dur=0.9, tau=0.35), 0.06)
        else:
            for j, f in enumerate([392.0, 369.99, 349.23, 329.63]):
                put(sc["t"] + 0.15 + j * 0.28, blip(f, dur=0.5 if j < 3 else 0.9, tau=0.2 if j < 3 else 0.4), 0.09)
    put(tl["final"], chime([392.0, 493.88, 587.33, 783.99, 987.77], dur=1.8, tau=0.7), 0.1)
