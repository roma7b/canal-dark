"""Sound for sims/mailhouse (the house that came in the mail), keyed to the narration.

    python3 -m sfx sfx/cues/mailhouse.py

Same recipe as franklin.py, warmer key (F): a plucked bed that drops out for the
"how do you know if yours is one?" line, a quieter bed in the attic, train chugs and a
whistle at the depot, hammer knocks during the build, one riser into the payoff and one
impact on the last word, "mail".
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, scratch, whoosh

TIMELINE = "sims/mailhouse/timeline.json"
OUT = "out/mailhouse/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/mailhouse/narracao-fit-words.json", encoding="utf-8"))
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


F = [87.31, 130.81, 174.61, 220.0, 261.63]
DM = [73.42, 146.83, 174.61, 220.0, 293.66]
BB = [58.27, 116.54, 174.61, 233.08, 293.66]
C = [65.41, 130.81, 164.81, 196.0, 261.63]
AM = [55.0, 110.0, 164.81, 220.0, 261.63]
GM = [49.0, 98.0, 146.83, 196.0, 233.08]
ARP = {"F": [349.23, 440.0, 523.25, 440.0], "DM": [293.66, 349.23, 440.0, 349.23], "BB": [293.66, 349.23, 466.16, 349.23],
       "C": [329.63, 392.0, 523.25, 392.0], "AM": [329.63, 440.0, 523.25, 440.0], "GM": [293.66, 392.0, 466.16, 392.0]}
BEAT = 60 / 100


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(11)

    def wood(t, g=0.08, f=900):
        put(t, click(f * (0.9 + 0.2 * rnd.random()), dur=0.05), g, rnd.uniform(-0.4, 0.4))
        put(t, blip(196.0 + 40 * rnd.random(), dur=0.12, tau=0.03), g * 0.9, rnd.uniform(-0.3, 0.3))

    # ---- music bed: plucked arpeggio over a pad, out for the question, soft in the attic
    sections = [(0, F, "F"), (L(1)[0], BB, "BB"), (L(2)[0], C, "C"), (L(3)[0], F, "F"), (L(4)[0], DM, "DM"), (L(5)[0], BB, "BB"),
                (L(6)[0], C, "C"), (L(7)[0], F, "F"), (L(8)[0], DM, "DM"), (L(9)[0], GM, "GM"), (L(10)[0], BB, "BB"),
                (L(11)[0], C, None), (L(12)[0], DM, "DM"), (L(13)[0], AM, "AM"), (L(14)[0], BB, "BB")]
    q0, q1 = L(11)[0], L(12)[0]
    vol = envelope([(0, 0.8), (0.5, 1), (L(8)[0], 1), (L(8)[0] + 0.4, 0.8), (L(10)[0], 0.8), (L(10)[0] + 0.4, 1), (q0, 1), (q0 + 0.3, 0.45),
                    (q1, 0.45), (q1 + 0.4, 0.7), (dur - 0.8, 1.1), (dur, 0)])
    mix.put_stereo(0, *pad(dur, [(t, ch) for t, ch, _ in sections], volume=vol, detune=0.5, tremolo=0.2), gain=0.03)
    for si, (t0, ch, key) in enumerate(sections):
        t1 = sections[si + 1][0] if si + 1 < len(sections) else dur - 0.3
        if key is None:
            continue
        soft = 0.6 if t0 >= q1 else 1.0
        k, t = 0, t0
        while t < t1 - 0.05:
            put(t, blip(ARP[key][k % 4], dur=0.22, tau=0.06), (0.035 if k % 2 else 0.045) * soft, -0.25 if k % 2 else 0.25)
            if k % 4 == 0:
                put(t, blip(ch[0] * 2, dur=0.35, tau=0.12), 0.07 * soft)
            k += 1
            t += BEAT / 2

    # ---- cuts
    for t0 in (L(1)[0], W(2, "train"), L(4)[0], L(5)[0], L(6)[0], L(8)[0], L(10)[0], L(12)[0]):
        put(t0 - 0.15, whoosh(0.3, 2200, 500, peak=0.45), 0.09, rnd.uniform(-0.3, 0.3))

    # ---- hook: the postage stamp lands on the house
    put(W(0, "mail"), pop(420, 900), 0.14)
    put(W(0, "mail") + 0.05, blip(110.0, dur=0.2, tau=0.05), 0.18)
    put(W(0, "never"), blip(523.25, dur=0.3, tau=0.1), 0.06)

    # ---- kitchen: the catalog, the circle, the letter
    put(W(1, "catalog"), scratch(0.25), 0.1)
    put(W(2, "picked") + 0.05, scratch(0.55), 0.12)
    put(W(2, "mailed"), pop(600, 1100), 0.12)
    put(W(2, "mailed") + 0.45, whoosh(0.6, 900, 2600, peak=0.4), 0.06)

    # ---- depot: chugs slowing down, a whistle, doors, lumber, kegs, cans
    ta, tb = W(2, "train") - 0.3, W(2, "inside") + 0.15
    t, gap = ta, 0.16
    while t < tb:
        put(t, scratch(0.09), 0.07, 0.2)
        put(t, blip(70.0, dur=0.1, tau=0.03), 0.12)
        t += gap
        gap *= 1.07
    for f in (587.33, 698.46, 880.0):
        put(W(2, "train") + 0.1, blip(f, dur=1.0, tau=0.55), 0.05, 0.3)
    put(W(2, "inside") + 0.1, whoosh(0.7, 3000, 800, peak=0.2), 0.05)
    for i in range(2):
        put(W(3, "two") + i * 0.3, scratch(0.35), 0.1, -0.3 if i else 0.3)
        put(W(3, "two") + i * 0.3 + 0.4, click(300, dur=0.08), 0.12)
    a, b = W(3, "thirty") - 0.1, W(3, "seven")
    for i in range(14):
        wood(a + (b - a) * i / 14, 0.07)
    for i in range(3):
        put(W(3, "nails") - 0.25 + i * 0.12, blip(82.41, dur=0.25, tau=0.06), 0.22)
        put(W(3, "nails") - 0.25 + i * 0.12, click(700, dur=0.04), 0.08)
    for i in range(6):
        put(W(3, "paint") - 0.3 + i * 0.07, pop(500 + 60 * i, 900 + 80 * i), 0.07)
    # neighbours laugh: a little tumbling figure
    for i, f in enumerate([523.25, 466.16, 440.0, 392.0]):
        put(W(4, "crazy") + i * 0.09, blip(f, dur=0.12, tau=0.04), 0.05)
    put(W(4, "box"), blip(196.0, dur=0.4, tau=0.15), 0.08)

    # ---- the boards, the book, the build
    for i, word in enumerate(("board", "numbered")):
        put(W(5, word), click(1200 - i * 200, dur=0.05), 0.09)
    put(W(5, "seventy"), pop(450, 950), 0.12)
    put(W(5, "book"), scratch(0.3), 0.09)
    a, b = W(6, "families") - 0.2, L(6)[1] + 0.4
    t = a
    k = 0
    while t < b:
        put(t, click(420 + 80 * (k % 2), dur=0.05), 0.11, -0.3 if k % 2 else 0.3)
        put(t, blip(150.0, dur=0.1, tau=0.03), 0.12, -0.3 if k % 2 else 0.3)
        t += 0.24
        k += 1
    put(L(6)[1] + 0.35, chime([349.23, 440.0, 523.25], dur=0.9, tau=0.3), 0.08)
    a, b = W(7, "seventy") - 0.2, L(7)[1]
    for i in range(14):
        put(a + (b - a) * i / 13, pop(400 * 2 ** (i / 12), 800 * 2 ** (i / 12), dur=0.1), 0.05, rnd.uniform(-0.5, 0.5))

    # ---- the Depression: thunder, a pile of unpaid papers, CLOSED, fire
    put(W(8, "hit") - 0.05, whoosh(1.2, 300, 90, peak=0.15), 0.2)
    put(W(8, "hit"), blip(55.0, dur=0.6, tau=0.25), 0.25)
    a, b = W(8, "buyers") - 0.1, W(8, "loans") + 0.3
    for i in range(18):
        put(a + (b - a) * i / 18, scratch(0.06), 0.05, rnd.uniform(-0.4, 0.4))
    put(W(8, "millions"), blip(220.0, dur=0.35, tau=0.12), 0.08)
    put(W(9, "shut"), blip(110.0, dur=0.25, tau=0.05), 0.2)
    put(W(9, "shut"), click(600, dur=0.06), 0.14)
    for i in range(3):
        put(W(9, "records") - 0.25 + i * 0.28 + 0.5, blip(90.0, dur=0.15, tau=0.04), 0.14)
    put(W(9, "records") + 0.1, whoosh(1.4, 400, 1600, peak=0.3, q=0.6), 0.1)

    # ---- today
    put(W(10, "still"), chime([349.23, 440.0, 523.25, 698.46], dur=1.2, tau=0.45), 0.06)

    # ---- the question: a clock in the quiet
    t = q0
    while t < q1 - 0.1:
        put(t, click(1100, dur=0.04), 0.09)
        t += 0.5

    # ---- attic: hatch, flashlight click, the stamp shows up, payoff
    put(W(12, "attic") - 0.2, whoosh(0.8, 500, 1500, peak=0.6), 0.07)
    put(W(12, "attic") + 0.1, click(2600, dur=0.03), 0.12)
    put(W(12, "look") - 0.1, whoosh(1.0, 1500, 2600, peak=0.5, q=0.6), 0.04)
    put(W(13, "stamped") - 0.1, pop(380, 760, dur=0.2), 0.12)
    put(W(13, "d"), blip(587.33, dur=0.25, tau=0.08), 0.06)
    t_r, t_end = W(14, "chance") - 0.4, W(14, "mail")
    put(t_r, riser(t_end - t_r, f0=220, f1=3600), 0.12)
    put(t_end, impact(1.2), 0.4)
    put(t_end, pop(420, 900), 0.14)
    put(t_end, chime([349.23, 440.0, 523.25, 698.46], dur=1.6, tau=0.6), 0.14)
