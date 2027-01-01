"""A living throat and dry bone: the instruments of the dead and of the remade beasts (see crypt.py)."""

import numpy as np

from acoustics import (
    RATE,
    add,
    air,
    burst,
    clock,
    piston,
    rng,
    shape,
    strike,
    tau,
    u,
    unit,
    wander,
)

VOWELS = {
    "a": (730, 1120, 2440, 3400, 4500),
    "ae": (660, 1690, 2410, 3500, 4600),
    "e": (510, 1780, 2480, 3500, 4600),
    "i": (300, 2180, 2950, 3600, 4700),
    "o": (480, 860, 2350, 3250, 4300),
    "u": (320, 760, 2200, 3200, 4200),
    "x": (560, 1400, 2100, 3300, 4400),
}


def tract(x, vowels, scale=1, width=1, lips=1):
    """Five moving resonances in a row. `scale` under 1 is a longer, bigger head; `width` over 1 is torn tissue."""
    size, hop = 1024, 256
    x = np.pad(x, (size, 2 * size))
    starts = np.arange(0, len(x) - size, hop)
    window = np.hanning(size + 1)[:size]
    f = np.fft.rfftfreq(2 * size, 1 / RATE)
    at = np.linspace(0, 1, len(vowels))
    now = np.clip((starts - size / 2) / (len(x) - 3 * size), 0, 1)
    marks = np.array([VOWELS[v] for v in vowels]) * scale
    spectrum = np.fft.rfft(x[starts[:, None] + np.arange(size)] * window, 2 * size, axis=1)
    for i, b in enumerate((70, 95, 150, 240, 330)):
        centre = np.interp(now, at, marks[:, i])[:, None]
        spectrum *= centre**2 / (centre**2 - f**2 + 1j * b * width * f)
    spectrum *= (1 + (f / (2600 * scale)) ** 2) ** 1.5 * np.minimum(1, f / 60) ** lips
    out = np.zeros(len(x) + size)
    for start, frame in zip(starts, np.fft.irfft(spectrum, axis=1)):
        out[start : start + 2 * size] += frame
    return unit(out[size : len(x) - 2 * size])


def folds(t, pitch, rough=0.5, fry=0, growl=0, breath=0.3):
    """Vocal folds cycle by cycle. `rough`: uneven cycles and every second one weak; `fry`: cycles that fail to
    come; `growl`: the false folds beating at a third of the rate; `breath`: air torn through the gap."""
    drift = 1 + 0.018 * wander(t, 9) + 0.05 * rough * wander(t, 41)
    turns = np.cumsum(pitch * np.clip(drift, 0.5, 1.6)) / RATE
    cycle = turns.astype(int)
    n = cycle[-1] + 2
    part = turns - cycle
    strength = 1 + 0.35 * rough * rng.normal(size=n)
    strength[::2] *= 1 - 0.55 * rough
    strength *= u(0, 1, n) > fry
    gap = np.clip(0.62 - 0.1 * rough + 0.08 * u(-1, 1, n), 0.3, 0.9)[cycle]
    flow = np.where(part < gap, (2 * part * gap - 3 * part**2) / gap**2, 0)
    beat = 0.5 + 0.5 * np.cos(tau * turns / 3 + 0.8 * wander(t, 13))
    flow *= np.clip(strength, 0, 2)[cycle] * (1 - min(0.95, growl) * beat**1.5)
    gate = np.where(part < gap, 0.35 + part / gap, 0.25) * (1 - 0.7 * min(1, growl) * beat)
    return unit(flow) * (1 - min(0.9, breath * 0.6)) + breath * gate * air(t, 300, 11000)


def cry(sec, pitch, vowels, scale=1, swell=(0, 1, 0), rough=0.5, fry=0, growl=0, breath=0.3, tear=1.5, width=1.3, rattle=0):
    """One utterance. `tear`: how far the throat is pushed past clean; `rattle`: loose flesh flapping, in Hz."""
    t = clock(sec)
    x = tract(folds(t, shape(t, *pitch), rough, fry, growl, breath), vowels, scale, width)
    if rattle:
        flap = np.cumsum(rattle * np.clip(1 + 0.3 * wander(t, 19), 0.3, 2)) / RATE
        x *= 0.22 + 1.25 * (0.5 + 0.5 * np.cos(tau * flap)) ** 1.6
    x = np.tanh(x * tear * (0.55 + 0.45 * shape(t, *swell))) / np.tanh(tear)
    return x * shape(t, *swell) * np.minimum(1, (sec - t) * 90)


def rasp(sec, vowels, scale=1, swell=(0, 1, 0), width=1.5, catch=0.5):
    """Breath alone, dragged over dry tissue: it sticks and lets go."""
    t = clock(sec)
    grain = np.clip(1 + catch * 1.3 * wander(t, 47) + catch * wander(t, 170), 0, 3) ** 1.4
    return tract(air(t, 260, 9500) * grain, vowels, scale, width) * shape(t, *swell) * np.minimum(1, (sec - t) * 90)


def knock(hz, damp=1):
    """Dry bone on bone: a few dead modes, no ring."""
    t = clock(0.07)
    x = np.zeros_like(t)
    for ratio, a, ring in [(1, 1, 0.0075), (1.72, 0.9, 0.0052), (2.61, 0.66, 0.0037), (3.94, 0.45, 0.0024), (5.7, 0.3, 0.0016)]:
        f = hz * ratio * u(0.94, 1.06)
        x += a * u(0.5, 1.2) * np.sin(tau * f * t + u(0, 1)) * np.exp(-t / (ring * damp * u(0.8, 1.25)))
    x += 1.6 * air(t, hz * 0.8, min(12000, hz * 9)) * np.exp(-t / 0.0011)
    x += 0.8 * np.sin(tau * hz * 0.31 * t) * np.exp(-t / (0.011 * damp))
    return x * -np.expm1(-t / 0.00006)


def clatter(out, at, sec, n, gain, low=520, high=1500, lean=1.0):
    """A loose skeleton shaken: knocks in twos and threes. `lean` over 1 crowds them to the start, under 1 to the end."""
    for d in u(0, 1, n) ** lean * sec:
        hz = np.exp(u(np.log(low), np.log(high)))
        loud = gain * u(0.3, 1)
        for k in range(1 + int(u(0, 2.6))):
            add(out, at + d + k * u(0.011, 0.027), knock(hz * u(0.85, 1.2)), loud * 0.68**k)


def jaw(out, at, gain, size=1):
    """Teeth shut: two rows a hair apart, and the hollow of the skull behind them."""
    for d, hz, a in [(0, 1240, 1), (0.0035, 1710, 0.75), (0.009, 840, 0.9)]:
        add(out, at + d, knock(hz / size * u(0.94, 1.06), 1.15), gain * a)
    add(out, at, burst(0.06, 1500, 7800, 0.0045), gain * 1.3)
    add(out, at + 0.002, strike("wood", 310 / size, 0.4), gain * 0.9)
    add(out, at + 0.002, piston(128 / size, 0.017, 1.4), gain * 0.9)


def tread(out, at, gain, weight=1):
    """A bare heel bone on stone, and the ankle following."""
    add(out, at, knock(430 / weight, 1.3), gain)
    add(out, at, strike("stone", u(210, 290) / weight, 0.7), gain * 0.55)
    add(out, at + 0.001, piston(82 / weight, 0.024, 1.2), gain * 0.7 * weight)
    add(out, at + u(0.045, 0.07), knock(u(700, 980) / weight), gain * 0.55)
    clatter(out, at + 0.02, 0.12, 4, gain * 0.28, 800, 1900, 1.5)


def sweep(sec, low, high, peak=0.5, teeth=0):
    """Something heavy and sharp through the air. `teeth` is the edge tearing it."""
    t = clock(sec)
    k = np.clip(t / sec, 0, 1)
    rise = np.where(k < peak, (k / peak) ** 2.2, np.exp(-5 * (k - peak) / (1 - peak)))
    x = air(t, low * 0.35, low) * 0.9 + air(t, low, high) * rise
    if teeth:
        x += teeth * air(t, high * 0.7, high * 2) * rise**1.5 * np.clip(0.5 + 0.8 * wander(t, 190), 0, 2)
    return x * rise


def grave(sec, *swell):
    """Earth moving from below."""
    t = clock(sec)
    x = air(t, 34, 120) + 0.5 * air(t, 120, 480) * np.clip(0.6 + 0.6 * wander(t, 23), 0, 2)
    return x * shape(t, *swell)

