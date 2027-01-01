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
    throat,
    u,
    wander,
)

LEVELS = {
    "jaguar.fire": -2,
    "jaguar.switch": -21,
    "serpiente.fire": -13,
    "serpiente.start": -18,
    "serpiente.stop": -19,
    "serpiente.switch": -21,
    "eclipse.fire": -8,
    "eclipse.switch": -18,
    "dry": -20,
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
    t = clock(0.24)
    sweep = phase(55 + u(108, 122) * np.maximum(0, 1 - t / u(0.064, 0.076)) ** 2)
    thump = np.tanh(1.6 * np.sin(sweep)) * np.exp(-t / 0.049)
    body = air(t, 215, u(990, 1270)) + 0.55 * air(t, 530, 1460)
    body = np.tanh(1.28 * body) * np.exp(-t / u(0.032, 0.04))
    crack = air(t, 1700, 9500) * np.exp(-t / 0.01)
    muzzle = np.tanh(2.45 * (thump + 1.35 * body + 1.15 * crack))
    muzzle *= np.exp(-np.maximum(t - 0.052, 0) / 0.033)
    out = blank(0.81)
    add(out, 0, muzzle)
    add(out, 0.093, burst(0.25, 48, 155, 0.062, 0.025), 0.16)
    pump = blank(0.81)
    back = u(0.39, 0.433)
    jaguar_slide(pump, back, u(0.072, 0.099), False)
    jaguar_slide(pump, back + u(0.168, 0.2), u(0.068, 0.091), True)
    return out + 0.12 * pump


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
            add(out, 0, undertow(0.24)[::-1], 0.46)
            grit(out, 0.04, 0.124, 31, 480, 2800, 0.36)
            bolt(out, 0.173, 0.55, 0.89)
            bolt(out, 0.224, 1.04, 0.52)
            add(out, 0.228, burst(0.25, 68, 169, 0.046), 0.83)
    return room(out, "plaza", 0.108)
