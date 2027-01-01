"""The dead (descarnado, guerrero, sacerdote) and the beasts remade with a real throat.

One function per kind: action in, dry sound out. Lengths of `windup` follow the enemy's own wind-up (TELLS)."""

from acoustics import add, air, band, blank, blast, burst, clock, grit, piston, room, shape, strike, u, wander
from larynx import clatter, cry, grave, jaw, knock, rasp, sweep, tread

TELLS = {
    "descarnado": 0.4,
    "guerrero": 0.44,
    "sacerdote": 1.1,
    "astilla": 0.7,
    "cria": 0.28,
    "escudo": 0.85,
    "caldera": 0.92,
}


def descarnado(action, tell):
    """No lungs to speak of: a dry wheeze, failing vocal cords, loose bones, and teeth."""
    f = u(0.92, 1.08)
    out = blank(2.2)

    def moan(at, sec, pitch, vowels, swell, gain=1, **k):
        k = {"rough": 1, "fry": 0.24, "growl": 0.35, "breath": 0.85, "tear": 2.2, "width": 1.7, **k}
        add(out, at, cry(sec, [p * f for p in pitch], vowels, 0.95 * f, swell, **k), gain)

    if action == "idle":
        sec = u(0.8, 1.05)
        add(out, 0, rasp(sec * 0.5, ["i", "x"], 1, (0, 0.8, 0.2), catch=0.8), 0.6)
        moan(sec * 0.45, sec * 0.7, [46, 58, 38], ["u", "x", "o"], (0, 1, 0.6, 0), 0.9, fry=0.35)
        clatter(out, 0.05, sec, 7, 0.9)
        tread(out, u(0.1, 0.25), 1)
    elif action == "spawn":
        add(out, 0, grave(0.7, 0.2, 1, 0.5, 0), 0.9)
        grit(out, 0, 0.6, 50, 300, 3800, 0.7)
        clatter(out, 0.1, 0.75, 20, 1.2, lean=0.7)
        moan(0.35, 0.75, [38, 66, 92], ["u", "o", "ae"], (0, 0.5, 1, 0))
    elif action == "alert":
        moan(0, 0.85, [88, 158, 132, 84], ["o", "ae", "a", "x"], (0.2, 1, 0.85, 0.3, 0), 1.15, fry=0.1)
        add(out, 0.02, rasp(0.8, ["i", "ae", "x"], 1, (0.2, 1, 0.3, 0)), 0.55)
        clatter(out, 0, 0.5, 9, 0.9)
    elif action == "windup":
        add(out, 0, rasp(tell * 0.72, ["u", "x", "i"], 1.05, (0.25, 0.6, 1, 0.9), catch=0.9), 1)
        moan(0, tell * 0.74, [72, 110, 205], ["u", "ae", "i"], (0.3, 0.7, 1, 0.9), 0.9, fry=0.12)
        for k in range(6):
            add(out, tell * 0.72 * (k / 6) ** 0.72, knock(1180 * f * u(0.95, 1.05)), 0.7 + 0.14 * k)
        jaw(out, tell * 0.8, 3.1)
    elif action == "attack":
        moan(0, 0.42, [236, 205, 118], ["ae", "a", "x"], (1, 0.9, 0.4, 0), 1.2, fry=0.05, growl=0.6)
        add(out, 0, sweep(0.26, 420, 2300, 0.4), 0.7)
        clatter(out, 0.02, 0.24, 9, 1.1)
        jaw(out, 0.2, 2.4)
    elif action == "hurt":
        clatter(out, 0, 0.06, 5, 1.6, 420, 1100)
        moan(0.008, 0.25, [170, 205, 120], ["ae", "x"], (1, 0.8, 0), 1, fry=0.1)
    elif action == "stagger":
        clatter(out, 0, 0.7, 17, 1.2, lean=1.6)
        moan(0, 0.85, [205, 138, 150, 74], ["ae", "a", "x", "o"], (1, 0.6, 0.8, 0.3, 0), 1.1)
    elif action == "death":
        moan(0, 0.72, [216, 178, 92, 44], ["ae", "a", "o", "u"], (1, 0.9, 0.5, 0), 1.15, fry=0.16)
        add(out, 0.5, rasp(0.62, ["x", "u"], 0.9, (0.3, 0.8, 0)), 0.45)
        clatter(out, 0.3, 0.75, 30, 1.7, 380, 1500, 1.25)
        for d in (0.36, 0.52, 0.6):
            tread(out, d + u(0, 0.05), 1.5, 1.2)
    elif action == "step":
        tread(out, 0, 1)
        add(out, 0.05, burst(0.2, 500, 3400, 0.05, 0.03), 0.28)
    return out


def guerrero(action, tell):
    """A war cry from a chest that is only ribs: a man's shout, hoarse to breaking, and an obsidian edge."""
    f = u(0.94, 1.06)
    out = blank(2.2)

    def shout(at, sec, pitch, vowels, swell, gain=1, **k):
        k = {"rough": 0.72, "growl": 0.3, "breath": 0.5, "tear": 3, "width": 1.25, **k}
        add(out, at, cry(sec, [p * f for p in pitch], vowels, 0.9 * f, swell, **k), gain)
        add(out, at + 0.006, cry(sec, [p * f * 0.5 for p in pitch], vowels, 0.74 * f, swell, **{**k, "growl": 0.7}), gain * 0.3)

    def edge(at, gain):
        for _ in range(4):
            add(out, at + u(0, 0.03), strike("stone", u(1500, 2700), 0.3), gain * u(0.4, 1))
        add(out, at, burst(0.09, 2600, 9000, 0.011), gain)

    if action == "idle":
        shout(0, 0.34, [92, 108, 82], ["o", "a", "u"], (0, 1, 0), 0.8, growl=0.8)
        for d in (0.12, 0.52):
            tread(out, d, 1.5, 1.35)
        clatter(out, 0.15, 0.6, 5, 0.6, 420, 1000)
    elif action == "spawn":
        add(out, 0, grave(0.6, 0.3, 1, 0), 0.8)
        clatter(out, 0.05, 0.5, 16, 1.2, 380, 1200, 0.7)
        tread(out, 0.56, 2.4, 1.5)
        shout(0.42, 0.5, [84, 128, 116], ["u", "o", "a"], (0, 1, 0.7, 0), 0.9)
    elif action == "alert":
        shout(0, 0.16, [176, 214], ["a", "ae"], (0.4, 1, 0.2), 0.95)
        shout(0.2, 0.92, [205, 288, 272, 214, 150], ["a", "ae", "a", "a", "o"], (0.3, 1, 1, 0.8, 0.5, 0), 1.25)
        add(out, 0.2, rasp(0.9, ["ae", "a"], 0.9, (0.2, 1, 0.5, 0)), 0.3)
    elif action == "windup":
        shout(0, tell * 0.93, [168, 232, 296, 284], ["o", "a", "ae", "a"], (0.5, 0.9, 1, 1, 0.8), 1.5)
        t = clock(tell * 0.8)
        drag = air(t, 1900, 6400) * (0.3 + 0.7 * abs(wander(t, 64))) * shape(t, 0.5, 1, 0.3, 0)
        add(out, 0, drag, 0.42)
        tread(out, tell * 0.14, 1.2, 1.3)
        tread(out, tell * 0.62, 1.4, 1.3)
    elif action == "attack":
        add(out, 0, sweep(0.33, 620, 3400, 0.36, 0.8), 1.5)
        shout(0, 0.4, [330, 276, 168], ["ae", "a", "o"], (1, 0.95, 0.4, 0), 1.15)
        edge(0.13, 1.5)
        add(out, 0.13, piston(74, 0.05, 2), 1.5)
    elif action == "hurt":
        add(out, 0, knock(360, 1.5), 2)
        clatter(out, 0, 0.05, 4, 1, 420, 1000)
        shout(0.006, 0.25, [212, 236, 142], ["a", "o"], (1, 0.8, 0), 1)
    elif action == "stagger":
        shout(0, 0.95, [262, 188, 205, 108], ["ae", "a", "o", "u"], (1, 0.55, 0.85, 0.4, 0), 1.1, rough=1)
        clatter(out, 0, 0.5, 12, 1.1, 380, 1100, 1.5)
        tread(out, 0.48, 2.2, 1.5)
    elif action == "death":
        shout(0, 0.95, [300, 282, 176, 84], ["ae", "a", "a", "o"], (1, 1, 0.6, 0.25, 0), 1.2, rough=1)
        clatter(out, 0.55, 0.6, 24, 1.7, 320, 1200, 1.3)
        add(out, 0.62, strike("hide", 78, 2), 1.8)
        add(out, 0.62, piston(58, 0.07, 2), 1.5)
        edge(0.86, 1)
        edge(0.99, 0.5)
    elif action == "step":
        tread(out, 0, 1.3, 1.35)
        clatter(out, 0.03, 0.14, 3, 0.4, 500, 1100)
    return out


def sacerdote(action, tell):
    """Several dead mouths in one skull: low voices a half step apart, whispering between the words."""
    f = u(0.96, 1.04)
    out = blank(2.9)

    def choir(at, sec, pitch, vowels, swell, gain=1, **k):
        k = {"rough": 0.34, "growl": 0.28, "breath": 0.3, "tear": 1.5, "width": 1.1, **k}
        for ratio, scale, a in [(1, 0.84, 1), (1.059, 0.92, 0.75), (1.498, 0.98, 0.55), (0.5, 0.72, 0.8)]:
            path = [p * f * ratio * u(0.985, 1.015) for p in pitch]
            add(out, at + u(0, 0.035), cry(sec, path, vowels, scale, swell, **k), gain * a * 0.6)

    def whisper(at, sec, gain, n=7):
        words = shape(clock(sec), *[v for _ in range(n) for v in (0.08, u(0.5, 1), u(0.3, 1))], 0)
        names = list(u(0, 1, 2 * n).argsort() % 5)
        add(out, at, rasp(sec, [["i", "x", "u", "e", "ae"][v] for v in names], 1.08, (1, 1), 1.2, 0.35) * words, gain)

    if action == "idle":
        choir(0, 1.15, [84, 89, 84, 79], ["o", "u", "o", "a", "u"], (0, 1, 0.5, 1, 0.6, 0))
        whisper(0.1, 1, 0.3)
    elif action == "spawn":
        add(out, 0, grave(1, 0.1, 1, 0.3), 0.6)
        choir(0.1, 1.15, [59, 66, 84], ["u", "o", "a"], (0, 0.4, 1, 0))
        whisper(0, 1.1, 0.4)
    elif action == "alert":
        choir(0, 1.25, [112, 119, 106, 79], ["a", "o", "a", "u"], (0.3, 1, 0.8, 0.9, 0), 1.1, growl=0.6, tear=2.2)
        whisper(0.05, 1, 0.45)
    elif action == "windup":
        beats = (0.2, 0.75, 0.35, 0.9, 0.5, 1, 0.75, 1, 0.9)
        choir(0, tell * 0.96, [79, 84, 100, 126, 178], ["u", "o", "a", "o", "a", "ae"], beats, 1.1, tear=2.3, growl=0.45)
        add(out, 0, rasp(tell * 0.94, ["u", "x", "i"], 1, (0, 0.2, 0.5, 1)), 0.6)
        whisper(0, tell * 0.9, 0.5, 9)
    elif action in ("attack", "attack.curse"):
        add(out, 0, burst(0.16, 2100, 8800, 0.024), 1.5)
        add(out, 0.004, jawless(), 1.1)
        choir(0.03, 0.72, [224, 168, 112, 74], ["ae", "a", "o", "u"], (1, 0.9, 0.5, 0), 1.25, tear=3.2, growl=0.7, rough=0.8)
        add(out, 0.05, rasp(0.75, ["i", "x", "u"], 0.9, (1, 0.5, 0)), 0.55)
    elif action == "attack.raise":
        add(out, 0, grave(1.7, 1, 0.8, 1, 0.5, 0), 1.3)
        blast(out, 0, 0.55, 0.6)
        grit(out, 0.02, 1.2, 95, 180, 3600, 0.9)
        clatter(out, 0.2, 1.1, 42, 1.3, 380, 1500, 0.75)
        for d in (0.12, 0.34, 0.55):
            k = u(0.85, 1.2)
            add(out, d, cry(0.95, [52 * k, 88 * k, 124 * k], ["u", "o", "ae"], u(0.85, 1.05), (0, 0.6, 1, 0), 1, 0.2, 0.4, 0.7, 2, 1.6), 0.7)
        choir(0, 1.3, [126, 112, 84], ["a", "o", "u"], (1, 0.7, 0.5, 0), 0.8, tear=2.4)
    elif action == "hurt":
        add(out, 0, knock(470, 1.3), 1.5)
        choir(0, 0.3, [188, 168, 126], ["ae", "a"], (1, 0.7, 0), 1.1, tear=2.6, rough=0.7)
    elif action == "stagger":
        choir(0, 1.1, [205, 126, 158, 79], ["ae", "o", "a", "u"], (1, 0.5, 0.9, 0.4, 0), 1.2, tear=2.8, growl=0.6, rough=0.8)
        whisper(0.05, 0.9, 0.5)
        clatter(out, 0.1, 0.5, 8, 0.7)
    elif action == "death":
        choir(0, 1.35, [212, 200, 119, 53], ["ae", "a", "o", "u"], (1, 1, 0.7, 0.4, 0), 1.25, tear=3, growl=0.55, rough=0.85)
        whisper(0.3, 1.2, 0.7, 9)
        clatter(out, 0.7, 0.65, 22, 1.3, 380, 1400, 1.2)
    elif action == "step":
        tread(out, 0, 0.8)
        add(out, 0.02, sweep(0.26, 300, 1500, 0.4), 0.5)
    return out


def jawless():
    """The click at the root of a word."""
    out = blank(0.16)
    add(out, 0, knock(690, 1.2), 1.6)
    add(out, 0.012, piston(96, 0.03, 2), 1.4)
    return out


def astilla(action, tell):
    """A big snake with a chest: hiss over a wet, clicking growl; obsidian leaves the mouth."""
    f = u(0.94, 1.07)
    out = blank(2)

    def hiss(at, sec, swell, gain):
        t = clock(sec)
        flow = air(t, 1700, 7600) + 0.7 * air(t, 700, 1900)
        add(out, at, flow * shape(t, *swell) * (0.72 + 0.28 * wander(t, 37)), gain)

    def snarl(at, sec, pitch, vowels, swell, gain=1, **k):
        k = {"rough": 1, "growl": 0.85, "breath": 0.9, "tear": 2.5, "width": 1.4, "rattle": 37, **k}
        add(out, at, cry(sec, [p * f for p in pitch], vowels, 1.16 * f, swell, **k), gain)

    if action == "idle":
        snarl(0, 0.62, [58, 74, 50], ["u", "x", "u"], (0, 1, 0.5, 0), 1, fry=0.25)
        hiss(0.3, 0.5, (0, 0.7, 0.2, 0), 0.35)
    elif action == "spawn":
        hiss(0, 0.6, (0, 0.4, 1, 0.2), 0.6)
        snarl(0.2, 0.55, [60, 96, 130], ["u", "x", "ae"], (0, 1, 0), 1)
    elif action == "alert":
        snarl(0, 0.7, [128, 176, 150, 92], ["x", "ae", "e", "x"], (0.5, 1, 0.8, 0), 1.2)
        hiss(0, 0.75, (1, 0.5, 0.8, 0), 0.5)
    elif action == "windup":
        hiss(0, tell * 0.95, (0.2, 0.45, 0.8, 1, 0.9), 0.6)
        snarl(0, tell * 0.92, [84, 118, 196], ["u", "x", "ae"], (0.4, 0.8, 1, 0.8), 1.1)
    elif action == "attack":
        add(out, 0, burst(0.16, 900, 8200, 0.02), 1.9)
        snarl(0, 0.34, [250, 190, 104], ["ae", "x"], (1, 0.7, 0), 1.2)
        add(out, 0.004, piston(104, 0.035, 3), 1.6)
        add(out, 0.02, sweep(0.28, 900, 4200, 0.2, 0.5), 0.9)
    elif action == "hurt":
        snarl(0, 0.26, [206, 232, 132], ["ae", "e"], (1, 0.8, 0), 1.1)
        hiss(0, 0.2, (1, 0.3, 0), 0.5)
    elif action == "stagger":
        snarl(0, 0.85, [236, 142, 168, 72], ["ae", "x", "e", "u"], (1, 0.5, 0.9, 0.3, 0), 1.2)
        hiss(0.1, 0.8, (0.8, 0.3, 0.6, 0), 0.5)
    elif action == "death":
        snarl(0, 0.9, [270, 210, 120, 46], ["ae", "e", "x", "u"], (1, 0.9, 0.5, 0), 1.3, fry=0.08)
        hiss(0.25, 1, (0.3, 1, 0.4, 0), 0.6)
        add(out, 0.68, strike("hide", 92, 1.8), 1.3)
        grit(out, 0.66, 0.35, 26, 500, 4300, 0.5)
    return out


def cria(action, tell):
    """Small, wet and starving: a torn squeal with a snarl under it, and needle teeth."""
    f = u(0.9, 1.12)
    out = blank(1.2)

    def squeal(at, sec, pitch, vowels, swell, gain=1, **k):
        k = {"rough": 1, "growl": 0.55, "breath": 0.7, "tear": 2.8, "width": 1.4, **k}
        add(out, at, cry(sec, [p * f for p in pitch], vowels, 1.42 * f, swell, **k), gain)
        add(out, at, cry(sec, [p * f * 0.37 for p in pitch], vowels, 1.15 * f, swell, **{**k, "growl": 0.9}), gain * 0.7)

    if action == "idle":
        squeal(0, 0.15, [250, 310, 230], ["x", "e"], (0, 1, 0), 0.9)
        squeal(0.2, 0.18, [290, 240], ["e", "x"], (0.3, 1, 0), 0.7)
    elif action == "spawn":
        add(out, 0, burst(0.14, 260, 1900, 0.03), 1.1)
        squeal(0.05, 0.3, [240, 420, 380], ["u", "e"], (0.1, 1, 0))
    elif action == "alert":
        squeal(0, 0.36, [360, 520, 470, 300], ["ae", "i", "e"], (0.5, 1, 0.8, 0))
    elif action == "windup":
        squeal(0, tell, [300, 420, 640], ["x", "ae", "i"], (0.5, 1, 1))
    elif action == "attack":
        squeal(0, 0.2, [600, 380], ["i", "ae"], (1, 0.7, 0))
        jaw(out, 0.045, 1.2, 0.72)
    elif action == "hurt":
        squeal(0, 0.15, [520, 610, 400], ["i", "e"], (1, 0.9, 0))
    elif action == "stagger":
        squeal(0, 0.45, [560, 380, 470, 220], ["i", "ae", "e", "x"], (1, 0.5, 0.9, 0))
    elif action == "death":
        squeal(0, 0.42, [620, 540, 260], ["i", "ae", "x"], (1, 0.9, 0), 1.1)
        add(out, 0.26, burst(0.16, 180, 1300, 0.028), 1.5)
        clatter(out, 0.27, 0.14, 6, 0.8, 800, 1900)
    return out


def escudo(action, tell):
    """A bull behind a wall: snorts through the nose, a bellow from the gut, stone grinding on stone."""
    f = u(0.94, 1.06)
    out = blank(2.2)

    def bellow(at, sec, pitch, vowels, swell, gain=1, **k):
        k = {"rough": 0.8, "growl": 0.85, "breath": 0.9, "tear": 3, "width": 1.35, "rattle": 31, **k}
        add(out, at, cry(sec, [p * f for p in pitch], vowels, 0.68 * f, swell, **k), gain)

    def snort(at, sec, gain):
        add(out, at, rasp(sec, ["u", "x", "u"], 0.72, (0.6, 1, 0.3, 0), 1.3, 0.7), gain)
        bellow(at, sec, [58, 46], ["u", "u"], (0.5, 1, 0), gain * 0.7)

    def scrape(at, sec, gain):
        t = clock(sec)
        add(out, at, (air(t, 160, 900) + 0.6 * air(t, 1400, 4200)) * abs(wander(t, 52)) * shape(t, 0.2, 1, 0.6, 0), gain)

    if action == "idle":
        snort(0, 0.34, 1)
        snort(0.48, 0.42, 0.75)
    elif action == "spawn":
        add(out, 0, grave(0.6, 0.4, 1, 0), 0.9)
        scrape(0, 0.6, 0.7)
        snort(0.45, 0.45, 1)
    elif action == "alert":
        bellow(0, 0.95, [62, 112, 98, 54], ["o", "a", "ae", "u"], (0.3, 1, 0.8, 0), 1.3)
        scrape(0.1, 0.4, 0.3)
    elif action == "windup":
        snort(0, tell * 0.3, 1)
        bellow(tell * 0.25, tell * 0.72, [58, 92, 158], ["u", "a", "ae"], (0.4, 0.9, 1, 0.8), 1.3)
        add(out, tell * 0.25, rasp(tell * 0.7, ["x", "ae"], 0.8, (0.2, 1, 1)), 0.5)
        scrape(0, tell * 0.9, 0.6)
    elif action == "attack":
        bellow(0, 0.42, [150, 122, 70], ["ae", "a", "o"], (1, 0.8, 0), 1.6)
        add(out, 0, sweep(0.3, 340, 1700, 0.3), 1.1)
        add(out, 0.03, strike("stone", 128, 1.6), 1.8)
        add(out, 0.03, piston(61, 0.08, 2.2), 2)
        grit(out, 0.03, 0.2, 24, 400, 4200, 0.7)
    elif action == "hurt":
        add(out, 0, strike("stone", 260, 0.8), 0.9)
        bellow(0, 0.27, [122, 138, 84], ["a", "o"], (1, 0.8, 0), 1.2)
    elif action == "stagger":
        bellow(0, 1, [172, 108, 130, 62], ["ae", "a", "o", "u"], (1, 0.5, 0.85, 0.3, 0), 1.3, rough=1)
        add(out, 0.34, strike("stone", 117, 1.8), 1.4)
        scrape(0.3, 0.55, 0.6)
    elif action == "death":
        bellow(0, 1.15, [186, 172, 98, 42], ["ae", "a", "o", "u"], (1, 1, 0.6, 0.3, 0), 1.35, rough=1)
        for d in (0.78, 0.93):
            add(out, d, strike("stone", u(80, 125), 2), 1.7)
            add(out, d, piston(50, 0.1, 2), 1.6)
        grit(out, 0.78, 0.5, 48, 260, 3800, 0.7)
    return out


def caldera(action, tell):
    """The biggest lungs short of the coloso: a roar with fire in it, and rock shifting in the chest."""
    f = u(0.94, 1.06)
    out = blank(2.6)

    def roar(at, sec, pitch, vowels, swell, gain=1, **k):
        k = {"rough": 1, "growl": 0.85, "breath": 1, "tear": 3.4, "width": 1.4, "rattle": 24, **k}
        add(out, at, cry(sec, [p * f for p in pitch], vowels, 0.56 * f, swell, **k), gain)
        add(out, at + 0.012, cry(sec, [p * f * 1.52 for p in pitch], vowels, 0.74 * f, swell, **k), gain * 0.62)

    def furnace(at, sec, swell, gain):
        t = clock(sec)
        add(out, at, (air(t, 60, 420) + 0.5 * air(t, 420, 2600) * abs(wander(t, 33))) * shape(t, *swell), gain)

    def rocks(at, sec, n, gain):
        for d in u(0, sec, n):
            add(out, at + d, strike("stone", u(85, 340), 1.4), gain * u(0.4, 1))

    if action == "idle":
        roar(0, 1.05, [40, 52, 36], ["u", "o", "u"], (0, 1, 0.6, 0), 1, tear=2)
        furnace(0, 1.1, (0, 1, 0.4, 0), 0.16)
        rocks(0.1, 0.8, 3, 0.5)
    elif action == "spawn":
        add(out, 0, grave(0.8, 1, 0.7, 0), 1.2)
        rocks(0, 0.6, 9, 1)
        roar(0.35, 0.95, [38, 60, 74], ["u", "o", "a"], (0, 1, 0), 1)
    elif action == "alert":
        roar(0, 1.25, [66, 104, 96, 52], ["o", "a", "ae", "o"], (0.3, 1, 0.9, 0.5, 0), 1.4)
        furnace(0, 1.2, (0.3, 1, 0), 0.4)
    elif action == "windup":
        roar(0, tell * 0.96, [54, 84, 142], ["u", "a", "ae"], (0.4, 0.8, 1, 0.9), 1.4)
        add(out, 0, rasp(tell * 0.94, ["u", "x", "ae"], 0.66, (0.1, 0.5, 1, 1)), 0.7)
        furnace(0, tell * 0.95, (0.1, 0.4, 1), 0.5)
        rocks(0, tell * 0.8, 4, 0.6)
    elif action == "attack":
        blast(out, 0, 0.7, 1.3)
        add(out, 0.004, strike("stone", 84, 2), 1.6)
        roar(0, 0.6, [136, 104, 54], ["ae", "a", "o"], (1, 0.8, 0), 1.4)
        grit(out, 0.03, 0.6, 70, 230, 4800, 0.8)
    elif action == "hurt":
        add(out, 0, strike("stone", u(170, 240), 1.1), 1.1)
        roar(0, 0.32, [92, 104, 60], ["a", "o"], (1, 0.8, 0), 1.3)
    elif action == "stagger":
        roar(0, 1.2, [130, 78, 96, 44], ["ae", "a", "o", "u"], (1, 0.5, 0.9, 0.3, 0), 1.4)
        rocks(0.3, 0.7, 8, 1)
    elif action == "death":
        roar(0, 1.4, [144, 128, 70, 30], ["ae", "a", "o", "u"], (1, 1, 0.6, 0.3, 0), 1.5)
        for d in (0.72, 0.95, 1.2):
            add(out, d, piston(44, 0.11, 2), 1.5)
            rocks(d, 0.25, 7, 1.2)
        grit(out, 0.72, 0.9, 90, 180, 3600, 0.9)
    return out


def impact():
    """A round through dry bone: crack, splinters, dust."""
    out = blank(0.5)
    add(out, 0, knock(u(380, 520), 1.3), 2)
    add(out, 0.001, burst(0.07, 1200, 7000, 0.006), 1.3)
    add(out, 0.003, piston(92, 0.028, 2), 1.3)
    add(out, 0.004, strike("wood", u(190, 270), 0.5), 1.1)
    clatter(out, 0.012, 0.16, 7, 0.8, 600, 1900, 1.6)
    add(out, 0.01, burst(0.2, 400, 2600, 0.045, 0.01), 0.4)
    return room(out, "plaza", 0.15)


KINDS = {f.__name__: f for f in (descarnado, guerrero, sacerdote, astilla, cria, escudo, caldera)}
DEAD = ("descarnado", "guerrero", "sacerdote")
SPACES = {"sacerdote": ("chamber", 0.34), "escudo": ("court", 0.2), "caldera": ("court", 0.24)}


def speak(kind, action):
    out = KINDS[kind](action, TELLS[kind])
    add(out, 0, band(out, 1300, 5200), 1.3 if action == "windup" else 0.7)
    return room(out, *(("plaza", 0.1) if action == "step" else SPACES.get(kind, ("plaza", 0.17))))
