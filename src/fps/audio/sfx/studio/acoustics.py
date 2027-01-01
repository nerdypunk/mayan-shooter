from functools import lru_cache

import numpy as np
from scipy import signal

RATE = 48000
tau = 2 * np.pi
rng = np.random.default_rng()
u = rng.uniform


def clock(seconds):
    return np.arange(round(seconds * RATE)) / RATE


def unit(x):
    return x / max(1e-10, np.sqrt(np.mean(x * x)))


def band(x, low, high):
    return signal.sosfilt(signal.butter(2, [low, min(21000, high)], "bandpass", fs=RATE, output="sos"), x)


def air(t, low, high):
    return unit(band(rng.normal(size=len(t)), low, high))


def wander(t, hz):
    knots = np.arange(0, t[-1] + 2 / hz, 1 / hz)
    return np.interp(t, knots, rng.normal(size=len(knots)))


def env(t, attack, decay):
    return -np.expm1(-t / attack) * np.exp(-t / decay)


def shape(t, *values):
    return np.interp(t, np.linspace(0, t[-1], len(values)), values)


def phase(freq):
    return tau * np.cumsum(freq) / RATE


def add(out, at, x, gain=1):
    start = round(at * RATE)
    dest = out[start : start + len(x)]
    dest += gain * x[: len(dest)]


def blank(seconds):
    return np.zeros(round(seconds * RATE))


def burst(seconds, low, high, decay, attack=0.0002):
    t = clock(seconds)
    return air(t, low, high) * env(t, attack, decay)


def piston(freq, decay, bend=2.2):
    t = clock(6 * decay)
    p = phase(freq * (1 + bend * np.exp(-t / (0.21 * decay))))
    return (np.sin(p) + 0.18 * np.sin(2.02 * p)) * env(t, 0.00075, decay)


MODES = {
    "iron": ([1, 1.61, 2.92, 4.31, 6.54, 9.13, 11.3], [1, 0.68, 0.83, 0.59, 0.41, 0.45, 0.27], 0.052),
    "brass": ([1, 1.014, 2.65, 3.84, 5.1, 6.8], [1, 0.64, 0.55, 0.33, 0.38, 0.15], 0.15),
    "stone": ([1, 1.38, 2.31, 3.04, 3.89, 5.23, 8.22], [1, 0.87, 0.66, 0.55, 0.78, 0.57, 0.29], 0.026),
    "wood": ([1, 2.73, 5.11, 8.84, 12.31], [1, 0.76, 0.55, 0.24, 0.2], 0.038),
    "hide": ([1, 1.59, 2.13, 2.3, 2.92, 3.57], [1, 0.75, 0.5, 0.32, 0.22, 0.2], 0.021),
}


def strike(material, hz, damp=1):
    modes, amplitudes, ring = MODES[material]
    ring *= damp
    t = clock(ring * 6)
    x = np.zeros_like(t)
    for ratio, a in zip(modes, amplitudes):
        f = hz * ratio * u(0.984, 1.016)
        if f > 19000:
            continue
        x += a * u(0.6, 1.3) * np.sin(tau * f * t) * np.exp(-t * ratio**0.44 / (ring * u(0.7, 1.3)))
    x += 1.3 * air(t, hz * 0.5, hz * 11) * np.exp(-t / min(0.004, 0.16 * ring))
    return x * -np.expm1(-t / 0.00009)


def grit(out, at, seconds, n, low, high, gain):
    for d in u(0, seconds, n):
        f = np.exp(u(np.log(low), np.log(high)))
        add(
            out,
            at + d,
            burst(0.038, f * 0.53, f * 1.72, u(0.0008, 0.006)),
            gain * u(0.2, 1) * np.exp(-1.4 * d / seconds),
        )


def bolt(out, at, gain, scale=1):
    for d, freq, vol in [(0, 290, 0.65), (0.003, 940, 0.27), (0.009, 155, 0.74), (0.017, 1560, 0.18)]:
        add(out, at + d * u(0.8, 1.2), strike("iron", freq * scale * u(0.92, 1.08), 0.64), gain * vol)
    add(out, at, burst(0.08, 1900, 12500, 0.008), gain * 0.55)


def throat(sec, pitch, tract, path, opening, rasp, flutter=0):
    t = clock(sec)
    jaw = shape(t, *opening)
    f = pitch * shape(t, *path) * np.clip(1 + 0.067 * wander(t, 33) + rasp * 0.21 * wander(t, 212), 0.43, 1.75)
    p = phase(f)
    sub = np.sin(p * 0.501 + 2) + 0.61 * np.sin(phase(f * 0.724))
    folds = np.sin(p) + rasp * 0.58 * sub
    flow = np.maximum(0, folds) ** 1.48
    closure = np.maximum(0, -np.diff(flow, prepend=0))
    source = unit(closure) * (1 + 0.24 * wander(t, 83))
    source += rasp * (0.21 + 0.33 * flow) * air(t, 80, 5100)
    source = band(source, 45, 4600)
    voice = np.zeros_like(t)
    for lo, hi, gain, q in [(310, 750, 1, 4), (910, 1440, 0.74, 5), (2150, 2590, 0.43, 7), (3020, 3770, 0.23, 8)]:
        for weight, freq in [(1 - jaw, lo), (jaw, hi)]:
            b, a = signal.iirpeak(tract * freq, q, fs=RATE)
            voice += gain * unit(signal.lfilter(b, a, source)) * weight
    voice += 0.48 * folds + 0.31 * np.tanh(2.6 * folds)
    if flutter:
        voice *= 0.24 + 0.76 * (0.5 + 0.5 * np.sin(phase(flutter * (1 + 0.12 * wander(t, 18))))) ** 1.5
    return voice * np.clip(0.64 + 0.5 * jaw + 0.15 * wander(t, 21), 0.1, 1.4)


@lru_cache(None)
def space(name):
    length, delay, paths = {
        "plaza": (0.83, 0.081, [0.021, 0.064, 0.104, 0.153, 0.259]),
        "court": (1.19, 0.037, [0.011, 0.024, 0.048, 0.073, 0.096, 0.122, 0.145]),
        "chamber": (1.74, 0.019, [0.006, 0.009, 0.014, 0.019, 0.031, 0.036, 0.043, 0.052]),
    }[name]
    t = clock(length)
    noise = np.random.default_rng(1776 + len(paths))
    ir = np.zeros_like(t)
    for i, d in enumerate(paths):
        n = int(d * RATE)
        ir[n : n + 64] += noise.normal(size=64) * np.exp(-np.arange(64) / 8) * 0.18 * 0.79**i
    for lo, hi, rt, v in [(52, 480, 1, 0.84), (480, 3000, 0.74, 1), (3000, 9500, 0.39, 0.48)]:
        tail = band(noise.normal(size=len(t)), lo, hi)
        tail *= np.exp(-6.91 * np.maximum(0, t - delay) / (length * rt)) * (t > delay)
        ir += v * tail / np.linalg.norm(tail)
    ir = band(ir, 76, 7600)
    return ir / np.linalg.norm(ir)


def room(x, where, wet):
    airpath = signal.fftconvolve(x, space(where))
    airpath *= wet * np.linalg.norm(x) / max(1e-10, np.linalg.norm(airpath))
    add(airpath, 0, x)
    return airpath


def blast(out, at, scale, gain):
    t = clock(0.62 / scale)
    s = t * scale
    shock = (1 - s / 0.0016) * np.exp(-s / 0.0016)
    x = shock * 3.2 + air(t, 1000, 13400) * env(s, 0.00008, 0.012)
    x += air(t, 230 * scale, 2300 * scale) * env(s, 0.0003, 0.029) * 1.22
    x += air(t, 52 * scale, 370 * scale) * env(s, 0.002, 0.062) * 1.55
    x += air(t, 30 * scale, 138 * scale) * env(s, 0.009, 0.118) * 0.66
    add(out, at, np.tanh(x * 0.93), gain)
    add(out, at + 0.003, piston(57 * scale, 0.066 / scale, 3.4), gain * 1.65)
