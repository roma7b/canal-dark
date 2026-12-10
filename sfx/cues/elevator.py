"""Sound for sims/elevator ("In movies, this elevator falls. In real life, it grabs the rails.").

    python3 -m sfx sfx/cues/elevator.py

Same family as the hydrant: a movie roar and scraping sparks on the myth, a cable snap and a
brake screech that stops dead, a pop per label over a machine hum, the axe and a gasp turning
into cheers for Otis, and a quiet, low ending for 1945 with a bright note on "survived".
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, scratch, whoosh

TIMELINE = "sims/elevator/timeline.json"
OUT = "out/elevator/sfx.wav"
TARGET_LUFS = -14.0

AM = [55.0, 110.0, 164.81, 220.0, 261.63]
C = [65.41, 130.81, 164.81, 196.0, 261.63]
F = [87.31, 130.81, 174.61, 220.0, 261.63]
G = [98.0, 146.83, 196.0, 246.94, 293.66]
EM = [82.41, 123.47, 164.81, 196.0, 246.94]
ARP = {"C": [523.25, 659.25, 783.99, 659.25], "F": [523.25, 698.46, 880.0, 698.46], "G": [493.88, 587.33, 783.99, 587.33]}
BEAT = 60 / 112


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(11)
    sections = [(0, AM, None), (b["real"], C, "C"), (b["how"], F, "F"), (b["otis"], G, "G"), (b["y1945"], EM, None)]
    vol = envelope([(0, 0.6), (b["real"], 1.0), (b["y1945"], 1.0), (b["y1945"] + 0.4, 0.7), (dur - 0.3, 0.7), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(t, ch) for t, ch, _ in sections], volume=vol, detune=0.5, tremolo=0.2), gain=0.032)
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
    # the movie fall: roar, scraping sparks
    put(0.0, impact(1.0), 0.15)
    t = 0.0
    while t < b["real"] - 0.1:
        put(t, whoosh(0.4, 400, 2600, peak=0.6, q=0.5), 0.07, rnd.uniform(-0.4, 0.4))
        put(t + 0.05, scratch(0.2), 0.05)
        t += 0.18
    # real life: snap, short drop, brake screech, clunk
    put(b["snap"], click(900, dur=0.05), 0.14)
    put(b["snap"] + 0.02, pop(1200, 300, dur=0.2), 0.1)
    put(b["snap"] + 0.05, whoosh(0.3, 300, 1200, peak=0.9), 0.08)
    for i in range(6):
        put(b["catch"] - 0.12 + i * 0.03, blip(2400 - i * 120, dur=0.1, tau=0.03), 0.04, rnd.uniform(-0.3, 0.3))
    put(b["catch"] - 0.1, scratch(0.35), 0.09)
    put(b["catch"] + 0.05, click(220, dur=0.1), 0.16)
    # the machine: a hum and a pop per label
    t = b["how"]
    while t < b["otis"] - 0.2:
        put(t, blip(110.0, dur=0.5, tau=0.25), 0.03)
        t += 0.5
    for i, key in enumerate(["cables", "governor", "safeties", "buffer"]):
        put(b[key] + (0.35 if key == "buffer" else 0), pop(500 + 100 * i, 800 + 100 * i), 0.09)
    put(b["safeties"] + 0.4, click(500, dur=0.06), 0.08)
    # Otis: crowd murmur, the axe, a gasp, cheers
    for i in range(40):
        put(b["otis"] + rnd.random() * (b["cut"] - b["otis"]), click(500 + rnd.random() * 500, dur=0.03), 0.015, rnd.uniform(-0.8, 0.8))
    put(b["cut"] - 0.05, click(320, dur=0.08), 0.15)
    put(b["cut"] + 0.12, click(260, dur=0.1), 0.12)
    put(b["cut"] + 0.15, whoosh(0.4, 1800, 600, peak=0.3), 0.06)
    for i in range(30):
        put(b["otis3"] + rnd.random() * 1.6, blip(900 + rnd.random() * 1200, dur=0.07, tau=0.02), 0.025, rnd.uniform(-0.8, 0.8))
    put(b["otis3"], chime([392.0, 493.88, 587.33, 783.99], dur=1.4, tau=0.5), 0.07)
    # 1945: low and quiet, a fall, a thud, one bright note
    put(b["fall45"], whoosh(0.9, 2200, 300, peak=0.7), 0.07)
    put(b["fall45"] + 0.9, click(140, dur=0.12), 0.1)
    put(b["survived"], chime([659.25, 783.99, 987.77, 1318.51], dur=2.2, tau=0.9), 0.08)
