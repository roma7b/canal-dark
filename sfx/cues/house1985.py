"""Sound for the AI-illustration reel "1985. Your house had at least 5 of these." No narration.

    python3 -m sfx sfx/cues/house1985.py

A warm 80s synth-pad bed in D with a soft plucked arpeggio, a whoosh into each object and a sound
for it (phone trill, VCR beep, page flip, tape click, car-horn blip), then a counting pop per item.
"""
from sfx.synth import blip, chime, click, envelope, pad, pop, scratch, whoosh

TIMELINE = "src/house1985/timeline.json"
OUT = "out/house1985/sfx.wav"
TARGET_LUFS = -14.0

D = [73.42, 146.83, 220.0, 293.66, 369.99]
BM = [61.74, 123.47, 185.0, 246.94, 293.66]
G = [98.0, 146.83, 196.0, 246.94, 293.66]
A = [55.0, 110.0, 164.81, 220.0, 277.18]
ARP = [[587.33, 739.99, 880.0, 739.99], [493.88, 587.33, 739.99, 587.33], [587.33, 783.99, 987.77, 783.99], [554.37, 659.25, 880.0, 659.25]]
BEAT = 60 / 100


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    its = tl["items"]
    chords = [(0, D), (its[1]["t"], BM), (its[2]["t"], G), (its[3]["t"], A), (its[4]["t"], D), (tl["count"], G), (tl["ask"], D)]
    vol = envelope([(0, 0.9), (1.0, 1.0), (dur - 0.4, 1.0), (dur, 0)])
    mix.put_stereo(0, *pad(dur, chords, volume=vol, detune=0.7, tremolo=0.25), gain=0.04)
    k, t = 0, 0.0
    while t < dur - 0.2:
        ch = sum(1 for c in chords if c[0] <= t) - 1
        put(t, blip(ARP[ch % 4][k % 4], dur=0.25, tau=0.08), 0.03 if k % 2 else 0.04, -0.3 if k % 2 else 0.3)
        k += 1
        t += BEAT / 2
    for i, it in enumerate(its):
        t0 = it["t"]
        put(t0, whoosh(0.55, 500, 2200, peak=0.7), 0.07)
        put(t0 + 0.45, pop(500 + 80 * i, 800 + 80 * i), 0.08)
        s = t0 + 0.7
        if it["id"] == "phone":
            for r in range(2):
                for j in range(8):
                    put(s + r * 0.6 + j * 0.035, blip(1320 if j % 2 else 1560, dur=0.04, tau=0.015), 0.035)
        elif it["id"] == "vcr":
            for j in range(3):
                put(s + j * 0.5, blip(2093.0, dur=0.12, tau=0.03), 0.03)
        elif it["id"] == "books":
            put(s, scratch(0.25), 0.06)
            put(s + 0.3, scratch(0.2), 0.05)
        elif it["id"] == "boom":
            put(s, click(900, dur=0.05), 0.08)
            put(s + 0.12, click(700, dur=0.05), 0.06)
        elif it["id"] == "wagon":
            put(s, blip(392.0, dur=0.18, tau=0.06), 0.07)
            put(s + 0.22, blip(392.0, dur=0.3, tau=0.1), 0.07)
    for i in range(5):
        put(tl["count"] + 0.35 + i * 0.42, pop(600 + 120 * i, 900 + 120 * i), 0.09)
    put(tl["ask"], chime([587.33, 739.99, 880.0, 1174.66], dur=1.6, tau=0.6), 0.08)
