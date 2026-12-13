"""Sound for sims/heist ("Three heist movie lies.").

    python3 -m sfx sfx/cues/heist.py

Sneaky plucks under each movie version, a laser hum that cuts out, an alarm when the thief walks into
the invisible beam, the vault wheel rattling against the time lock, clock ticks, a computer "enhance"
blip, and a deflated tone on "bigger pixels". A whoosh at each new item of the list.
"""
import random

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, whoosh

TIMELINE = "sims/heist/timeline.json"
OUT = "out/heist/sfx.wav"
TARGET_LUFS = -14.0

DM = [73.42, 146.83, 174.61, 220.0, 293.66]
AM = [55.0, 110.0, 164.81, 220.0, 261.63]


def sneak(mix, a, b):
    t = a
    i = 0
    while t < b - 0.1:
        mix.put(t, blip([293.66, 349.23, 440.0, 415.3][i % 4], dur=0.1), 0.045)
        t += 0.28
        i += 1


def score(mix, tl):
    b = tl["beats"]
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(3)
    mix.put_stereo(0, *pad(dur, [(0, DM), (b["two"], AM), (b["three"], DM)], volume=envelope([(0, 0.8), (dur - 0.3, 0.8), (dur, 0)]), detune=0.4, tremolo=0.2), gain=0.035)
    sneak(mix, 0.0, b["real"])
    sneak(mix, b["two"], b["bank"])
    sneak(mix, b["three"], b["camera"])
    for k in ("one", "two", "three"):
        put(b[k] - 0.05, whoosh(0.4, 400, 2400, peak=0.6), 0.08)
    put(0.0, impact(0.6), 0.1)
    # laser hum, cut at "real"
    t = 0.0
    while t < b["real"]:
        put(t, blip(110, dur=0.21), 0.02)
        t += 0.2
    put(b["real"], pop(900, 200, dur=0.2), 0.07)
    alarm = b["cant"] + 0.65
    t = alarm
    while t < b["two"] - 0.15:
        put(t, blip(1480, dur=0.18), 0.05)
        put(t + 0.2, blip(1175, dur=0.18), 0.05)
        t += 0.4
    put(b["bank"], pop(500, 800), 0.07)
    t = b["bank"]
    while t < b["three"] - 0.2:
        put(t, click(2400, dur=0.02), 0.03)
        t += 0.5
    t = b["even"]
    while t < b["wont"] + 0.4:
        put(t, click(260 + rnd.random() * 80, dur=0.06), 0.09, 0.2)
        t += 0.22
    put(b["wont"], impact(0.5), 0.1)
    put(b["enhance"], blip(1760, dur=0.08), 0.06)
    put(b["enhance"] + 0.12, blip(2349, dur=0.12), 0.06)
    put(b["enhance"] + 0.35, chime([880.0, 1108.73, 1318.51], dur=1.0, tau=0.4), 0.05)
    put(b["camera"], pop(300, 120, dur=0.25), 0.08)
    put(b["bigger"], blip(1760, dur=0.08), 0.05)
    for i, f in enumerate((392.0, 369.99, 349.23)):
        put(b["bigger"] + 0.8 + i * 0.3, blip(f, dur=0.28 if i < 2 else 0.7), 0.05)
