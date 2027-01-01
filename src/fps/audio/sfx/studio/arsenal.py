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
    env,
    grit,
    phase,
    piston,
    room,
    shape,
    strike,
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


def jaguar_slide(out, at, travel, closing):
    t = clock(travel)
    speed = shape(t, 0, 0.52, 1, 0.85, 0.38)
    friction = air(t, 310, 1550) + speed * air(t, 1600, 6800)
    add(out, at, friction * speed * (1 + 0.35 * wander(t, 145)), 0.23)
    grit(out, at, travel, 21, 620, 5300, 0.49)
    stop = at + travel
    if closing:
        add(out, stop - 0.023, strike("iron", u(470, 530), 0.31), 0.46)
        bolt(out, stop, 1.27, 0.86)
        add(out, stop + 0.004, strike("wood", u(133, 152), 0.71), 1.08)
        add(out, stop + u(0.019, 0.027), strike("iron", 710, 0.28), 0.45)
    else:
        add(out, at, strike("iron", 390, 0.33), 0.49)
        bolt(out, stop, 0.96, 1.18)
        add(out, stop + 0.006, strike("wood", u(180, 210), 0.61), 0.67)


def jaguar():
    muzzle = blank(0.44)
    add(muzzle, 0, burst(0.06, 1550, 11900, 0.009, 0.00006), 3.2)
    add(muzzle, u(0.002, 0.005), burst(0.16, 580, 4600, u(0.021, 0.032)), 1.51)
    grit(muzzle, 0.003, 0.043, 28, 860, 8900, 1.31)
    add(muzzle, 0, piston(u(73, 91), 0.043, 2.7), 2.9)
    add(muzzle, 0.003, burst(0.34, 65, 186, u(0.061, 0.082), 0.007), 1.44)
    add(muzzle, 0.001, burst(0.28, 187, 680, 0.056, 0.002), 1.05)
    muzzle = 2.8 * np.tanh(muzzle / 2.8)
    out = room(muzzle, "plaza", 0.39)
    slap = band(muzzle, 115, 2250)
    for delay, level in [(0.052, 0.32), (0.097, 0.21), (0.174, 0.12)]:
        add(out, delay * u(0.87, 1.13), slap, level)
    back = u(0.306, 0.363)
    jaguar_slide(out, back, u(0.072, 0.099), False)
    jaguar_slide(out, back + u(0.175, 0.222), u(0.068, 0.091), True)
    return out[: round(0.81 * RATE)]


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
    add(out, 0.105, strike("hide", 77, 2.4), 0.79)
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
    elif name == "jaguar.switch":
        add(out, 0, burst(0.18, 95, 930, 0.049, 0.006), 0.72)
        add(out, 0.022, strike("wood", u(146, 169), 0.74), 0.9)
        jaguar_slide(out, u(0.061, 0.082), 0.085, True)
    else:
        add(out, 0, burst(0.21, 135, 1410, 0.053, 0.015), 0.56)
        bolt(out, 0.011, 0.42, 0.7)
        if name == "serpiente.switch":
            for i in range(6):
                bolt(out, 0.05 + 0.024 * i, 0.39, u(1.2, 2))
        else:
            add(out, 0.03, corona(0.31, False), 0.31)
            bolt(out, 0.271, 0.62, 0.67)
    return room(out, "plaza", 0.108)
