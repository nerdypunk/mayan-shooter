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
    "eclipse.switch": -18,
    "dry": -20,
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
        add(out, at, burst(0.043, 410, 2400, 0.005), 0.25)
        at += u(0.27, 0.48)
        for j in range(3):
            add(out, at, burst(0.042, 250, 1510, 0.007), 0.14 * 0.64**j)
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
        add(out, 0.07, burst(0.056, 510, 2340, 0.006), 0.15)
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
            add(out, d, burst(0.061, 304, 1900, 0.009), 0.17 * (1 - d))
    return room(out, "plaza", 0.12)


def undertow(sec):
    t = clock(sec)
    x = throat(sec, u(46, 59), 0.58, [1.61, 1.09, 0.79, 0.47], [0.39, 1, 0.41, 0], 1.37, 19)
    x += air(t, 76, 422) * (0.62 + 0.22 * wander(t, 37))
    return x * shape(t, 0, 1, 0.64, 0.27, 0.09, 0)


def eclipse():
    out = blank(1.4)
    add(out, 0, burst(0.043, 1430, 10200, 0.006, 0.00008), 3.1)
    blast(out, 0, u(0.69, 0.76), 1.48)
    add(out, 0.006, burst(0.22, 320, 1720, 0.037), 1.18)
    add(out, 0.014, burst(0.47, 54, 186, 0.093, 0.01), 1.6)
    add(out, 0.042, undertow(0.64), 0.77)
    add(out, 0.068, burst(0.44, 630, 4700, 0.094, 0.025), 0.39)
    bolt(out, 0.155, 0.98, 0.57)
    add(out, 0.182, strike("iron", 108, 0.58), 0.88)
    add(out, 0.39, burst(0.19, 170, 1870, 0.052, 0.024)[::-1], 0.22)
    bolt(out, 0.58, 0.48, 0.77)
    return room(out, "chamber", 0.32)


def weapon(name):
    if name == "jaguar.fire":
        return jaguar()
    if name == "eclipse.fire":
        return eclipse()
    if name.startswith("serpiente") and not name.endswith("switch"):
        return serpiente(name.split(".")[1])
    out = blank(0.51)
    if name == "dry":
        add(out, 0, strike("iron", u(510, 580), 0.16), 0.73)
        add(out, 0.004, burst(0.056, 1280, 7200, 0.006), 0.95)
        add(out, 0.011, strike("wood", 258, 0.39), 0.68)
        add(out, u(0.049, 0.063), strike("iron", 333, 0.21), 0.43)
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
            add(out, 0, undertow(0.24)[::-1], 0.46)
            grit(out, 0.04, 0.124, 31, 480, 2800, 0.36)
            bolt(out, 0.173, 0.55, 0.89)
            bolt(out, 0.224, 1.04, 0.52)
            add(out, 0.228, burst(0.25, 68, 169, 0.046), 0.83)
    return room(out, "plaza", 0.108)
