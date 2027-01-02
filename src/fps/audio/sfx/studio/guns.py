"""Guns, blasts and bullets, cut and layered from the real recordings in library.py. Nothing here is generated.

A take is a list of cuts. `cut` finds the hit near the given second, starts the cut on it, filters it, lets it
fade like the original or faster, and brings its loudest 50 ms to one level, so the gain of every layer is in dB.
"""

from fractions import Fraction
from functools import lru_cache

import numpy as np
from acoustics import RATE, band
from library import recording
from ringing import scan
from scipy import ndimage, signal

LEVELS = {
    "jaguar.fire": (-5.5, 8),
    "jaguar.switch": (-20, 4),
    "serpiente.fire": (-12, 10),
    "serpiente.start": (-18, 4),
    "serpiente.stop": (-19, 4),
    "serpiente.switch": (-20, 3),
    "eclipse.fire": (-7.5, 6),
    "eclipse.switch": (-18, 3),
    "explosion": (-8, 6),
    "dry": (-20, 4),
    "hit.stone": (-21, 8),
    "hit.earth": (-25, 6),
    "hit.grass": (-25, 6),
    "hit.wood": (-21, 6),
    "hit.armor": (-18, 6),
    "hit.flesh": (-18, 8),
    "hit.bone": (-18, 6),
    "hit.enemy": (-19, 6),
    "hit.kill": (-14, 6),
    "hit.weak": (-16, 4),
    "hit.ricochet": (-22, 6),
    "bullet.whiz": (-17, 6),
    "shell.brass.stone": (-31, 5),
    "shell.brass.earth": (-35, 4),
    "shell.hull.stone": (-28, 5),
    "shell.hull.earth": (-33, 4),
}
"""Loudest 50 ms in dB, and how many takes."""


def rms50(x):
    energy = np.cumsum(np.r_[0, x * x])
    width = min(len(x), RATE // 20)
    return np.sqrt(np.max(energy[width:] - energy[:-width]) / (RATE // 20))


def find(x, at):
    """The first sample of the hit near a second of a recording."""
    start = max(0, round((at - 0.02) * RATE))
    near = abs(x[start : start + round(0.09 * RATE)])
    return start + np.argmax(near > 0.3 * near.max())


def cut(key, at, seconds, channel=0, rate=1.0, low=30, high=20000, hold=None, decay=None, lead=0.001, snap=True, level=0):
    """`hold` and `decay` shorten it: full for `hold` seconds, then falling by e every `decay`. `rate` is playing speed."""
    x = recording(key)[channel]
    start = find(x, at) if snap else round(at * RATE)
    start = max(0, start - round(lead * RATE * rate))
    x = x[start : start + round(seconds * rate * RATE)]
    if rate != 1:
        ratio = Fraction(1 / rate).limit_denominator(64)
        x = signal.resample_poly(x, ratio.numerator, ratio.denominator)
    x = band(x, low, high)
    t = np.arange(len(x)) / RATE
    if decay:
        x = x * np.exp(-np.maximum(0, t - (hold or 0) - lead) / decay)
    tail = min(len(x) // 3, round(0.1 * RATE))
    x[-tail:] *= np.cos(np.linspace(0, np.pi / 2, tail)) ** 2
    x[:24] *= np.linspace(0, 1, 24)
    return x * 10 ** (level / 20) / rms50(x)


def stack(seconds, *layers):
    out = np.zeros(round(seconds * RATE))
    for at, x in layers:
        start = round(at * RATE)
        dest = out[start : start + len(x)]
        dest += x[: len(dest)]
    return out


def tilt(x, *points):
    """Equalizer: (Hz, dB) points, straight lines between them on a log scale, no smearing before the hit."""
    hz, gain = np.array(points, float).T
    size = 4096
    f = np.fft.rfftfreq(size, 1 / RATE)
    return shape_spectrum(x, np.interp(np.log(np.maximum(f, 10)), np.log(hz), gain), size)


def shape_spectrum(x, db, size):
    """Minimum-phase filter with this response."""
    cepstrum = np.fft.irfft(db * np.log(10) / 20, size)
    fold = np.zeros(size)
    fold[0] = 1
    fold[1 : size // 2] = 2
    fold[size // 2] = 1
    response = np.fft.irfft(np.exp(np.fft.rfft(cepstrum * fold)), size)
    return signal.fftconvolve(x, response[: size // 2])[: len(x)]


def outline(x, size=4096):
    """Smoothed spectrum in dB, a third of an octave wide, level removed."""
    power = signal.welch(x, RATE, nperseg=min(len(x), size), nfft=size)[1] + 1e-14
    f = np.fft.rfftfreq(size, 1 / RATE)
    grid = np.geomspace(30, 20000, 160)
    db = ndimage.gaussian_filter1d(10 * np.log10(np.interp(grid, f, power)), 5, mode="nearest")
    db -= np.average(db, weights=(grid > 80) & (grid < 6000))
    return np.interp(np.log(np.maximum(f, 30)), np.log(grid), db)


def alike(takes, strength=0.8, reach=9):
    """Brings different recordings towards their common tone, so they are one gun."""
    outlines = [outline(x) for x in takes]
    middle = np.mean(outlines, axis=0)
    return [shape_spectrum(x, np.clip(strength * (middle - o), -reach, reach), 4096) for x, o in zip(takes, outlines)]


def press(x, drive):
    """Tape-like saturation: thicker, and the crack no longer towers over the body."""
    return np.tanh(x * drive) / drive


def jaguar():
    """Crack: eight shots of four 12 gauges, close. Body: a Nova and a Mossberg from a few metres, a SPAS-12 with heavy
    loads, and a field gun below 200 Hz. Pump: a Remington 870 in a studio, slowed down, over a Winchester 1897."""
    near = [
        ("nova-near", 0.43), ("nova-near", 3.46), ("mossberg-near", 1.70), ("mossberg-near", 4.96),
        ("model12-near", 0.84), ("model12-near", 7.44), ("daly-near", 0.46), ("daly-near", 3.07),
    ]  # fmt: skip
    mid = [
        ("nova-mid", 0.69, 0), ("nova-mid", 3.71, 0), ("mossberg-mid", 0.79, 0), ("mossberg-mid", 4.57, 0),
        ("nova-mid", 3.71, 1), ("nova-mid", 0.69, 1), ("mossberg-mid", 7.95, 0), ("mossberg-mid", 4.57, 1),
    ]  # fmt: skip
    racks = [4.79, 7.08, 9.22, 10.38, 13.95, 15.03, 16.13, 17.82]
    old_racks = [(0.285, 0.525), (4.505, 4.815), (8.445, 9.135)]
    crack = alike([cut(k, t, 0.1, low=700, hold=0.014, decay=0.02) for k, t in near])
    body = alike([cut(k, t, 0.12, c, low=32, high=5200, hold=0.03, decay=0.022) for k, t, c in mid])
    thick = alike(
        [
            cut("spas12", [3.02, 4.78][i % 2], 0.3, rate=[0.86, 0.92, 0.8, 0.97][i // 2], low=60, high=6000, hold=0.06, decay=0.055)
            for i in range(8)
        ]
    )
    weight = [cut("field-gun", 0.05, 0.3, rate=r, low=34, high=230, hold=0.07, decay=0.05) for r in (1, 1.08, 0.94, 1.12, 0.97, 1.05, 0.91, 1.15)]
    tails = alike([cut(k, t + 0.045, 0.46, low=90, high=3200, snap=False, decay=0.15) for k, t in near])
    takes = []
    for i in range(8):
        shot = stack(0.95, (0, 1.6 * crack[i]), (0, 1.75 * body[i]), (0.001, 1.25 * thick[i]), (0.002, 1.1 * weight[i]), (0.05, 0.23 * tails[i]))
        shot = tilt(press(shot, 0.55), (40, 2), (110, 3), (300, 0.5), (520, -1.5), (900, 0.5), (2400, 4), (6000, 4), (14000, 2))
        shot /= rms50(shot)
        # The viewmodel has the slide open at 0.42 s and shut at 0.61 s; these racks take 0.2 s between the two.
        back, shut = old_racks[i % 3]
        pump = stack(
            0.95,
            (0.335, cut("remington-pump", racks[i] - 0.075, 0.5, rate=0.96, low=110, high=7500, snap=False, level=-14)),
            (0.395, cut("winchester-pump", back, 0.09, rate=0.62, low=70, high=2600, snap=False, decay=0.03, level=-17)),
            (0.588, cut("winchester-pump", shut, 0.2, rate=0.58, low=60, high=2600, snap=False, hold=0.03, decay=0.04, level=-13)),
            (0.592, cut("barrett-bolt", 0.585, 0.16, rate=0.8, low=70, high=3000, snap=False, decay=0.05, level=-16)),
        )
        takes.append(shot + tilt(pump, (60, 3), (300, 3), (1500, 0), (5000, -4), (12000, -9)))
    return takes


SHOTS = [1.296, 1.577, 1.842, 2.142, 2.466, 2.764, 3.202, 3.481, 4.297, 4.794]


def serpiente():
    """Ten shots of one real Gatling gun, close, with the crack of a 7.62x54R rifle and the barrels of an M134 turning."""
    snaps = [1.03, 5.02, 9.16, 14.14]
    gatling = alike([cut("gatling", t, 0.15, i % 2, low=45, high=12000, hold=0.03, decay=0.022) for i, t in enumerate(SHOTS)])
    crack = alike([cut("mosin-near", snaps[i % 4], 0.07, i // 4 % 2, rate=1 + 0.02 * (i // 4), low=900, hold=0.006, decay=0.01) for i in range(10)])
    body = alike([cut("mosin-mid", [1.14, 6.10, 10.74][i % 3], 0.1, rate=0.86 + 0.02 * (i // 3), low=40, high=900, hold=0.03, decay=0.02) for i in range(10)])
    takes = []
    for i in range(10):
        barrels = cut("minigun", 0.66 + 0.022 * i, 0.16, i % 2, low=250, high=9000, snap=False, decay=0.07, level=-17)
        shot = press(stack(0.24, (0, 1.2 * gatling[i]), (0, 1.0 * crack[i]), (0.001, 0.7 * body[i])), 0.5)
        takes.append(tilt(shot, (45, -2), (100, 2), (320, 0), (520, -3), (1200, 0), (2800, 3), (7000, 2), (14000, 0)) + stack(0.24, (0.004, barrels)))
    return takes


def serpiente_start():
    """The M134's barrels from still to full speed, before its first round: 0.42 s in the recording as in the game."""
    return [
        stack(
            0.5,
            (0, cut("minigun", 0.545, 0.45, i % 2, rate=r, low=90, high=10000, snap=False)),
            (0.005, cut("uzi-bolt", t, 0.09, rate=0.7, low=120, high=5000, decay=0.03, level=-3)),
        )
        for i, (r, t) in enumerate([(0.96, 3.14), (1, 3.5), (0.92, 2.05), (1.04, 3.14)])
    ]


def serpiente_stop():
    """The same gun letting go, then the last clicks of the Gatling's barrels."""
    takes = []
    for i, r in enumerate([0.96, 1, 0.92, 1.03]):
        turn = cut("minigun", 31.47, 1.1, i % 2, rate=r, low=130, high=10000, snap=False)
        t = np.arange(len(turn)) / RATE
        turn *= np.exp(-np.maximum(0, t - 0.5) / 0.35)
        clicks = [(0.62 + 0.03 * i, 6.07), (0.77 + 0.03 * i, 6.23), (0.95 + 0.03 * i, 6.52)]
        takes.append(
            stack(1.25, (0, turn), *[(d, cut("gatling", at, 0.08, low=300, high=7000, decay=0.02, level=-14 - 3 * k)) for k, (d, at) in enumerate(clicks)])
        )
    return takes


def eclipse():
    """Real launchers: grenades leaving a Mk 19, an RPG, a cannon, with a field gun for the weight, then a heavy bolt."""
    mk19 = [3.08, 5.189, 7.988, 9.472, 10.292, 11.514]
    rpg = [0.117, 3.985, 7.883]
    guns = [("cannon", 0.17), ("cannon", 6.41), ("artillery", 7.40), ("artillery", 19.72), ("artillery", 37.52), ("artillery", 15.42)]
    thump = alike([cut("mk19", t, 0.28, rate=0.72, low=34, high=5200, hold=0.08, decay=0.06) for t in mk19])
    roar = alike([cut("rpg", rpg[i % 3], 0.9, i // 3, rate=0.84 + 0.05 * (i // 3), low=70, high=9000, hold=0.12, decay=0.17) for i in range(6)])
    boom = alike([cut(k, t, 0.6, rate=0.85, low=36, high=7000, hold=0.06, decay=0.11) for k, t in guns])
    takes = []
    for i in range(6):
        weight = cut("field-gun", 0.05, 0.6, rate=[0.72, 0.78, 0.69, 0.75, 0.81, 0.7][i], low=30, high=1500, hold=0.1, decay=0.1)
        shot = press(stack(1.15, (0, 1.2 * thump[i]), (0, 0.7 * roar[i]), (0, 1.0 * boom[i]), (0.001, 1.9 * weight)), 0.5)
        shot = tilt(shot, (35, 1), (90, 3), (300, 0), (600, -3), (1500, 0), (3500, 2), (9000, 1))
        shot /= rms50(shot)
        bolt = cut("barrett-bolt", 0.44, 0.34, rate=[0.74, 0.8, 0.77, 0.71, 0.83, 0.75][i], low=60, high=5000, snap=False, level=-17)
        takes.append(stack(1.15, (0, shot), (0.45, bolt)))
    return takes


def explosion():
    """Blasts: 4 kg of TNT, a tree blown apart, three charges with debris and two heavy guns; then rocks coming down."""
    blasts = [("tnt", 2.18, 0), ("debris-blasts", 0.01, 0), ("tannerite", 0.0, 0), ("debris-blasts", 3.0, 0), ("artillery", 7.40, 0), ("debris-blasts", 8.0, 0)]
    other = [("cannon", 0.17), ("artillery", 37.52), ("artillery", 19.72), ("cannon", 6.41), ("tnt", 2.18), ("artillery", 22.28)]
    main = alike([cut(k, t, 1.5, c, rate=0.86, low=32, high=11000, hold=0.16, decay=0.24) for k, t, c in blasts])
    second = alike([cut(k, t, 0.8, rate=0.74, low=32, high=5000, hold=0.1, decay=0.15) for k, t in other])
    cracks = alike([cut(k, t, 0.12, low=900, hold=0.012, decay=0.02) for k, t in [("tikka-mid", 0.75), ("mosin-mid", 1.14), ("mosin-mid", 6.1), ("tikka-mid", 5.38), ("nova-mid", 0.69), ("mossberg-mid", 0.79)]])
    falls = [
        [("rocks-piled", 3.92, 0.9), ("gravel", 2.37, 1)], [("rocks-thrown", 24.68, 1), ("tannerite", 1.05, 0.9)],
        [("rocks-piled", 20.33, 0.8), ("gravel", 0.45, 1)], [("rocks-thrown", 20.6, 1), ("gravel", 11.65, 0.9)],
        [("rocks-piled", 25.58, 0.9), ("tannerite", 2.55, 0.9)], [("rocks-thrown", 28.45, 1), ("gravel", 2.37, 0.9)],
    ]  # fmt: skip
    takes = []
    for i in range(6):
        deep = cut("field-gun", 0.05, 0.9, rate=[0.55, 0.6, 0.52, 0.58, 0.5, 0.62][i], low=28, high=700, hold=0.14, decay=0.16)
        blast = press(stack(1.75, (0, 1.3 * main[i]), (0, 1.0 * second[i]), (0, 1.1 * cracks[i]), (0.002, 2.1 * deep)), 0.5)
        blast = tilt(blast, (30, 2), (80, 3), (300, 0), (600, -2), (2500, 1), (8000, 0))
        blast /= rms50(blast)
        debris = [(0.26 + 0.2 * j, cut(k, t, s, rate=0.72, low=120, high=6500, snap=False, level=-13 - 2 * j)) for j, (k, t, s) in enumerate(falls[i])]
        takes.append(stack(1.75, (0, blast), *debris))
    return takes


def dull(takes, amount=1):
    """Heavier: takes the glitter off."""
    return [tilt(x, (60, 3 * amount), (400, 2 * amount), (1500, 0), (4000, -5 * amount), (10000, -11 * amount)) for x in takes]


def jaguar_switch():
    """The slide shut hard, over the grab of a hand on a heavy action."""
    return [
        stack(
            0.34,
            (0, cut("barrett-bolt", 0.44, 0.09, rate=0.9, low=90, high=3500, snap=False, level=-9)),
            (0.055, cut("remington-pump", t - 0.07, 0.28, rate=0.9, low=110, high=7000, snap=False)),
            (0.118, cut("winchester-pump", w, 0.16, rate=0.58, low=60, high=2600, hold=0.02, decay=0.035, level=-2)),
        )
        for t, w in [(4.99, 0.54), (7.28, 4.83), (9.42, 9.15), (15.25, 0.54)]
    ]


def serpiente_switch():
    return [
        stack(
            0.36,
            (0, cut("uzi-bolt", a, 0.1, rate=0.72, low=90, high=6000, hold=0.02, decay=0.03, level=-3)),
            (0.03, cut("minigun", 0.56 + 0.03 * i, 0.2, i % 2, rate=0.8, low=90, high=7000, snap=False, decay=0.08, level=-4)),
            (0.15, cut("barrett-bolt", 0.58, 0.2, rate=r, low=70, high=6000, snap=False, hold=0.04, decay=0.05)),
        )
        for i, (a, r) in enumerate([(2.05, 0.9), (3.5, 0.84), (3.14, 0.95)])
    ]


def eclipse_switch():
    return [
        stack(
            0.5,
            (0, cut("barrett-bolt", 0.19, 0.18, rate=r, low=50, high=4500, snap=False, level=-4)),
            (0.19, cut("barrett-bolt", 0.57, 0.28, rate=r - 0.1, low=45, high=4500, snap=False, hold=0.05, decay=0.07)),
            (0.2, cut("bag-drops", b, 0.2, rate=0.8, low=40, high=500, decay=0.05, level=-3)),
        )
        for r, b in [(0.72, 12.84), (0.67, 21.24), (0.77, 26.64)]
    ]


def dry():
    """The hammer of a Winchester 1897 falling on nothing."""
    return [cut("winchester-pump", t, 0.16, rate=r, low=120, high=7000, hold=0.01, decay=0.022) for t, r in [(2.27, 0.8), (6.39, 0.86), (10.26, 0.76), (2.27, 0.91)]]


def stone():
    """A rock thrown hard on rock, a chip flying off, and grit falling."""
    hits = [1.56, 4.11, 5.36, 12.40, 13.62, 17.92, 30.51, 32.44]
    chips = [0.76, 10.42, 16.69, 20.33, 25.58, 13.32, 27.95, 3.92]
    falls = [0.52, 2.45, 7.2, 11.72, 0.6, 2.55, 7.35, 11.85]
    takes = alike(
        [
            stack(
                0.34,
                (0, cut("rocks-thrown", hits[i], 0.2, rate=[0.8, 0.86][i % 2], low=90, hold=0.02, decay=0.03)),
                (0, cut("rocks-piled", chips[i], 0.1, rate=1.25, low=900, decay=0.014, level=-3)),
                (0, cut("rock-on-wood-1", 0.04, 0.05, rate=0.6, low=60, high=600, level=-5)),
                (0.035, cut("gravel", falls[i], 0.26, rate=1.1, low=900, high=11000, snap=False, decay=0.09, level=-17)),
            )
            for i in range(8)
        ],
        0.6,
    )
    return [tilt(x, (100, 3), (400, 0), (1500, 1), (5000, 4), (12000, 3)) for x in takes]


def earth(grass=False):
    """Sticks driven into soil over a heavy bag landing, and the crumbs; on grass, a bush beaten once as well."""
    sticks = [3.77, 5.48, 10.28, 13.58, 8.72, 12.09]
    thuds = [2.86, 4.25, 6.05, 11.36, 15.05, 2.86]
    takes = []
    for i in range(6):
        layers = [
            (0, cut("sticks-in-dirt", sticks[i], 0.22, rate=0.78 if grass else 0.7, low=70, hold=0.02, decay=0.05)),
            (0, cut("grass-thuds", thuds[i], 0.14, rate=1.0 + 0.06 * i, low=45, high=700, hold=0.02, decay=0.03, level=-1)),
            (0.03, cut("gravel", [5.62, 7.3, 11.8][i % 3], 0.2, rate=0.8, low=700, high=6000, snap=False, decay=0.06, level=-18 if grass else -12)),
        ]
        if grass:
            layers.append((0.002, cut("bush", 0.03 + 0.018 * i, 0.24, i % 2, rate=1.1, low=900, high=12000, snap=False, decay=0.06, level=-6)))
        takes.append(stack(0.3, *layers))
    return alike(takes, 0.5)


def wood():
    splits = [4.75, 1.01, 10.09, 13.13, 12.74, 16.67]
    return alike(
        [
            stack(
                0.3,
                (0, cut(f"rock-on-wood-{i % 4 + 1}", [0.04, 0.17, 0.07, 0.09][i % 4], 0.09, rate=0.62 + 0.03 * i, low=70)),
                (0.002, cut("plywood", splits[i], 0.26, rate=0.9, low=150, high=9000, hold=0.03, decay=0.05, level=-3)),
                (0, cut("grass-thuds", 2.86, 0.1, rate=1.3, low=60, high=500, decay=0.03, level=-5)),
            )
            for i in range(6)
        ],
        0.6,
    )


def armor():
    """Bullets on plate, choked before they ring, with the thud of a heavy iron behind them."""
    plates = [4.46, 7.28, 10.56, 12.41, 14.37, 17.52]
    return alike(
        [
            stack(
                0.3,
                (0, cut("metal-hits", plates[i], 0.16, rate=0.62, low=140, high=9000, hold=0.008, decay=0.02)),
                (0, cut("clank", 0.107, 0.08, rate=0.55 + 0.03 * i, low=250, high=7000, decay=0.013, level=-4)),
                (0, cut("metal-thud", 0.19, 0.16, rate=1.3 + 0.07 * i, low=50, high=900, hold=0.02, decay=0.03, level=-2)),
                (0.002, cut("rocks-thrown", [12.4, 13.62, 30.51][i % 3], 0.1, rate=0.7, low=300, decay=0.02, level=-7)),
            )
            for i in range(6)
        ],
        0.6,
    )


WET = [("meat-crush", 0.01, 0.9), ("heart", 0.005, 1.0), ("mince", 0.07, 0.8), ("meat-slime-1", 0, 0.8), ("meat-slime-2", 0, 0.75), ("meat-slime-3", 0, 0.8), ("gore", 11.66, 0.9), ("gore", 9.38, 0.8)]


def flesh():
    """Meat dropped and crushed, a wet slap on top and the squelch after."""
    after = [5.35, 5.9, 6.75, 7.85, 8.9, 3.6, 4.1, 2.3]
    return alike(
        [
            stack(
                0.36,
                (0, cut(k, t, 0.24, rate=r, low=60, high=10000, hold=0.03, decay=0.045)),
                (0, cut("meat-in-dirt", 0.17, 0.2, rate=1.25 + 0.05 * (i % 4), low=45, high=420, hold=0.05, decay=0.03, level=-1)),
                (0, cut("meat-slime-" + str(i % 3 + 1), 0, 0.08, rate=1.15, low=700, decay=0.016, level=-3)),
                (0.05, cut("chicken-slime", after[i], 0.26, i % 2, rate=0.85, low=500, high=9000, snap=False, decay=0.1, level=-13)),
            )
            for i, (k, t, r) in enumerate(WET)
        ],
        0.6,
    )


CRACKS = [("small-bones", 1.15), ("celery", 0.36), ("celery", 4.66), ("celery", 7.74), ("chicken-bones", 51.85), ("celery", 7.06)]


def bone():
    """A chicken's bones and celery snapped next to the microphone, slowed down to the size of a skeleton."""
    return alike(
        [
            stack(
                0.26,
                (0, cut(k, t, 0.15, rate=0.55 + 0.03 * (i % 3), low=160, high=9000, hold=0.01, decay=0.025)),
                (0.018 + 0.004 * i, cut("sinews", [2.07, 11.18, 15.45][i % 3], 0.07, rate=0.6, low=300, high=9000, decay=0.02, level=-6)),
                (0, cut("rock-on-wood-2", 0.17, 0.08, rate=0.5, low=90, high=900, level=-4)),
                (0.05 + 0.005 * i, cut("chicken-bones", [16.62, 4.82, 5.61][i % 3], 0.1, rate=0.7, low=400, high=9000, decay=0.03, level=-10)),
            )
            for i, (k, t) in enumerate(CRACKS)
        ],
        0.6,
    )


def enemy():
    """Heard with every round that lands: short, low and dull."""
    return alike(
        [
            stack(
                0.13,
                (0, cut("meat-in-dirt", 0.17, 0.1, rate=1.7 + 0.08 * i, low=60, high=900, hold=0.02, decay=0.014)),
                (0, cut("meat-slime-" + str(i % 3 + 1), 0, 0.06, rate=[0.9, 1.05][i // 3], low=300, high=6500, decay=0.011, level=-2)),
            )
            for i in range(6)
        ],
        0.6,
    )


def kill():
    """Bone giving way inside meat."""
    return alike(
        [
            stack(
                0.34,
                (0, cut(*CRACKS[i], 0.14, rate=0.5, low=130, high=8000, hold=0.01, decay=0.025)),
                (0, cut("meat-in-dirt", 0.17, 0.26, rate=1.0 + 0.05 * i, low=38, high=600, hold=0.06, decay=0.035, level=1)),
                (0.028, cut(*CRACKS[(i + 2) % 6], 0.12, rate=0.62, low=200, high=8000, decay=0.025, level=-4)),
                (0.03, cut(WET[i][0], WET[i][1], 0.2, rate=0.8, low=150, high=7000, decay=0.05, level=-6)),
            )
            for i in range(6)
        ],
        0.6,
    )


def weak():
    return alike(
        [
            stack(
                0.2,
                (0, cut(*CRACKS[i], 0.1, rate=0.68, low=250, high=9000, hold=0.008, decay=0.018)),
                (0, cut("meat-in-dirt", 0.17, 0.12, rate=1.5 + 0.08 * i, low=60, high=800, hold=0.02, decay=0.02, level=-1)),
                (0.03, cut("meat-slime-" + str(i % 3 + 1), 0, 0.07, rate=1.0, low=300, decay=0.015, level=-4)),
            )
            for i in range(4)
        ],
        0.6,
    )


def ricochet():
    """A .22 on a range and in a desert: the bullet coming off the ground, cut after the shot itself."""
    spots = [("ricochets-22", 0.425), ("ricochets-22", 3.012), ("ricochets-22", 1.918), ("ricochets-desert", 2.035), ("ricochets-desert", 1.185), ("ricochet-desert", 0.204)]
    return [
        stack(
            0.55,
            (0, cut(k, t, 0.5, rate=r, low=800, high=12000, snap=False, hold=0.03, decay=0.13)),
            (0, cut("rocks-piled", [0.76, 10.42, 16.69][i % 3], 0.08, rate=0.95, low=250, decay=0.014, level=-3)),
        )
        for i, ((k, t), r) in enumerate(zip(spots, [0.86, 0.8, 0.9, 0.82, 0.9, 0.78]))
    ]


def whiz():
    """Bamboo and a whip swung past the microphone, sped up to a bullet's pace. The pass is 70 ms in."""
    takes = []
    for i, t in enumerate([3.51, 10.331, 11.524, 12.552, 6.957, 2.378]):
        rate = 1.7 + 0.08 * i
        swing = cut("bamboo", t - 0.07 * rate, 0.24, i % 2, rate=rate, low=260, high=15000, snap=False)
        lash = cut("whip", 0.1 - 0.07, 0.3, i % 2, rate=0.9 + 0.05 * i, low=900, high=14000, snap=False, decay=0.07, hold=0.07, level=-4)
        takes.append(stack(0.32, (0, swing), (0, lash)))
    return [tilt(x, (200, -3), (800, 0), (3000, 4), (9000, 6)) for x in alike(takes, 0.9, 15)]


def brass(ground):
    drops = [(2.9, 0.42), (5.18, 0.36), (7.09, 0.42), (8.89, 0.4), (0.46, 0.36)]
    if ground == "stone":
        return [
            stack(
                0.45,
                (0, cut("brass-wood", t, s, rate=0.94 + 0.03 * i, low=700, high=9000, decay=0.12)),
                (0, cut("brass-tile", [19.02, 20.98, 16.86][i % 3], 0.2, rate=0.8, low=1500, high=7000, decay=0.03, level=-4)),
            )
            for i, (t, s) in enumerate(drops)
        ]
    return [
        stack(
            0.2,
            (0, cut("sticks-in-dirt", [5.48, 13.58, 8.72, 12.09][i], 0.1, rate=1.3, low=250, high=5000, decay=0.02)),
            (0.002, cut("brass-wood", drops[i][0], 0.06, rate=0.9, low=900, high=5000, decay=0.01, level=-9)),
        )
        for i in range(4)
    ]


def hull(ground):
    drops = [1.09, 2.72, 4.50, 8.15, 10.34]
    if ground == "stone":
        takes = [cut("hulls", t, 0.62, rate=0.9 + 0.02 * i, low=250, high=6500, decay=0.16) for i, t in enumerate(drops)]
        # Their brass end hums near 1.2 kHz.
        return [tilt(x, (700, 0), (1150, -9), (1900, 0), (3000, 0), (6000, -5)) for x in takes]
    return [
        stack(
            0.22,
            (0, cut("sticks-in-dirt", [3.77, 10.28, 13.58, 5.48][i], 0.12, rate=0.95, low=120, high=3500, decay=0.03)),
            (0.002, cut("hulls", drops[i], 0.08, rate=0.8, low=300, high=3000, decay=0.014, level=-6)),
        )
        for i in range(4)
    ]


RECIPES = {
    "jaguar.fire": jaguar,
    "jaguar.switch": lambda: dull(jaguar_switch(), 1.3),
    "serpiente.fire": serpiente,
    "serpiente.start": lambda: dull(serpiente_start(), 0.6),
    "serpiente.stop": serpiente_stop,
    "serpiente.switch": lambda: dull(serpiente_switch(), 1),
    "eclipse.fire": eclipse,
    "eclipse.switch": lambda: dull(eclipse_switch(), 0.8),
    "explosion": explosion,
    "dry": lambda: dull(dry(), 1.4),
    "hit.stone": stone,
    "hit.earth": earth,
    "hit.grass": lambda: earth(grass=True),
    "hit.wood": wood,
    "hit.armor": armor,
    "hit.flesh": lambda: dull(flesh(), 0.8),
    "hit.bone": bone,
    "hit.enemy": lambda: dull(enemy(), 0.6),
    "hit.kill": lambda: dull(kill(), 0.4),
    "hit.weak": lambda: dull(weak(), 0.7),
    "hit.ricochet": ricochet,
    "bullet.whiz": whiz,
    "shell.brass.stone": lambda: dull(brass("stone"), 1),
    "shell.brass.earth": lambda: brass("earth"),
    "shell.hull.stone": lambda: hull("stone"),
    "shell.hull.earth": lambda: hull("earth"),
}


def finish(x, db):
    """To its level, under the ceiling, without rumble."""
    ceiling = 0.77
    x = signal.sosfilt(signal.butter(2, 28, "highpass", fs=RATE, output="sos"), x)
    loud = np.flatnonzero(abs(x) > max(abs(x)) * 0.001)
    x = x[: min(len(x), loud[-1] + 1200)]
    fade = min(len(x) // 4, 1400)
    x[-fade:] *= np.cos(np.linspace(0, np.pi / 2, fade)) ** 2
    gain = 10 ** (db / 20) / rms50(x)
    for _ in range(12):
        y = ceiling * np.tanh(gain * x / ceiling)
        gain *= 10 ** (db / 20) / rms50(y)
    y = scan(y, RATE, suppress=True)
    return y * min(1, 0.89 / max(abs(signal.resample_poly(y, 4, 1))))


@lru_cache(None)
def takes(name):
    db, count = LEVELS[name]
    made = RECIPES[name]()
    assert len(made) == count, name
    return [finish(x, db) for x in made]
