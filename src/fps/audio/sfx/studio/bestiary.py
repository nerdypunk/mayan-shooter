import numpy as np
from acoustics import (
    RATE,
    add,
    air,
    band,
    blank,
    blast,
    bolt,
    burst,
    clock,
    grit,
    phase,
    piston,
    room,
    shape,
    strike,
    throat,
    u,
    unit,
    wander,
)

SPECIES = {
    "ascua": (116, 0.92, 0.8, 31, 1, 0.45),
    "astilla": (191, 1.26, 0.55, 17, 1.14, 0.70),
    "puas": (372, 1.41, 0.33, 58, 0.92, 0.63),
    "caldera": (52, 0.60, 1.27, 14, 1.52, 0.92),
    "cria": (579, 1.77, 0.31, 0, 0.52, 0.28),
    "acechador": (97, 0.89, 1.34, 0, 1.09, 0.54),
    "escudo": (85, 0.77, 0.65, 9, 1.13, 0.85),
    "bombardero": (74, 0.74, 0.49, 23, 1.48, 1.10),
    "invocador": (146, 1.01, 0.22, 0, 1.71, 1.25),
    "coloso": (39, 0.41, 1.11, 7, 2.26, 1.35),
}

CALLS = {
    "idle": (-25, 0.58, [0.84, 0.7, 0.89, 0.57], [0.13, 0.35, 0.2, 0.1]),
    "alert": (-17, 0.54, [0.7, 1.7, 1.32, 1.5, 0.94], [0.2, 1, 0.71, 0.93, 0.38]),
    "windup": (-15, 1, [0.53, 0.65, 1.09, 1.72], [0.06, 0.25, 0.52, 1]),
    "attack": (-15, 0.36, [1.86, 1.48, 0.85, 0.62], [0.95, 1, 0.83, 0.25]),
    "hurt": (-19, 0.23, [1.47, 2.02, 1.25, 0.92], [0.51, 1, 0.74, 0.2]),
    "stagger": (-15, 0.73, [1.57, 1.11, 1.37, 0.57, 0.73], [0.89, 0.44, 0.82, 0.41, 0.16]),
    "death": (-15, 0.89, [1.72, 1.7, 0.87, 0.79, 0.42, 0.31], [0.83, 1, 0.56, 0.68, 0.25, 0.08]),
    "spawn": (-21, 0.48, [0.53, 0.76, 1.05], [0.08, 0.36, 0.65]),
}


def signature(out, kind, action, t, voice, path, jaw):
    sec = len(t) / RATE
    attack = action == "attack"
    if kind == "ascua":
        grit(out, 0, sec, 24, 1300, 8200, 0.24)
        add(out, 0, burst(sec, 170, 1750, sec * 0.43, 0.022), 0.48)
        if attack:
            add(out, 0.013, burst(0.26, 360, 5500, 0.052, 0.028), 1.27)
            add(out, 0.071, strike("wood", 271), 0.67)
    elif kind == "astilla":
        for j, p in enumerate([0.01, 0.12, 0.21, 0.5, 0.58, 0.64, 0.7]):
            f = u(760, 1080) * (0.85 + 0.09 * j)
            add(out, p * sec, strike("wood", f), 0.89)
            add(out, p * sec + 0.007, strike("stone", f * 2.36), 0.46)
        if attack:
            add(out, 0, strike("wood", 219, 0.69), 1.17)
            add(out, 0.028, burst(0.27, 1800, 10700, 0.039), 1.4)
            add(out, 0.041, piston(575, 0.042, 7), 0.74)
    elif kind == "puas":
        flutter = phase(shape(t, 44, 67, 54, 82, 61) * (1 + 0.085 * wander(t, 31)))
        wing = (0.34 * air(t, 760, 5400) + 0.8 * air(t, 210, 560)) * np.maximum(0, np.cos(flutter)) ** 3
        add(out, 0, wing * shape(t, 0.3, 1, 0.73, 0.92, 0.05), 1.41)
        if attack:
            add(out, 0, piston(430, 0.069, 4.3), 0.62)
            add(out, 0.013, burst(0.24, 1900, 7100, 0.054, 0.018), 0.88)
    elif kind == "caldera":
        add(out, 0.008, unit(band(voice, 43, 183)) * shape(t, 0.16, 0.88, 0.48, 0.12), 0.64)
        grit(out, 0, sec, 40, 70, 690, 0.67)
        for d in [0.04, 0.41, 0.76]:
            add(out, d * sec, strike("stone", u(114, 182), 2), 0.68)
        if action == "hurt":
            add(out, 0.015, burst(0.18, 1940, 5100, 0.044, 0.015), 0.52)
            add(out, 0.024, strike("iron", 397, 1.73), 0.61)
        if attack:
            blast(out, 0.002, 0.76, 1.6)
            grit(out, 0.027, 0.54, 80, 230, 5100, 0.73)
            add(out, 0.012, strike("stone", 89, 2), 2)
    elif kind == "cria":
        for d in [0, 0.36, 0.69]:
            add(out, sec * d, strike("wood", u(1380, 1890), 0.35), 0.46)
        if attack:
            add(out, 0.028, strike("wood", 585), 1.27)
            add(out, 0.036, burst(0.087, 2400, 9600, 0.009), 0.84)
    elif kind == "acechador":
        breath = air(t, 1040, 6720) * (0.38 + 0.4 * wander(t, 41))
        hiss = shape(t, 0.09, 0.52, 0.74, 0.28, 1, 0)
        add(out, 0, (breath + 0.64 * unit(band(voice[::-1], 550, 3900))) * hiss)
        add(out, 0, burst(sec, 89, 500, sec * 0.22, 0.025)[::-1], 0.85)
        if attack:
            for d in [0, 0.032, 0.048]:
                add(out, d, burst(0.19, 420, 9500, 0.022, 0.007), 0.89)
                add(out, d, strike("iron", u(1100, 1500), 0.68), 0.38)
    elif kind == "escudo":
        add(out, 0.011, strike("iron", 119, 3), 0.66)
        add(out, 0.027, strike("hide", 116, 1.36), 0.72)
        bolt(out, sec * 0.32, 0.43, 0.83)
        if attack:
            bolt(out, 0.009, 0.84, 0.61)
            add(out, 0.015, strike("iron", 225, 2.4), 1.7)
            add(out, 0.029, piston(72, 0.076), 1.93)
    elif kind == "bombardero":
        tuba = phase(shape(t, 56, 89, 156, 113, 81) * (1 + 0.052 * wander(t, 15)))
        add(out, 0, np.tanh(2 * np.sin(tuba + 0.46 * np.sin(0.52 * tuba))) * shape(t, 0.18, 1, 0.46, 0.7, 0.07), 0.77)
        for d in u(0, sec, round(sec * 38)):
            add(out, d, piston(u(98, 315), u(0.008, 0.022), u(1, 4)), u(0.2, 0.74))
        if attack:
            blast(out, 0, 0.8, 0.96)
            add(out, 0.029, burst(0.63, 380, 3000, 0.15, 0.038), 0.72)
            add(out, 0, strike("wood", 103, 2.4), 1.78)
    elif kind == "invocador":
        for f, d, scale in [(99, 0.021, 0.88), (220, 0.064, 1.25)]:
            choir = throat(sec, f * u(0.98, 1.02), scale, path, jaw, 0.16)
            add(out, d, choir * shape(t, 0.13, 0.86, 0.62, 1, 0.03), 0.58)
        if attack:
            add(out, 0, strike("hide", 79, 2.3), 1.09)
            add(out, 0.05, burst(0.42, 1460, 12000, 0.092, 0.003), 0.65)
            for d in [0.09, 0.134, 0.17]:
                add(out, d, burst(0.12, 175, 1570, 0.022), 0.42)
    elif kind == "coloso":
        add(out, 0.042, throat(sec, 62, 0.64, path, jaw, 1.31, 19) * shape(t, 0.3, 1, 0.48, 0.92, 0), 0.54)
        add(out, 0, air(t, 32, 83) * shape(t, 0.12, 1, 0.68, 0.28, 0.02), 0.84)
        for d in u(0, sec, round(sec * 16)):
            add(out, d, strike("stone", u(65, 290), 1.9), u(0.15, 0.52))
        if attack or action == "death":
            for d, f in [(0, 0.71), (0.072, 0.58), (0.173, 0.83)]:
                blast(out, d, f, 1.3)
            grit(out, 0.09, sec, 108, 140, 2500, 0.82)


def creature(kind, action):
    pitch, tract, rasp, flutter, size, tell = SPECIES[kind]
    pitch *= 0.86
    tract *= 0.88
    rasp += 0.14
    _, duration, path, jaw = CALLS[action]
    sec = tell if action == "windup" else duration * size * u(0.9, 1.1)
    t = clock(sec)
    if kind == "invocador":
        path = np.array(path) ** 0.41
    if kind == "cria":
        path = np.array(path) * np.resize([0.72, 1.47], len(path))
    voice = throat(sec, pitch * u(0.89, 1.12), tract * u(0.94, 1.06), path, jaw, rasp, flutter)
    contour = {
        "windup": [0, 0.19, 0.42, 0.54, 1, 0.61],
        "idle": [0, 0.7, 0.54, 0.88, 0.44, 0.04],
        "alert": [0.4, 1, 0.69, 0.21, 0.8, 0.6, 0.05],
        "death": [0.6, 1, 0.45, 0.62, 0.28, 0.16, 0.04],
        "spawn": [0, 0.11, 0.3, 0.8, 0.1],
    }.get(action, [0.69, 1, 0.68, 0.42, 0.08])
    out = blank(sec + 0.31)
    articulation = {
        "cria": [1, 1, 0.02, 0.06, 1, 0.87, 0.11, 0.64, 0.05],
        "astilla": [1, 0.8, 0.62, 0, 0.31, 1, 0.55, 0.3],
        "acechador": [0.17, 0.12, 0.35, 0.55, 0.19],
        "escudo": [0.8, 0.84, 0.16, 0.8, 0.93, 0.49],
        "bombardero": [0.32, 0.52, 1, 0.26, 0.93, 0.17],
    }.get(kind, [1, 1])
    add(out, 0, voice * shape(t, *contour) * shape(t, *articulation) * np.minimum(1, (sec - t) * 66))
    signature(out, kind, action, t, voice, path, jaw)
    if action == "attack":
        add(out, 0, burst(0.18, 220, 2850, 0.053, 0.009), 0.87)
        add(out, 0.027, strike("hide", pitch * 1.37), 0.75)
    if action == "death":
        add(out, sec * 0.77, strike("hide", 91 / size), 1.3)
        grit(out, sec * 0.76, 0.31, 26, 380, 4300, 0.34)
    if action == "spawn":
        add(out, 0, burst(sec, 190, 4310, sec * 0.24, 0.004)[::-1], 0.66)
    if kind in ("coloso", "invocador", "acechador"):
        return room(out, "chamber", 0.36)
    return room(out, "court" if kind in ("escudo", "caldera") else "plaza", 0.29)
