import numpy as np
from acoustics import (
    RATE,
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
    piston,
    room,
    shape,
    strike,
    throat,
    u,
    wander,
)

LEVELS = {
    "hit.stone": -21,
    "hit.earth": -25,
    "hit.grass": -25,
    "hit.wood": -21,
    "hit.armor": -18,
    "hit.flesh": -18,
    "hit.bone": -18,
    "hit.enemy": -19,
    "hit.kill": -14,
    "hit.weak": -16,
    "xp.crush": -22,
    "xp.chain": -19,
    "xp.rampage": -17,
    "explosion": -9,
    "player.step.stone": -31,
    "player.step.earth": -31,
    "player.step.grass": -31,
    "player.step.wood": -31,
    "player.land": -21,
    "player.jump": -26,
    "player.airjump": -22,
    "player.mantle": -22,
    "player.hurt": -15,
    "player.armor": -15,
    "player.blow": -12,
    "player.death": -11,
    "player.heart": -21,
    "melee.swing": -20,
    "finisher.start": -16,
    "finisher.hit": -9,
    "tool.use": -13,
    "tool.ready": -20,
}


def swipe(sec, scale):
    t = clock(sec)
    x = air(t, 115 * scale, 510 * scale) * shape(t, 0.02, 0.27, 0.85, 0.6, 0.08, 0)
    x += air(t, 560 * scale, 2700 * scale) * shape(t, 0, 0.09, 0.51, 0.28, 0, 0)
    x += air(t, 2300, 10100) * shape(t, 0, 0.21, 0.09, 0.12, 0.06, 0)
    return x * np.clip(0.68 + 0.18 * wander(t, 104), 0.15, 1.4)


def spray(out, at, span, n, gain):
    for d in u(0, span, n):
        freq = np.exp(u(np.log(260), np.log(2360)))
        t = clock(u(0.017, 0.034))
        p = phase(freq * shape(t, 1, 1.35, 1.61, 1.19))
        splash = np.sin(p) + air(t, 360, 4800) * 0.84
        add(out, at + d, splash * env(t, 0.0008, u(0.002, 0.008)), gain * u(0.46, 1) * np.exp(-2 * d / span))


def fracture(out, at, scale, gain):
    root = u(388, 499) * scale
    add(out, at, burst(0.032, 980, 3900, 0.004), 1.7 * gain)
    add(out, at, strike("wood", root, 0.32), gain)
    add(out, at + 0.003, burst(0.075, root * 0.77, root * 1.2, 0.014), gain)
    for delay in u(0.008, 0.038, 6):
        add(out, at + delay, strike("stone", root * u(1.2, 3.3), 0.14), gain * u(0.24, 0.62))


def rubble(out, at, span, count, gain):
    for delay in u(0, span, count):
        freq = u(210, 1400)
        gap = u(0.039, 0.138)
        level = gain * (1 - 0.68 * delay / span) * u(0.37, 1)
        for bounce in range(3):
            add(out, at + delay, strike("stone", freq, 0.38), level)
            delay += gap
            gap *= 0.57
            level *= 0.43


def impact(material):
    out = blank(0.55)
    if material == "stone":
        add(out, 0, strike("stone", u(490, 720), 0.58), 1.25)
        add(out, 0.001, burst(0.09, 850, 3300, 0.014), 1.51)
        add(out, 0.004, strike("stone", u(141, 195)), 0.85)
        add(out, 0.008, burst(0.19, 181, 1370, 0.028), 0.64)
        grit(out, 0.012, 0.14, 26, 340, 2900, 0.56)
        rubble(out, 0.065, 0.24, 7, 0.31)
    elif material in ("earth", "grass"):
        add(out, 0, burst(0.23, 74, 420, 0.035), 1.16)
        add(out, 0.003, burst(0.15, 260, 2300, 0.022), 0.66)
        grit(out, 0.006, 0.15, 58, 360, 4900, 0.51)
        grit(out, 0.05, 0.29, 41, 1360, 6700, 0.24)
        if material == "grass":
            add(out, 0.001, burst(0.173, 1850, 8400, 0.031), 0.68)
            grit(out, 0.038, 0.219, 61, 1950, 10000, 0.37)
    elif material == "wood":
        add(out, 0, strike("wood", u(112, 159), 1.22), 1.22)
        fracture(out, 0.003, 0.67, 0.77)
        for d in u(0.022, 0.107, 12):
            add(out, d, strike("wood", u(247, 957), 0.27), 0.69 * np.exp(-d * 14))
        grit(out, 0.021, 0.18, 36, 730, 3300, 0.54)
    elif material == "bone":
        fracture(out, 0, 1, 1.12)
        fracture(out, u(0.033, 0.052), 1.46, 0.57)
        grit(out, 0.014, 0.097, 25, 790, 2640, 0.58)
    elif material == "armor":
        add(out, 0, strike("iron", u(139, 202), 0.51), 1.17)
        add(out, 0.003, burst(0.09, 230, 1800, 0.012), 0.86)
        add(out, 0.009, piston(81, 0.032, 2), 1.14)
        grit(out, 0.007, 0.11, 19, 1300, 9300, 0.32)
    elif material == "flesh":
        add(out, 0, strike("hide", u(80, 120), 1.68), 1.29)
        add(out, 0.001, burst(0.16, 240, 1080, 0.018), 1.28)
        add(out, 0.002, burst(0.09, 1700, 8300, 0.013), 0.67)
        spray(out, 0.004, 0.107, 34, 0.69)
        spray(out, 0.068, 0.27, 16, 0.24)
    return out


def bullet(material):
    out = impact(material)
    if material == "flesh":
        add(out, 0.002, burst(0.18, 54, 172, 0.046), 1.53)
        for d in u(0.014, 0.102, 9):
            add(out, d, burst(0.052, 170, 710, 0.008), 0.66)
            spray(out, d, 0.017, 9, 1.16)
        spray(out, 0.113, 0.183, 32, 0.59)
    elif material == "armor":
        add(out, 0, strike("iron", u(490, 655), 0.23), 1.33)
        add(out, 0.004, burst(0.083, 1100, 3200, 0.019), 1.45)
        for d in [0.019, 0.046, 0.063]:
            add(out, d, strike("iron", u(245, 380), 0.22), 0.65)
    return room(out, "plaza", 0.043 if material == "bone" else 0.15)


def step(surface):
    out = blank(0.33)
    heel = u(78, 124)
    toe = u(0.047, 0.083)
    add(out, 0, strike("hide", heel, 1.13), 0.81)
    add(out, 0, burst(0.14, 49, 248, 0.034, 0.004), 0.95)
    add(out, toe, strike("hide", heel * 1.36), 0.56)
    add(out, toe, burst(0.14, 103, 430, 0.029, 0.002), 0.61)
    add(out, 0.012, swipe(0.164, 1.78), 0.21)
    if surface == "stone":
        add(out, 0.002, strike("stone", u(305, 458), 0.76), 0.68)
        add(out, toe + 0.002, strike("stone", u(513, 764), 0.55), 0.37)
        add(out, 0.007, burst(0.09, 630, 4600, 0.013), 0.38)
        grit(out, toe, 0.069, 18, 1270, 6800, 0.18)
    elif surface == "wood":
        add(out, 0.001, strike("wood", u(125, 173), 1.44), 0.78)
        add(out, toe, strike("wood", u(271, 367)), 0.46)
        grit(out, toe, 0.073, 13, 490, 1700, 0.22)
    elif surface == "earth":
        grit(out, 0, 0.087, 55, 250, 2750, 0.48)
        grit(out, toe, 0.121, 72, 660, 4800, 0.39)
        add(out, toe, burst(0.18, 295, 1230, 0.031, 0.008), 0.59)
    else:
        for at in [0, toe]:
            grit(out, at, 0.124, 67, 1900, 10200, 0.29)
            add(out, at, burst(0.127, 2350, 7100, 0.042, 0.014), 0.53)
            add(out, at, burst(0.144, 480, 2910, 0.049, 0.008), 0.54)
    return out


def player(action):
    out = blank(1.57)
    if action == "land":
        add(out, 0, step("stone"))
        add(out, 0.046, step("earth"), 0.81)
        add(out, 0.009, piston(55, 0.071), 2.24)
        bolt(out, 0.088, 0.16, 1.71)
    elif action == "jump":
        add(out, 0, step("earth"), 0.41)
        add(out, 0.015, swipe(0.27, 1.34), 1.36)
        add(out, 0.039, burst(0.215, 670, 3800, 0.044, 0.029), 0.62)
    elif action == "airjump":
        add(out, 0, swipe(0.31, 0.8))
        add(out, 0.024, burst(0.29, 2400, 13400, 0.059, 0.011), 0.48)
        add(out, 0.017, piston(79, 0.082, 2.8), 1.2)
        add(out, 0.038, burst(0.07, 150, 960, 0.021), 0.37)
    elif action == "mantle":
        for at in [0, 0.056]:
            add(out, at, strike("hide", u(150, 230)), 0.68)
            add(out, at, strike("stone", u(390, 510), 0.53), 0.29)
        grit(out, 0.058, 0.24, 77, 510, 5600, 0.35)
        add(out, 0.055, swipe(0.31, 1.37))
        add(out, 0.272, step("stone"), 0.41)
    elif action in ("hurt", "death"):
        death = action == "death"
        sec = 0.93 if death else 0.28
        t = clock(sec)
        grunt = throat(sec, u(104, 129), 1.02, [1.39, 1.14, 0.79, 0.69], [0.91, 0.69, 0.25, 0.16], 0.47)
        add(out, 0, impact("flesh"), 0.58)
        add(out, 0.037, grunt * shape(t, 0.38, 1, 0.58, 0.33, 0.26, 0), 1.13)
        add(out, 0.041, burst(sec, 370, 2400, sec * 0.32, 0.022), 0.39)
        if death:
            add(out, 0.3, swipe(0.44, 0.66), 0.76)
            add(out, 0.61, impact("earth"), 1.15)
            add(out, 0.64, piston(45, 0.18), 1.93)
            bolt(out, 0.86, 0.29)
    elif action == "armor":
        add(out, 0, impact("armor"))
        add(out, 0.009, piston(83, 0.068), 1.77)
    elif action == "blow":
        add(out, 0, piston(u(41, 48), 0.115, 2.9), 2.7)
        add(out, 0.002, burst(0.31, 47, 210, 0.062, 0.002), 1.9)
        add(out, 0.001, strike("hide", u(62, 84), 1.6), 1.1)
        add(out, 0.006, burst(0.1, 190, 1150, 0.016), 0.85)
        add(out, 0.06, burst(0.62, 52, 330, 0.15, 0.04), 0.5)
    elif action == "heart":
        for d, f, a in [(0, u(52, 63), 1), (u(0.131, 0.176), u(67, 82), 0.68)]:
            add(out, d, piston(f, 0.042, 0.54), a)
            add(out, d, burst(0.13, 52, 179, 0.026, 0.005), 0.46 * a)
    return out


def crunch(name):
    out = blank(0.38)
    kill = name == "hit.kill"
    weak = name == "hit.weak"
    add(out, 0, burst(0.12, 160, 640, 0.017), 1.15)
    add(out, 0.001, burst(0.064, 580, 3600, 0.005), 1.06)
    add(out, 0.002, strike("hide", u(75, 114), 1.05), 1.39)
    add(out, 0.004, piston(u(48, 59) if kill else u(73, 93), 0.043 if kill else 0.024, 2.37), 2.14)
    for d in u(0.004, 0.041 if kill else 0.023, 6 if kill else 3):
        add(out, d, strike("wood", u(128, 347), 0.24), u(0.41, 0.91))
        add(out, d, burst(0.038, 450, 2600, 0.004), 0.71)
    if weak:
        add(out, 0.034, burst(0.063, 280, 2170, 0.009), 0.97)
        add(out, 0.035, strike("hide", 143, 0.61), 1.35)
    if kill:
        fracture(out, 0.031, 1.37, 1.27)
        add(out, 0.072, burst(0.137, 64, 212, 0.031), 1.54)
        add(out, 0.075, strike("hide", 108, 0.86), 1.32)
        grit(out, 0.069, 0.077, 21, 310, 1870, 0.81)
    return room(out, "court", 0.125)[: int(RATE * (0.24 if kill else 0.155))]


def xp(action):
    depth = ["crush", "chain", "rampage"].index(action)
    out = blank(0.48)
    add(out, 0.012, piston(u(51, 61) - depth * 5, 0.044 + depth * 0.014, 1.87), 1.4)
    add(out, 0.018, burst(0.19, 67, 382, 0.039), 0.83)
    for i in range(1 + depth):
        add(out, 0.023 + i * 0.027, strike("hide", u(70, 113), 1.52), 0.74)
    if depth:
        sec = 0.115 + 0.067 * depth
        t = clock(sec)
        growl = throat(sec, 65, 0.51, [1.28, 0.81, 0.55], [0.76, 0.53, 0.15], 1.1, 26)
        add(out, 0.019, growl * shape(t, 0.1, 1, 0.56, 0.13, 0), depth * 0.46)
        grit(out, 0.029, 0.098, 18 * depth, 180, 1190, 0.42)
    return room(out, "court", 0.19)[: int(RATE * (0.23 + 0.087 * depth))]


def foley(name):
    if name.startswith("player.step"):
        return room(step(name.split(".")[-1]), "plaza", 0.085)
    if name.startswith("player."):
        return room(player(name.split(".")[1]), "plaza", 0.093)
    if name.startswith("hit.") and name[4:] in ("stone", "earth", "grass", "wood", "flesh", "armor", "bone"):
        return bullet(name[4:])
    out = blank(2)
    if name == "explosion":
        add(out, 0, burst(0.064, 1410, 6770, 0.009, 0.0001), 4.3)
        blast(out, 0, 1.14, 1.31)
        blast(out, u(0.009, 0.016), u(0.61, 0.72), 1.63)
        add(out, 0.017, burst(0.34, 221, 1430, 0.057), 1.51)
        add(out, 0.032, burst(1.83, 34, 124, 0.29, 0.018), 1.97)
        for d in [0.085, 0.149, 0.26]:
            add(out, d, burst(0.41, 90, 690, 0.067), 1.41 * np.exp(-5 * d))
        grit(out, 0.083, 0.53, 92, 390, 6100, 1.13)
        rubble(out, 0.17, 1.31, 38, 0.68)
        return room(out, "court", 0.37)
    if name.startswith("xp."):
        return xp(name[3:])
    if name.startswith("hit."):
        return crunch(name)
    elif name == "melee.swing":
        add(out, 0, swipe(0.18, u(1.51, 1.79)))
        add(out, 0.045, swipe(0.205, 0.57), 1.33)
        add(out, 0.076, burst(0.14, 89, 271, 0.034, 0.008), 0.83)
        grit(out, 0.135, 0.057, 14, 510, 2820, 0.33)
    elif name == "finisher.start":
        add(out, 0, strike("hide", 122), 0.93)
        add(out, 0, swipe(0.16, 0.68), 1.31)
        add(out, 0.031, burst(0.105, 390, 3600, 0.034)[::-1], 0.89)
        add(out, 0.073, swipe(0.154, 2.15), 0.71)
    elif name == "finisher.hit":
        add(out, 0, impact("flesh"), 1.36)
        add(out, 0.004, piston(49, 0.098, 3.68), 3.16)
        fracture(out, 0.003, 1.09, 1.87)
        fracture(out, 0.083, 0.71, 1.19)
        add(out, 0.119, impact("flesh"), 0.77)
        spray(out, 0.074, 0.43, 141, 1.38)
        add(out, 0.161, swipe(0.21, 1.51), 0.66)
        add(out, 0.352, impact("earth"), 0.74)
        add(out, 0.361, burst(0.29, 44, 151, 0.064), 0.78)
    elif name == "tool.use":
        bolt(out, 0, 0.94, 0.74)
        add(out, 0.009, burst(0.54, 67, 284, 0.125, 0.004), 1.54)
        add(out, 0.03, swipe(0.53, 1.34), 1.16)
        at = 0.016
        while at < 0.51:
            speed = np.interp(at, [0, 0.15, 0.28, 0.51], [0.29, 1, 0.84, 0.14])
            add(out, at, strike("iron", u(171, 345), 0.21), 0.71 * speed)
            add(out, at, burst(0.033, 650, 4590, 0.006), 0.97 * speed)
            at += u(0.006, 0.013) / speed
        bolt(out, 0.54, 0.64, 0.62)
    elif name == "tool.ready":
        add(out, 0, burst(0.111, 345, 2380, 0.034)[::-1], 0.65)
        bolt(out, 0.062, 0.53, 1.32)
        bolt(out, 0.113, 1.08, 0.78)
        add(out, 0.118, strike("wood", 148, 0.81), 0.84)
    return room(out, "court" if name.startswith(("finisher", "tool")) else "plaza", 0.14)
