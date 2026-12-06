"""Sound for shorts3d piggly (Clarence Saunders and the first self-service grocery), keyed to the narration word timings.

    python3 -m sfx sfx/cues/piggly.py

Jaunty plucked bed in F (110 bpm) while the store booms, D minor from the Wall Street bet to the lost mansion,
back to F for the punchline. A whoosh on every cut, pops for props, coins on "millions",
the one impact on "stopped", a riser into the last word and a chime on it.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, whoosh

TIMELINE = "shorts3d/stories/piggly/timeline.json"
OUT = "out/piggly/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("shorts3d/stories/piggly/narracao-fit-words.json", encoding="utf-8"))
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
    rnd = random.Random(5)
    # sections: major while the store booms, minor for the fall, major for the punchline
    secs = [(0.0, ["F", "BB", "C", "F"]), (L(5)[0] - 0.15, ["DM", "BB", "GM", "A"]), (L(9)[0] - 0.15, ["F", "BB", "C", "F"])]
    chords = []
    for si, (t0, prog) in enumerate(secs):
        t1 = secs[si + 1][0] if si + 1 < len(secs) else dur
        t, i = t0, 0
        while t < t1:
            chords.append((t, prog[i % 4]))
            t += 4 * BEAT
            i += 1
    chord_at = lambda t: [k for t0, k in chords if t0 <= t][-1]
    vol = envelope([(0, 0.8), (0.5, 1), (L(5)[0], 1), (L(5)[0] + 0.5, 0.85), (L(9)[0], 0.85), (L(9)[0] + 0.5, 1), (dur - 0.6, 1.1), (dur, 0)])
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
    # props popping in
    for n, w in [(0, 'grab'), (2, 'baskets'), (2, 'aisles'), (2, 'price'), (4, 'twelve'), (5, 'traders'), (8, 'pink')]:
        put(W(n, w), pop(420 + rnd.random() * 200, 900 + rnd.random() * 300, dur=0.16), 0.12, rnd.uniform(-0.3, 0.3))
    # cash register on "rich"
    put(W(0, 'rich'), click(3200, dur=0.03), 0.1)
    put(W(0, 'rich') + 0.08, chime([698.46, 880.0], dur=0.8, tau=0.3), 0.07)
    # the waiting line: a slow clock tick
    t0, t1 = W(1, 'waited'), W(1, 'item')
    t = t0
    while t < t1:
        put(t, click(1500, dur=0.03), 0.06, 0.3)
        t += 0.5
    # the sign
    put(W(3, 'piggly'), chime([349.23, 440.0, 523.25, 698.46], dur=1.6, tau=0.6), 0.11)
    # the banner: stores counting up
    for i, f in enumerate([523.25, 587.33, 659.25, 698.46]):
        put(W(4, 'twelve') + 0.1 + i * 0.09, blip(f, dur=0.18, tau=0.05), 0.07)
    # "crash": a falling blip
    put(W(5, 'crash'), whoosh(0.7, 2400, 300, peak=0.3), 0.07)
    put(W(5, 'crash') + 0.05, blip(146.83, dur=0.5, tau=0.2), 0.08)
    # coins on "millions"
    for i in range(7):
        put(W(6, 'millions') + i * 0.06, click(3000 + i * 250, dur=0.02), 0.08, rnd.uniform(-0.4, 0.4))
    # the hero moment: trading stopped
    put(W(7, 'stopped'), impact(1.2), 0.24)
    put(W(7, 'changed'), click(500, dur=0.06), 0.18)
    # losing it all: descending notes
    for i, (w, f) in enumerate([('lost', 293.66), ('fortune', 246.94), ('mansion', 220.0)]):
        put(W(8, w), blip(f, dur=0.5, tau=0.18), 0.07)
    # punchline
    q = W(9, 'question')
    put(q - 1.6, riser(1.6, 300, 3200), 0.05)
    put(q, chime([698.46, 880.0, 1046.5, 1396.91], dur=2.0, tau=0.7), 0.13)
