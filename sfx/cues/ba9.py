"""Sound for sims/ba9 (British Airways Flight 9, "a small problem"), keyed to the narration.

    python3 -m sfx sfx/cues/ba9.py

Recipe from gimli.py, D minor turning to F major: a jet drone that dies engine by engine,
crackles for the blue fire, an alarm, the captain's mic click, a clock before the question,
a riser into the engines coming back, one impact on "all four", touchdown and applause.
"""
import json
import random
import unicodedata

from sfx.synth import blip, chime, click, envelope, impact, pad, pop, riser, scratch, whoosh

TIMELINE = "sims/ba9/timeline.json"
OUT = "out/ba9/sfx.wav"
TARGET_LUFS = -14.0

WORDS = json.load(open("sims/ba9/narracao-fit-words.json", encoding="utf-8"))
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


DM = [73.42, 146.83, 174.61, 220.0, 293.66]
BB = [58.27, 116.54, 174.61, 233.08, 293.66]
GM = [49.0, 98.0, 146.83, 196.0, 233.08]
A = [55.0, 110.0, 164.81, 220.0, 277.18]
F = [87.31, 130.81, 174.61, 220.0, 261.63]
C = [65.41, 130.81, 164.81, 196.0, 261.63]
ARP = {"DM": [293.66, 349.23, 440.0, 349.23], "BB": [293.66, 349.23, 466.16, 349.23], "GM": [293.66, 392.0, 466.16, 392.0],
       "A": [329.63, 440.0, 554.37, 440.0], "F": [349.23, 440.0, 523.25, 440.0], "C": [329.63, 392.0, 523.25, 392.0]}
BEAT = 60 / 96


def score(mix, tl):
    dur = tl["duration"]
    put = mix.put
    rnd = random.Random(23)
    off = [W(4, "one"), W(4, "second"), W(4, "third"), W(4, "fourth")]
    t_all = W(11, "all")

    sections = [(0, DM, "DM"), (L(1)[0], F, "F"), (L(2)[0], DM, "DM"), (L(3)[0], BB, "BB"), (L(4)[0], A, "A"), (L(5)[0], DM, "DM"),
                (L(6)[0], GM, "GM"), (L(7)[0], DM, None), (L(8)[0], A, "A"), (L(9)[0], BB, "BB"), (L(10)[0], A, None),
                (L(11)[0], DM, "DM"), (t_all, F, "F"), (L(12)[0], C, "C"), (L(13)[0], F, "F")]
    q0, q1 = L(10)[0], L(11)[0]
    vol = envelope([(0, 0.8), (0.5, 1), (L(7)[0], 1), (L(7)[0] + 0.3, 0.45), (L(8)[0], 0.45), (L(8)[0] + 0.3, 1), (q0, 1), (q0 + 0.3, 0.4),
                    (q1, 0.4), (q1 + 0.4, 0.9), (t_all, 1.1), (dur - 0.6, 1.1), (dur, 0)])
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

    for t0 in (L(1)[0], L(2)[0], L(3)[0], W(3, "smoke") - 0.3, L(4)[0], L(5)[0], L(6)[0], W(7, "small") - 0.35, L(8)[0], L(9)[0], L(11)[0], L(12)[0], W(12, "landed") - 0.3, L(13)[0]):
        put(t0 - 0.15, whoosh(0.3, 2200, 500, peak=0.45), 0.08, rnd.uniform(-0.3, 0.3))

    def drone(a, b, g):
        t = a
        while t < b:
            put(t, whoosh(1.2, 260, 240, peak=0.5, q=0.4), g, rnd.uniform(-0.2, 0.2))
            t += 0.9

    def die(t0, g=0.1):
        put(t0 - 0.05, whoosh(1.4, 900, 70, peak=0.15, q=0.6), g)
        put(t0, blip(65.0, dur=0.5, tau=0.2), g)

    # hook: four engines quit in a row, then the mic
    drone(0, W(0, "silent"), 0.05)
    for i in range(4):
        die(W(0, "silent") - 0.3 + i * 0.18, 0.06)
    put(W(0, "captain"), click(900, dur=0.05), 0.1)
    put(W(0, "small"), pop(400, 800), 0.1)
    # cruise, the volcano, the blue fire, smoke
    drone(L(1)[0], off[0], 0.045)
    put(W(2, "volcano"), blip(49.0, dur=0.9, tau=0.4), 0.2)
    put(W(2, "erupted"), whoosh(1.4, 500, 120, peak=0.2, q=0.5), 0.1)
    for i in range(16):
        put(W(3, "blue") - 0.2 + i * 0.12 + rnd.random() * 0.05, click(2500 + rnd.random() * 2500, dur=0.02), 0.05, rnd.uniform(-0.6, 0.6))
    put(W(3, "smoke"), whoosh(1.6, 300, 600, peak=0.5, q=0.5), 0.07)
    # engines die, alarm
    for i, t0 in enumerate(off):
        die(t0, 0.11)
    t = off[0]
    while t < W(11, "coughed"):
        if not (q0 <= t < q1):
            put(t, blip(880.0 if int((t - off[0]) / 0.25) % 2 == 0 else 740.0, dur=0.12, tau=0.04), 0.022, 0.1)
        t += 0.5
    put(W(5, "gliding"), whoosh(2.4, 400, 300, peak=0.5, q=0.4), 0.06)
    # the announcement
    put(W(6, "microphone"), click(700, dur=0.06), 0.12)
    put(W(7, "small"), pop(380, 760), 0.09)
    # restart attempts: switches clicking, nothing
    for i in range(8):
        put(L(8)[0] + 0.1 + i * 0.28, click(600 + 100 * (i % 2), dur=0.05), 0.09)
    put(W(8, "nothing"), blip(98.0, dur=0.5, tau=0.2), 0.1)
    put(W(9, "ocean"), whoosh(1.6, 200, 500, peak=0.5, q=0.5), 0.06)
    # question: the clock
    t = q0
    while t < q1 - 0.1:
        put(t, click(1100, dur=0.04), 0.09)
        t += 0.5
    # out of the ash: a riser, one engine, then all four
    put(W(11, "dropped") - 0.2, whoosh(1.0, 600, 2000, peak=0.6), 0.07)
    t_c = W(11, "coughed")
    put(t_c - 0.1, riser(t_all - t_c + 0.1, f0=220, f1=3000), 0.1)
    put(t_c, blip(70.0, dur=0.3, tau=0.1), 0.15)
    drone(t_c, t_all, 0.03)
    put(t_all, impact(1.2), 0.32)
    put(t_all, chime([349.23, 440.0, 523.25, 698.46], dur=1.4, tau=0.5), 0.1)
    drone(t_all, W(12, "landed") + 1.2, 0.04)
    # sandblasted, the landing, everyone walks off
    for i in range(10):
        put(W(12, "sandblasted") + i * 0.05, scratch(0.06), 0.05)
    td = W(12, "landed") - 0.3 + 1.0
    put(td, blip(60.0, dur=0.3, tau=0.08), 0.22)
    put(td, click(400, dur=0.08), 0.12)
    put(W(13, "walked"), chime([349.23, 440.0, 523.25], dur=1.6, tau=0.6), 0.1)
    a = L(13)[0]
    for i in range(200):
        tt = a + rnd.random() * (dur - a - 0.3)
        put(tt, click(1400 + rnd.random() * 2400, dur=0.025), 0.033 * min(1.0, (tt - a) / 0.6), rnd.uniform(-0.8, 0.8))
