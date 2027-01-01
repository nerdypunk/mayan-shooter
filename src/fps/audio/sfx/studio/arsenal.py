import numpy as np
from acoustics import (
    add,
    air,
    blank,
    blast,
    bolt,
    burst,
    clock,
    env,
    grit,
    phase,
    room,
    shape,
    strike,
    throat,
    u,
    wander,
)

LEVELS = {
    "jaguar.fire": -9,
    "jaguar.switch": -21,
    "serpiente.fire": -13,
    "serpiente.start": -18,
    "serpiente.stop": -19,
    "serpiente.switch": -21,
    "eclipse.fire": -8,
    "eclipse.switch": -20,
    "dry": -22,
}


def jaguar():
    out = blank(0.85)
    blast(out, 0, u(0.87, 0.98), 1)
    blast(out, u(0.004, 0.009), u(1.14, 1.32), 0.82)
    add(out, 0, burst(0.035, 1130, 13100, 0.0063, 0.00009), 1.39)
    t = clock(0.34)
    roar = throat(0.34, u(74, 95), 0.68, [1.55, 1.07, 0.77, 0.6], [1, 0.86, 0.68, 0.1], 0.93, 26)
    add(out, 0.018, roar * env(t, 0.012, 0.122), 0.9)
    add(out, 0.105, burst(0.12, 420, 5300, 0.045, 0.004), 0.38)
    bolt(out, 0.105, 0.66, 0.86)
    for i in range(2):
        at = 0.135 + i * 0.011
        add(out, at, strike("brass", u(1600, 2100), 0.34), 0.16)
        at += u(0.27, 0.48)
        for j in range(3):
            add(out, at, strike("brass", u(1340, 1820), 0.27), 0.076 * 0.64**j)
            at += u(0.04, 0.1) * 0.66**j
    grit(out, 0.18, 0.073, 16, 900, 6100, 0.19)
    bolt(out, 0.255, 1.13, 0.72)
    add(out, 0.259, strike("wood", 124), 0.91)
    bolt(out, 0.327, 0.22, 1.5)
    return room(out, "court", 0.31)


def motor(sec, ramp, speed):
    t = clock(sec)
    p = phase(shape(t, *ramp) * speed * (1 + 0.012 * wander(t, 29)))
    whine = np.sin(6 * p + 0.5 * np.sin(17 * p)) + 0.5 * np.sin(19 * p)
    teeth = np.maximum(0, np.sin(6 * p)) ** 8
    return (whine * 0.36 + air(t, 140, 2100) * (0.37 + teeth) + 0.2 * air(t, 3100, 8600)) * shape(
        t, 0, 1, 0.82, 0.73, 0
    )


def serpiente(action):
    if action == "fire":
        out = blank(0.28)
        blast(out, 0, u(1.46, 1.78), 0.92)
        add(out, 0.001, burst(0.04, 1610, 12500, 0.0058), 0.91)
        add(out, 0.012, motor(0.114, [69, 71, 69], 1), 0.24)
        bolt(out, 0.024, 0.58, 1.6)
        add(out, 0.045, burst(0.053, 760, 10200, 0.009), 0.54)
        add(out, 0.041, strike("iron", 397, 0.53), 0.33)
        add(out, 0.07, strike("brass", u(2260, 3440), 0.44), 0.087)
        return room(out, "plaza", 0.18)
    out = blank(1.22)
    if action == "start":
        bolt(out, 0, 0.5)
        add(out, 0, motor(0.27, [6, 18, 41, 63, 70, 70, 70], u(0.95, 1.05)), 1)
    else:
        add(out, 0, motor(0.29, [72, 56, 33, 14, 2], u(0.95, 1.05)), 0.75)
        add(out, 0.024, burst(1.15, 2700, 13400, 0.29, 0.078), 0.24)
        for d in [0, 0.029, 0.071, 0.122, 0.191]:
            bolt(out, d, 0.14 + d, 1.35)
        for d in [0.08, 0.152, 0.227, 0.34, 0.61, 0.8]:
            add(out, d, strike("brass", u(1720, 3530), 0.54), 0.12 * (1 - d))
    return room(out, "plaza", 0.12)


def corona(sec, reverse):
    t = clock(sec)
    x = blank(sec)
    for f in [67, 134, 192, 297, 521, 812, 1130]:
        p = phase(f * shape(t, 0.55, 0.76, 1.2, 1.79) * u(0.94, 1.06))
        x += np.sin(p + 2.8 * np.sin(0.36 * p)) * (0.7 + 0.26 * wander(t, 26))
    x *= shape(t, 0, 0.07, 0.28, 0.51, 1, 0)
    x += air(t, 400, 7400) * shape(t, 0.02, 0.18, 0.3, 0.74, 0.02)
    return x[::-1] if reverse else x


def eclipse():
    out = blank(1.73)
    add(out, 0, corona(0.091, True), 0.85)
    blast(out, 0, 0.9, 0.82)
    add(out, 0.02, burst(0.065, 40, 152, 0.065, 0.017), 0.7)
    blast(out, 0.105, u(0.57, 0.65), 1.54)
    add(out, 0.105, strike("brass", 87, 2.4), 0.59)
    bolt(out, 0.175, 1, 0.53)
    add(out, 0.21, corona(0.53, False), 0.34)
    add(out, 0.24, burst(1.4, 28, 94, 0.35, 0.067), 0.49)
    bolt(out, 0.814, 0.34, 0.91)
    return room(out, "chamber", 0.47)


def weapon(name):
    if name == "jaguar.fire":
        return jaguar()
    if name == "eclipse.fire":
        return eclipse()
    if name.startswith("serpiente") and not name.endswith("switch"):
        return serpiente(name.split(".")[1])
    out = blank(0.51)
    if name == "dry":
        bolt(out, 0, 0.5, 2.15)
        bolt(out, 0.044, 0.27, 1.35)
    else:
        add(out, 0, burst(0.21, 135, 1410, 0.053, 0.015), 0.56)
        bolt(out, 0.011, 0.42, 0.7)
        if name == "jaguar.switch":
            add(out, 0.048, strike("wood", 207), 0.35)
            bolt(out, 0.152, 0.92, 0.79)
        elif name == "serpiente.switch":
            for i in range(6):
                bolt(out, 0.05 + 0.024 * i, 0.39, u(1.2, 2))
        else:
            add(out, 0.03, corona(0.31, False), 0.31)
            bolt(out, 0.271, 0.62, 0.67)
    return room(out, "plaza", 0.108)
