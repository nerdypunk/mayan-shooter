import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy import signal

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "sfx/studio"))
from acoustics import (
    RATE,
    air,
    band,
    clock,
    env,
    phase,
    piston,
    shape,
    strike,
    tau,
    throat,
    u,
    wander,
)


def fade(x, attack=0.001, release=0.009):
    n = min(len(x), int(attack * RATE))
    x[:n] *= np.linspace(0, 1, n)
    n = min(len(x), int(release * RATE))
    x[-n:] *= np.linspace(1, 0, n)
    return x


def sat(x, drive):
    return np.tanh(drive * x)


def eq(x, hz, q, db):
    a = 10 ** (db / 40)
    p = tau * hz / RATE
    b = np.sin(p) / (2 * q)
    c = -2 * np.cos(p)
    return signal.lfilter([1 + b * a, c, 1 - b * a], [1 + b / a, c, 1 - b / a], x)


def string(t, hz, mute, pick, bend, slide):
    f = hz * (1 + bend * np.exp(-t / 0.022) + 0.0017 * np.sin(t * tau * u(4, 6)))
    if slide:
        f *= np.interp(t, [0, t[-1] * 0.45, t[-1]], [1, 0.998, slide])
    p = phase(f)
    pickup = u(0.054, 0.088)
    x = np.zeros_like(t)
    stiff = u(0.000015, 0.000083)
    for h in range(1, min(37, int(5100 / hz))):
        strength = np.sin(np.pi * h * pick) * np.sin(np.pi * h * pickup) / h**1.37
        decay = (14 if mute else 1.5) + (0.42 if mute else 0.14) * h
        x += strength * np.cos(p * h * np.sqrt(1 + stiff * h * h) + u(-0.13, 0.13)) * np.exp(-decay * t)
    return 6 * x


@lru_cache(None)
def pluck(hz, units, step, side, variant, dead=False, slide=0):
    mute = units <= 1.25 or dead
    sec = min(0.065, step * 0.63) if dead else units * step * (0.86 if mute else 0.992)
    t = clock(sec)
    pick = u(0.125, 0.22)
    sharp = u(0.026, 0.055) if mute else u(0.01, 0.027)
    f = hz * (1 + side * 0.0027 + u(-0.0027, 0.0027))
    x = string(t, f, mute, pick, sharp, slide)
    if not mute:
        fifth = string(t, f * u(1.495, 1.504), False, pick * 1.12, sharp * 0.74, slide)
        lag = round(u(0.0009, 0.0033) * RATE)
        x[lag:] += fifth[:-lag] * 0.71
    if dead:
        x *= 0.27
    scrape = air(t, 1100, 6900) * env(t, 0.00015, 0.0032)
    clank = air(t, 260, 1630) * env(t, 0.00035, 0.009)
    x += scrape * u(0.09, 0.21) + clank * (0.18 if mute else 0.063)
    if mute:
        x += 0.21 * np.sin(phase(92 + 85 * np.exp(-t / 0.015))) * env(t, 0.0014, 0.037)
    if units >= 5:
        x += 0.13 * np.sin(phase(f * 6.015 * (1 + 0.004 * np.sin(t * 28)))) * (t / sec) ** 2
    return fade(x, 0.00023, 0.012)


@lru_cache(None)
def cabinet(side):
    f = [
        0,
        40,
        66,
        87,
        112,
        153,
        250,
        380,
        570,
        830,
        1040,
        1420,
        1740,
        2090,
        2600,
        3020,
        3370,
        3700,
        4020,
        4500,
        5100,
        5700,
        6400,
        7300,
        9600,
        14000,
        24000,
    ]
    db = [-80, -36, -12, -4, 2, 1, -4, -7, -3, -6, -2, 0, -3, 0, 3, -3, 2, -5, -2, -5, -11, -9, -16, -25, -36, -60, -85]
    curve = np.array(db) + np.sin(np.arange(len(f)) * 1.56) * side * 1.75
    fir = signal.firwin2(1537, f, 10 ** (curve / 20), fs=RATE)
    ir = signal.minimum_phase(fir, half=False)
    for d, g in [(0.00036, -0.18), (0.00084, 0.12), (0.0025, 0.11), (0.00487, -0.068), (0.008, 0.061)]:
        lag = round(d * RATE * (1 + side * 0.087))
        ir[lag:] += ir[:-lag] * g
    return ir


def amp(x, side):
    x = eq(band(x, 82, 8600), 781, 0.75, 4.3)
    x = signal.resample_poly(x, 2, 1)
    x = sat(x + 0.028, 3.6) - 0.1
    x = signal.sosfilt(signal.butter(1, 135, "highpass", fs=RATE * 2, output="sos"), x)
    x = sat(1.9 * x + 0.11 * x * x, 1.61)
    x = signal.resample_poly(x, 1, 2)
    x = signal.oaconvolve(x, cabinet(side))[: len(x)]
    x = eq(band(x, 94, 9000), 165, 0.87, -4.3)
    return eq(eq(x, 2230, 1.28, 3.9), 4120, 2.1, 1.9)


@lru_cache(None)
def low_end(hz, units, step, variant, slide=0):
    t = clock(units * step * 0.985)
    f = hz * (1 + 0.052 * np.exp(-t / 0.018))
    if slide:
        f *= np.interp(t / t[-1], [0, 0.5, 1], [1, 1, slide])
    p = phase(f)
    growl = np.sin(phase(f * 0.25) + 0.24 * variant)
    layers = np.sin(p + np.sin(p * 2.01) * (1.1 + 0.7 * growl)) + 0.54 * np.sin(p * 1.497)
    folded = np.sin(layers * 4.2 + 0.83 * np.sin(0.997 * p))
    rasp = band(sat(layers + 0.59 * folded, 2.54), 111, 2600)
    rasp = eq(eq(rasp, 370, 2, 5), 1060, 3, 4)
    sub = np.sin(p * 0.5) * 0.52 if hz >= 60 else 0.32 * np.sin(2 * p)
    x = 0.78 * np.sin(p) + sub + 0.46 * rasp
    return fade(sat(x, 1.24), 0.001, 0.017)


@lru_cache(None)
def drum(kind, take):
    if kind == "kick":
        t = clock(0.39)
        f = u(48, 53)
        p = phase(f + 90 * np.exp(-t / 0.014) + 167 * np.exp(-t / 0.003))
        x = np.sin(p) * env(t, 0.00063, 0.076) + 0.38 * np.sin(p * 1.97) * env(t, 0.0007, 0.038)
        x += air(t, 2100, 9200) * env(t, 0.0002, 0.0034) * 0.63
        x += air(t, 140, 510) * env(t, 0.001, 0.021) * 0.44
        return fade(sat(x, 1.85))
    if kind == "snare":
        t = clock(0.51)
        p = phase(u(173, 190) + 86 * np.exp(-t / 0.008))
        x = (np.sin(p) + 0.48 * np.sin(p * 1.58) + 0.22 * np.sin(p * 2.34)) * env(t, 0.0006, 0.066)
        x += air(t, 600, 12400) * (0.56 * env(t, 0.0034, 0.071) + 0.87 * env(t, 0.0001, 0.0072))
        x += air(t, 450, 2110) * env(t, 0.001, 0.042) * 0.48
        wire = np.maximum(0, np.sin(p * 0.82) - 0.12)
        x += air(t, 1900, 6400) * wire * env(t, 0.0043, 0.097) * 0.49
        return fade(sat(x, 1.64), 0.0003)
    if kind.startswith("tom"):
        f = [144, 115, 87, 70][int(kind[-1])] * u(0.98, 1.02)
        x = piston(f, 0.113, 0.42)
        y = strike("hide", f, 4)
        x[: len(y)] += 0.52 * y
        return fade(sat(x, 1.65))
    if kind.startswith("log"):
        f = [170, 251, 317][int(kind[-1])] * u(0.98, 1.02)
        return fade(sat(strike("wood", f, 1.86), 1.1))
    if kind == "steel":
        return fade(sat(strike("iron", u(101, 159), 4.6), 1.31))
    length = {"hat": 0.14, "open": 0.52, "ride": 0.91, "china": 1.5, "crash": 2.07}[kind]
    t = clock(length)
    metal = np.zeros_like(t)
    for f in np.geomspace(1320, 15500, 34):
        metal += np.sin(tau * t * f * u(0.91, 1.07) + u(0, tau)) * np.exp(-t * u(3, 12) / length)
    wash = air(t, 4350, 15700) + 0.41 * air(t, 1730, 6210)
    x = wash * env(t, 0.00063, length * 0.22) + 0.075 * metal
    x *= 0.9 + 0.083 * wander(t, 45)
    if kind == "ride":
        y = strike("brass", u(827, 929), 0.61)
        x[: len(y)] += 0.73 * y
    return fade(eq(sat(x, 0.93), 4500, 1.81, -2.4), 0.0002)


def clay(sec, hz, scream=False):
    t = clock(sec)
    breath = air(t, 430, 6800)
    if scream:
        f = hz * shape(t, 0.57, 0.88, 1.21, 0.67, 1.09, 0.82) * (1 + 0.069 * wander(t, 139))
        p = phase(f)
        x = np.sin(p + 1.4 * np.sin(1.63 * p)) + 0.61 * np.sin(p * 1.108)
        x = band(sat(x + 1.59 * breath, 1.4), 680, 4700)
        x = eq(x, hz, 3, 9.5) + 0.3 * eq(x, hz * 2.41, 7, 9)
    else:
        f = hz * (1 + 0.009 * np.sin(35 * t) + 0.004 * wander(t, 53) - 0.062 * np.exp(-t / 0.023))
        p = phase(f)
        x = np.sin(p + 0.15 * np.sin(2.008 * p)) + 0.32 * np.sin(2 * p) + 0.24 * breath
        x += 0.38 * np.sin(3.003 * p) * np.exp(-t / 0.054)
    return fade(sat(x, 1.69) * shape(t, 0.11, 0.93, 1, 0.73, 0.83, 0.04), 0.004, 0.025)


def choir(sec, hz):
    t = clock(sec)
    x = np.zeros_like(t)
    for ratio, tract in [(0.5, 0.72), (1, 0.83), (1.01, 0.92), (1.5, 0.81)]:
        x += throat(sec, hz * ratio, tract, [0.94, 1, 1, 0.99, 0.91], [0.28, 0.85, 0.71, 0.54, 0.12], 0.23)
    return fade(sat(x + 0.41 * band(x, 485, 1420), 0.57) * shape(t, 0.29, 1, 0.91, 0.73, 0.12), 0.004, 0.028)


def grind(sec, hz):
    t = clock(sec)
    p = phase(hz * shape(t, 1, 0.94, 0.67, 0.5))
    x = np.sin(p * 2 + 4 * np.sin(p * 0.508)) + 0.57 * np.sin(1.33 * p)
    return fade(sat(x + 0.38 * air(t, 70, 2600), 3.3) * shape(t, 1, 0.95, 0.73, 0.51, 0))
