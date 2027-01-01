import numpy as np
from acoustics import (
    RATE,
    add,
    air,
    band,
    blank,
    bolt,
    burst,
    clock,
    env,
    grit,
    phase,
    piston,
    rng,
    room,
    shape,
    strike,
    tau,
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
    "ambient.thunder": -15,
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


def thunder():
    """A bolt about a kilometre away: every stretch of its channel arrives at its own time, then the valley answers."""
    out = blank(9.5)
    claps = np.sort(np.r_[0.05, 0.05 + np.cumsum(u(0.25, 1.15, 5))])
    weight = u(0.35, 1, 6) * np.exp(-claps / 2.6)
    weight[int(u(0, 3))] = 1.25
    for at, w in zip(claps, weight):
        # Bent pieces of the channel that face the listener arrive together: the clap inside the roll.
        for _ in range(int(u(16, 30))):
            f = np.exp(u(np.log(34), np.log(95)))
            s = clock(5 / f)
            wave = np.sin(tau * f * s) * np.exp(-s * f * 0.9) * -np.expm1(-s * f * 5)
            add(out, at + abs(rng.normal(0, 0.16)), wave, w * u(0.25, 1))
        s = clock(1.5)
        tear = air(s, 90, 420) + 0.24 * air(s, 420, 1500) * np.exp(-s / 0.14)
        add(out, at, tear * np.clip(0.6 + 0.4 * wander(s, 19), 0.05, 1.5) * env(s, 0.035, u(0.16, 0.34)), 0.5 * w)
    t = clock(9.5)
    swell = np.clip(0.55 + 0.42 * wander(t, 2.3), 0.06, 1.5) * np.clip(0.8 + 0.3 * wander(t, 11), 0.2, 1.5)
    roll = air(t, 31, 92) + 0.62 * air(t, 75, 240) + 0.16 * air(t, 240, 620) * np.exp(-t / 1.4)
    add(out, 0, roll * swell * env(t, 0.22, 2.1), 0.85)
    for delay, loss in [(0.61, 0.42), (1.37, 0.3), (2.2, 0.2)]:
        add(out, delay * u(0.85, 1.15), band(out, 30, 260)[: -RATE * 3], loss)
    return out * np.clip((9.5 - t) / 3, 0, 1) ** 1.6


def ambience(action):
    if action == "thunder":
        return thunder()
    seconds = {"fire": 7, "wind": 10, "night": 14}[action]
    t = clock(seconds + 1)
    return {"fire": fire, "wind": wind, "night": night}[action](t)


def pickup(action):
    out = blank(1.4)
    if action == "ammo":
        for i in range(4):
            bolt(out, 0.047 * i, 0.66, 0.74 + 0.41 * i)
            add(out, 0.047 * i + 0.024, strike("hide", u(121, 181), 0.72), 0.73)
    elif action == "health":
        spray(out, 0, 0.14, 22, 0.36)
        add(out, 0, burst(0.17, 81, 520, 0.046)[::-1], 0.64)
        add(out, 0.088, piston(u(61, 73), 0.062), 1.71)
        add(out, 0.093, strike("hide", 95, 1.31), 0.97)
    elif action == "armor":
        for i in range(2):
            add(out, 0.041 * i, strike("iron", u(127, 176), 0.72), 0.97)
        bolt(out, 0.096, 0.53, 0.51)
    elif action == "weapon":
        add(out, 0, swipe(0.28, 1.49))
        bolt(out, 0.066, 0.92, 0.83)
        bolt(out, 0.178, 0.81, 1.26)
        add(out, 0.188, piston(68, 0.094), 1.31)
        add(out, 0.189, burst(0.16, 97, 780, 0.04), 0.66)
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
            add(out, 0.13, burst(0.71, 80, 740, 0.25)[::-1], 0.76)
            grit(out, 0.73, 0.67, 63, 91, 1030, 0.8)
        else:
            add(out, 0.78, burst(0.97, 37, 132, 0.27), 0.88)
            add(out, 0.82, strike("stone", 95, 2.1), 1.14)
    if action in ("wave", "victory"):
        for i, d in enumerate([0, 0.132, 0.333]):
            add(out, d, strike("hide", 82 - i * 11, 4.81), 1.12)
            add(out, d, strike("wood", 131, 1.8), 0.48)
        t = clock(1.04)
        horn = throat(1.04, u(58, 72), 0.52, [0.79, 1.16, 0.88, 0.81, 0.58], [0.41, 0.78, 0.84, 0.84, 0.39], 0.91, 19)
        add(out, 0.17, horn * shape(t, 0.01, 0.74, 1, 0.87, 0.82, 0.03), 0.67)
        if action == "victory":
            for d in [0.31, 0.49, 0.73, 1.41]:
                add(out, d, burst(0.43, 75, 514, 0.09), 0.81)
                add(out, d, strike("hide", u(70, 112), 2), 0.97)
                add(out, d, piston(46, 0.105), 1.12)
    return room(out, "chamber", 0.52)


def world(name):
    if name == "victory":
        return arena(name)
    category, action = name.split(".")
    if category == "ui":
        out = blank(0.32)
        add(out, 0, strike("hide", u(94, 137), 0.69))
        add(out, 0.001, burst(0.038, 179, 983, 0.006), 0.76)
        if action == "press":
            bolt(out, 0.018, 0.54, 0.61)
            add(out, 0.031, piston(64, 0.036), 1.25)
        return out
    return {"pickup": pickup, "arena": arena, "ambient": ambience}[category](action)
