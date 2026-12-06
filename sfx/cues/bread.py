"""Sound for shorts3d bread (sliced bread, invented then banned in 1943), keyed to the narration word timings.

    python3 -m sfx sfx/cues/bread.py

Plucked bed that swaps between D minor (the ban, the fire, the war) and F major (the invention, the first yes,
the boom, the ban lifted). A whoosh on every cut, the one impact on the first "banned", slicer clicks while a loaf
goes through, crackle under the fire, a pencil scratch on the letter, a riser into the last word and a chime on it.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, scratch, whoosh

TIMELINE = "shorts3d/stories/bread/timeline.json"
OUT = "out/bread/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("shorts3d/stories/bread/narracao-fit-words.json", encoding="utf-8"))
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


F = [87.31, 174.61, 220.0, 261.63, 349.23]
BB = [58.27, 116.54, 174.61, 233.08, 293.66]
C = [65.41, 130.81, 196.0, 261.63, 329.63]
DM = [73.42, 146.83, 174.61, 220.0, 293.66]
GM = [98.0, 146.83, 196.0, 233.08, 293.66]
A = [55.0, 110.0, 164.81, 220.0, 277.18]
CH = {"F": F, "BB": BB, "C": C, "DM": DM, "GM": GM, "A": A}
ARP = {"F": [349.23, 440.0, 523.25, 440.0], "BB": [293.66, 349.23, 466.16, 349.23], "C": [329.63, 392.0, 523.25, 392.0],
       "DM": [293.66, 349.23, 440.0, 349.23], "GM": [293.66, 392.0, 466.16, 392.0], "A": [277.18, 329.63, 440.0, 329.63]}
BEAT = 60 / 110


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(7)
    MINOR, MAJOR = ["DM", "BB", "GM", "A"], ["F", "BB", "C", "F"]
    secs = [(0.0, MINOR), (L(1)[0] - 0.15, MAJOR), (L(3)[0] - 0.15, MINOR), (L(5)[0] - 0.15, MAJOR), (L(7)[0] - 0.15, MINOR), (L(9)[0] - 0.15, MAJOR)]
    chords = []
    for si, (t0, prog) in enumerate(secs):
        t1 = secs[si + 1][0] if si + 1 < len(secs) else dur
        t, i = t0, 0
        while t < t1:
            chords.append((t, prog[i % 4]))
            t += 4 * BEAT
            i += 1
    chord_at = lambda t: [k for t0, k in chords if t0 <= t][-1]
    vol = envelope([(0, 0.8), (0.5, 1), (dur - 0.6, 1.1), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(t0, CH[k]) for t0, k in chords], volume=vol, detune=0.5, tremolo=0.2), gain=0.028)
    k, t = 0, 0.0
    while t < dur - 0.3:
        key = chord_at(t)
        minor = key in ("DM", "GM", "A")
        put(t, blip(ARP[key][k % 4] * (2 if k % 8 >= 6 and not minor else 1), dur=0.2, tau=0.05), 0.035 if k % 2 else 0.045, -0.25 if k % 2 else 0.25)
        if k % 2 == 0:
            put(t, blip(CH[key][0] * 2, dur=0.3, tau=0.1), 0.06 if k % 4 == 0 else 0.035)
        k += 1
        t += BEAT / 2

    # a whoosh on every cut
    for n in range(1, 10):
        put(L(n)[0] - 0.35, whoosh(0.8, 400, 2600, peak=0.6), 0.07, rnd.uniform(-0.2, 0.2))
    # the hook: BANNED slams onto the loaf
    put(W(0, 'banned'), impact(1.2), 0.24)
    put(W(0, 'banned'), pop(380, 820, dur=0.16), 0.12)
    # a jeweler: a sparkle
    for i, f in enumerate([1396.91, 1760.0, 2093.0]):
        put(W(1, 'jeweler') + i * 0.07, blip(f, dur=0.25, tau=0.08), 0.05, 0.3)
    # SOLD sign, then the slicer at work
    put(W(2, 'sold'), pop(420, 900, dur=0.16), 0.12)
    put(W(2, 'machine'), whoosh(0.6, 600, 2400, peak=0.4), 0.05)
    def slicing(t0, n=10, step=0.1):
        for i in range(n):
            put(t0 + i * step, click(2600 + (i % 3) * 300, dur=0.025), 0.07, 0.15)
    slicing(W(2, 'sliced'))
    put(W(2, 'once'), chime([698.46, 880.0], dur=0.8, tau=0.3), 0.07)
    # the fire: a whoosh of flame and crackle under the line
    put(W(3, 'fire') - 0.1, whoosh(1.2, 180, 1400, peak=0.25), 0.12)
    t, t1 = W(3, 'fire'), L(3)[1] + 0.3
    while t < t1:
        put(t, click(900 + rnd.random() * 2400, dur=0.015), 0.03 + rnd.random() * 0.04, rnd.uniform(-0.4, 0.4))
        t += 0.05 + rnd.random() * 0.12
    # "stale": three falling notes
    for i, f in enumerate([293.66, 261.63, 220.0]):
        put(W(4, 'stale') + i * 0.16, blip(f, dur=0.35, tau=0.14), 0.07)
    # the first yes: the loaf goes through, chime on "yes"
    slicing(W(5, 'missouri') - 0.1, n=11)
    put(W(5, 'yes'), chime([349.23, 440.0, 523.25, 698.46], dur=1.6, tau=0.6), 0.11)
    # the banner
    put(W(6, 'more') - 0.1, pop(500, 1100, dur=0.16), 0.12)
    for i, f in enumerate([523.25, 587.33, 659.25, 698.46]):
        put(W(6, 'more') + 0.1 + i * 0.09, blip(f, dur=0.18, tau=0.05), 0.06)
    # the wartime ban: a stamp, then the sign turns
    put(W(7, 'banned'), click(500, dur=0.06), 0.2)
    put(W(7, 'banned') + 0.05, blip(146.83, dur=0.5, tau=0.2), 0.08)
    put(W(7, 'wax'), pop(420, 900, dur=0.16), 0.1)
    # the letter: pencil on paper
    put(W(8, 'wrote'), scratch(1.1), 0.07)
    # lifted: the sign comes down, riser into the idiom, chime on the last word
    put(W(9, 'lifted'), pop(900, 420, dur=0.16), 0.12)
    q = W(9, 'bread')
    put(q - 1.8, riser(1.8, 300, 3200), 0.05)
    put(q, chime([698.46, 880.0, 1046.5, 1396.91], dur=2.0, tau=0.7), 0.13)
