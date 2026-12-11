"""Sound for sims/planedoor ("In movies, someone opens this door in mid-flight."). Narrated.

    python3 -m sfx sfx/cues/planedoor.py

Series sound: a movie roar of rushing wind on the myth, a cabin hum and a handle that won't move,
a pop per label over a pressure hiss, four truck horns, then a sharp whoosh for the 2024 plug,
and a soft bright chord on "no one was seriously hurt".
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, scratch, whoosh

TIMELINE = "sims/planedoor/timeline.json"
OUT = "out/planedoor/sfx.wav"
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
    rnd = random.Random(17)
    sections = [(0, AM, None), (b["real"], C, "C"), (b["section"], F, "F"), (b["trucks"], G, "G"), (b["y2024"], EM, None)]
    vol = envelope([(0, 0.6), (b["real"], 1.0), (b["y2024"], 1.0), (b["y2024"] + 0.4, 0.7), (dur - 0.3, 0.7), (dur, 0)])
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
    # movie: roaring wind
    put(0.0, impact(1.0), 0.14)
    t = 0.0
    while t < b["real"] - 0.1:
        put(t, whoosh(0.5, 300, 2400, peak=0.5, q=0.45), 0.08, rnd.uniform(-0.5, 0.5))
        t += 0.2
    # real life: cabin hum, handle tugs that go nowhere
    t = b["real"]
    while t < b["section"]:
        put(t, blip(98.0, dur=0.6, tau=0.3), 0.03)
        t += 0.5
    for i in range(5):
        put(b["pull"] + 0.2 + i * 0.36, click(400 + rnd.random() * 60, dur=0.05), 0.08)
    # the section: a pop per label, a pressure hiss
    for i, key in enumerate(["plugs", "inward", "pressure", "lb"]):
        put(b[key], pop(500 + 100 * i, 800 + 100 * i), 0.09)
    put(b["inward"] + 0.1, whoosh(0.6, 600, 300, peak=0.5), 0.05)
    put(b["pressure"], whoosh(1.4, 2600, 3200, peak=0.3, q=0.4), 0.05)
    put(b["pressure"] + 0.4, click(300, dur=0.08), 0.1)
    # four trucks, four horns
    for i, key in enumerate(["t1", "t2", "t3", "t4"]):
        put(b[key], blip([392.0, 440.0, 493.88, 523.25][i], dur=0.22, tau=0.07), 0.08)
        put(b[key], pop(400 + 80 * i, 700 + 80 * i), 0.06)
    # 2024
    t = b["y2024"]
    while t < dur - 0.3:
        put(t, whoosh(1.2, 400, 700, peak=0.5, q=0.4), 0.03, rnd.uniform(-0.4, 0.4))
        t += 1.0
    put(b["blow"], click(700, dur=0.06), 0.14)
    put(b["blow"] + 0.02, whoosh(1.2, 3000, 300, peak=0.15), 0.1)
    put(b["bolts"], pop(500, 800), 0.06)
    put(b["hurt"], chime([659.25, 783.99, 987.77, 1318.51], dur=2.0, tau=0.8), 0.08)
