"""Sound for sims/petrov (the officer who didn't believe the computer), keyed to the narration.

    python3 -m sfx sfx/cues/petrov.py

Same recipe as franklin.py in E minor, resolving to G major at the end: a low hum in the
bunker, a siren that pulses while the alarm is on, a pop per missile on the screen, a
phone pick-up, a clock in the quiet before "was he right?", a long riser through the
23 minutes, one impact on "Nothing hit", and a soft chime on the last word.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, scratch, whoosh

TIMELINE = "sims/petrov/timeline.json"
OUT = "out/petrov/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/petrov/narracao-fit-words.json", encoding="utf-8"))
LINES = {}
for w in WORDS:
    LINES.setdefault(w["line"], []).append(w)


def norm(s):
    return "".join(c for c in unicodedata.normalize("NFD", s.lower()) if c.isalnum() and c.isascii())


def W(n, p, k=0):
    p = norm(p)
    return [w["a"] for w in LINES[n] if norm(w["w"]).startswith(p)][k]


def L(n):
    return LINES[n][0]["a"], LINES[n][-1]["b"]


EM = [82.41, 123.47, 164.81, 196.0, 246.94]
C = [65.41, 130.81, 164.81, 196.0, 261.63]
AM = [55.0, 110.0, 164.81, 220.0, 261.63]
B7 = [61.74, 123.47, 185.0, 220.0, 311.13]
G = [98.0, 146.83, 196.0, 246.94, 293.66]
D = [73.42, 146.83, 185.0, 220.0, 293.66]
ARP = {"EM": [329.63, 392.0, 493.88, 392.0], "C": [329.63, 392.0, 523.25, 392.0], "AM": [329.63, 440.0, 523.25, 440.0],
       "B7": [311.13, 369.99, 440.0, 369.99], "G": [392.0, 493.88, 587.33, 493.88], "D": [369.99, 440.0, 587.33, 440.0]}
BEAT = 60 / 96


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(19)
    a_on, a_off = W(3, "alarm"), W(11, "nothing")

    sections = [(0, EM, "EM"), (L(1)[0], EM, "EM"), (L(2)[0], C, "C"), (L(3)[0], AM, "AM"), (L(4)[0], B7, "B7"), (L(5)[0], EM, "EM"),
                (L(7)[0], C, "C"), (L(8)[0], AM, "AM"), (L(9)[0], B7, None), (L(11)[0], B7, None), (a_off, G, "G"), (L(12)[0], C, "C"),
                (L(13)[0], G, "G")]
    q0 = L(10)[0]
    vol = envelope([(0, 0.8), (0.5, 1), (L(9)[0], 1), (L(9)[0] + 0.3, 0.45), (a_off, 0.45), (a_off + 0.4, 1), (dur - 0.6, 1.1), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(t, ch) for t, ch, _ in sections], volume=vol, detune=0.5, tremolo=0.2), gain=0.03)
    for si, (t0, ch, kk) in enumerate(sections):
        t1 = sections[si + 1][0] if si + 1 < len(sections) else dur - 0.3
        if kk is None:
            continue
        k, t = 0, t0
        while t < t1 - 0.05:
            put(t, blip(ARP[kk][k % 4], dur=0.22, tau=0.06), 0.032 if k % 2 else 0.042, -0.25 if k % 2 else 0.25)
            if k % 4 == 0:
                put(t, blip(ch[0] * 2, dur=0.35, tau=0.12), 0.07)
            k += 1
            t += BEAT / 2

    # ---- cuts
    for t0 in (L(1)[0], W(1, "satellites") - 0.6, L(2)[0], L(3)[0], L(5)[0], L(7)[0], L(8)[0], L(11)[0], W(11, "satellites") - 0.25, L(12)[0], L(13)[0]):
        put(t0 - 0.15, whoosh(0.3, 2200, 500, peak=0.45), 0.08, rnd.uniform(-0.3, 0.3))

    # ---- the siren: a two-tone pulse in the hook and while the alarm is on
    def siren(a, b, g):
        t = a
        i = 0
        while t < b:
            put(t, blip(660.0 if i % 2 == 0 else 520.0, dur=0.36, tau=0.25), g, -0.3 if i % 2 else 0.3)
            t += 0.35
            i += 1
    siren(0, W(0, "decided"), 0.035)
    siren(a_on, W(5, "orders"), 0.04)
    siren(W(5, "orders"), L(9)[0], 0.018)
    put(W(0, "launched"), pop(400, 800), 0.1)
    put(W(0, "believe"), blip(164.81, dur=0.5, tau=0.2), 0.08)

    # ---- the quiet night, the satellite, the newspaper
    put(W(1, "satellites") - 0.3, whoosh(1.2, 400, 1400, peak=0.5, q=0.5), 0.05)
    put(W(2, "weeks") - 0.15, scratch(0.3), 0.09)

    # ---- the alarm, the screen, one missile, then five
    put(a_on, blip(880.0, dur=0.5, tau=0.25), 0.1)
    put(W(3, "launch"), pop(300, 700, dur=0.2), 0.13)
    put(W(4, "one"), pop(500, 900), 0.11)
    put(W(4, "another"), pop(560, 1000), 0.11)
    for i in range(3):
        put(W(4, "five") + i * 0.09, pop(620 + 60 * i, 1100 + 80 * i), 0.1)
    put(W(5, "strike"), blip(55.0, dur=0.7, tau=0.3), 0.18)

    # ---- the doubt, the radar, the phone
    put(W(7, "radars"), click(1600, dur=0.05), 0.08)
    put(W(8, "phone") - 0.05, click(500, dur=0.06), 0.12)
    put(W(8, "phone"), scratch(0.15), 0.07)
    put(W(8, "false"), blip(196.0, dur=0.4, tau=0.15), 0.08)

    # ---- the wait: a clock, a riser through the 23 minutes, the impact on "Nothing"
    t = L(9)[0] + 0.3
    while t < W(11, "nothing") - 0.1:
        put(t, click(1100, dur=0.04), 0.09 if t >= q0 else 0.05)
        t += 0.5
    t_r = W(10, "right")
    put(t_r, riser(a_off - t_r, f0=200, f1=3000), 0.1)
    put(a_off, impact(1.2), 0.32)
    put(a_off + 0.05, chime([392.0, 493.88, 587.33], dur=1.2, tau=0.5), 0.09)
    put(W(11, "sunlight"), chime([587.33, 739.99, 880.0], dur=1.0, tau=0.35), 0.07)

    # ---- no medal, the secret folder, the end
    put(W(12, "medal"), blip(146.83, dur=0.4, tau=0.15), 0.07)
    put(W(12, "secret"), blip(98.0, dur=0.25, tau=0.06), 0.2)
    put(W(12, "secret"), click(500, dur=0.06), 0.12)
    put(W(13, "hero"), chime([392.0, 493.88, 587.33, 783.99], dur=1.8, tau=0.7), 0.12)
