import numpy as np
from acoustics import (
    RATE,
    add,
    air,
    blank,
    bolt,
    burst,
    clock,
    env,
    grit,
    phase,
    piston,
    room,
    shape,
    strike,
    throat,
    u,
    wander,
)
from foley import spray, swipe

LEVELS = {
    "arena.lock": -11,
    "arena.wave": -14,
    "arena.clear": -13,
    "victory": -12,
    "pickup.health": -18,
    "pickup.armor": -18,
    "pickup.ammo": -19,
    "pickup.weapon": -15,
    "ui.move": -30,
    "ui.press": -22,
    "ambient.fire": -29,
    "ambient.wind": -35,
    "ambient.night": -32,
}


def wind(t):
    gust = np.clip(0.66 + 0.21 * wander(t, 0.86) + 0.071 * wander(t, 6), 0.11, 1.18)
    valley = air(t, 39, 133) + 0.46 * air(t, 140, 380)
    leaves = air(t, 790, 5400) * np.clip(0.46 + 0.17 * wander(t, 9), 0.07, 0.96)
    return gust * valley + gust**2 * leaves


def fire(t):
    sec = len(t) / RATE
    x = wind(t) * 0.54
    x += (air(t, 138, 853) + 0.31 * air(t, 1000, 5600)) * np.maximum(0.11, 0.57 + 0.23 * wander(t, 28))
    for d in u(0, sec, round(sec * 12)):
        pop = u(0.18, 1.91)
        add(x, d, burst(0.075, 710, 9700, u(0.001, 0.012)), pop)
        add(x, d, piston(u(130, 980), 0.009, u(1, 5)), pop)
        grit(x, d, 0.049, 5, 1100, 8900, pop * 0.43)
    return x


def night(t):
    sec = len(t) / RATE
    x = wind(t) * 0.53
    x += air(t, 2200, 6330) * np.maximum(0.026, 0.12 + 0.041 * wander(t, 2))
    for _ in range(7):
        freq = u(2770, 6150)
        stride = u(0.044, 0.079)
        for at in u(0, sec, round(sec * 0.78)):
            for i in range(int(u(3, 8))):
                s = clock(stride * 0.72)
                p = phase(freq * (shape(s, 0.994, 1.029, 1.016, 0.979) + 0.006 * wander(s, 320)))
                chirp = np.sin(p + 0.66 * np.sin(0.52 * p)) * np.sin(np.pi * s / s[-1]) ** 2
                add(x, at + i * stride, chirp, u(0.03, 0.14))
    for at in u(0, sec, round(sec * 0.42)):
        f = u(190, 530)
        for j in range(int(u(1, 4))):
            s = clock(0.24)
            p = phase(f * shape(s, 0.88, 1.27, 1.08, 0.78) * (1 + 0.018 * wander(s, 37)))
            croak = np.sin(p) + 0.59 * np.sin(2.05 * p) + 0.24 * air(s, 500, 1380)
            croak *= 0.56 + 0.44 * np.sin(phase(28 + 3 * wander(s, 19)))
            add(x, at + j * 0.273, croak * env(s, 0.024, 0.077), u(0.38, 0.87))
    for at in u(0, sec, 4):
        for d, ratio in [(0, 1), (0.21, 0.82)]:
            s = clock(0.27)
            p = phase(1030 * ratio * shape(s, 0.92, 1.23, 1.13, 0.88, 0.81))
            add(x, at + d, (np.sin(p) + 0.22 * np.sin(p * 2)) * shape(s, 0, 0.18, 0.12, 0.05, 0))
    return x


def ambience(action):
    seconds = {"fire": 7, "wind": 10, "night": 14}[action]
    t = clock(seconds + 1)
    return {"fire": fire, "wind": wind, "night": night}[action](t)


def pickup(action):
    out = blank(1.4)
    if action == "ammo":
        for i in range(4):
            bolt(out, 0.047 * i, 0.66, 0.74 + 0.41 * i)
            add(out, 0.047 * i + 0.024, strike("brass", u(1300, 1900), 0.28), 0.31)
    elif action == "health":
        spray(out, 0, 0.14, 22, 0.36)
        for i, f in enumerate([574, 860, 1148]):
            add(out, i * 0.054, strike("brass", f, 0.69), 0.63)
    elif action == "armor":
        for i in range(3):
            add(out, 0.045 * i, strike("iron", 257 + 128 * i, 1.74), 0.97)
        bolt(out, 0.096, 0.53, 0.51)
    elif action == "weapon":
        add(out, 0, swipe(0.28, 1.49))
        bolt(out, 0.066, 0.92, 0.83)
        bolt(out, 0.178, 0.81, 1.26)
        add(out, 0.188, piston(68, 0.094), 1.31)
        add(out, 0.189, strike("brass", 437, 1.58), 0.59)
    return room(out, "court", 0.13)


def arena(action):
    out = blank(4.9)
    if action in ("lock", "clear"):
        opening = action == "clear"
        t = clock(0.86)
        gate = air(t, 60, 325) * (0.88 + 0.33 * wander(t, 23)) + 0.46 * air(t, 320, 1910)
        add(out, 0, gate * shape(t, 0, 0.83, 0.56, 0.77, 0.96, 0.07), 0.83)
        for d in u(0, 0.91, 29):
            add(out, d, strike("stone", u(90, 270), 1.56), 0.62)
        grit(out, 0.12, 1.11, 78, 330, 4700, 0.4)
        for d in [0.018, 0.79]:
            add(out, d, strike("iron", 104, 2.18), 1.21)
            add(out, d, piston(46, 0.135), 2.55)
        if opening:
            for d, freq in [(0.18, 286), (0.43, 430), (0.8, 574)]:
                add(out, d, strike("brass", freq, 2.78), 0.84)
        else:
            add(out, 0.78, burst(0.97, 37, 132, 0.27), 0.88)
            add(out, 0.82, strike("brass", 135, 3.8), 1.14)
    if action in ("wave", "victory"):
        for i, d in enumerate([0, 0.132, 0.333]):
            add(out, d, strike("hide", 82 - i * 11, 4.81), 1.12)
            add(out, d, strike("wood", 131, 1.8), 0.48)
        t = clock(1.04)
        horn = throat(1.04, u(85, 96), 0.57, [0.79, 0.97, 1, 1.01, 0.92], [0.41, 0.78, 0.84, 0.84, 0.39], 0.18)
        add(out, 0.17, horn * shape(t, 0.01, 0.74, 1, 0.87, 0.82, 0.03), 0.67)
        if action == "victory":
            for d, f in [(0.41, 143), (0.76, 214), (1.02, 286), (1.55, 430), (1.69, 574)]:
                add(out, d, strike("brass", f, 3.06), 0.81)
                add(out, d, strike("wood", f, 1.9), 0.66)
    return room(out, "chamber", 0.52)


def world(name):
    if name == "victory":
        return arena(name)
    category, action = name.split(".")
    if category == "ui":
        out = blank(0.32)
        add(out, 0, strike("wood", u(940, 1120), 0.48))
        if action == "press":
            bolt(out, 0.018, 0.81, 1.51)
            add(out, 0.035, strike("brass", 871, 0.57), 0.41)
        return out
    return {"pickup": pickup, "arena": arena, "ambient": ambience}[category](action)
