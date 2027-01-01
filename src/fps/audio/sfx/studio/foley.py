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
    "hit.stone": -25,
    "hit.earth": -25,
    "hit.grass": -25,
    "hit.wood": -24,
    "hit.armor": -21,
    "hit.flesh": -22,
    "hit.enemy": -19,
    "hit.kill": -15,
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


def impact(material):
    out = blank(0.55)
    if material == "stone":
        add(out, 0, strike("stone", u(327, 481)), 0.91)
        add(out, 0.002, burst(0.09, 850, 5100, 0.011), 0.42)
        add(out, 0.005, strike("stone", u(121, 165)), 0.88)
        add(out, 0.006, piston(u(54, 68), 0.043, 1.35), 1.73)
        add(out, 0.008, burst(0.19, 181, 1370, 0.044), 0.83)
        grit(out, 0.012, 0.17, 31, 230, 4210, 0.38)
        for d in u(0.06, 0.31, 8):
            add(out, d, strike("stone", u(690, 1830), 0.38), 0.14 * np.exp(-d * 5))
    elif material in ("earth", "grass"):
        add(out, 0, burst(0.23, 74, 420, 0.035), 1.16)
        add(out, 0.003, burst(0.15, 260, 2300, 0.022), 0.66)
        grit(out, 0.006, 0.15, 58, 360, 4900, 0.51)
        grit(out, 0.05, 0.29, 41, 1360, 6700, 0.24)
        if material == "grass":
            add(out, 0.001, burst(0.173, 1850, 8400, 0.031), 0.68)
            grit(out, 0.038, 0.219, 61, 1950, 10000, 0.37)
    elif material == "wood":
        add(out, 0, strike("wood", u(120, 160), 1.47), 1.36)
        add(out, 0.001, burst(0.04, 870, 9300, 0.009), 0.88)
        for d in u(0.003, 0.058, 11):
            add(out, d, strike("wood", u(360, 1550), 0.43), 0.46 * np.exp(-d * 18))
        grit(out, 0.021, 0.2, 21, 920, 5800, 0.32)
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
        spray(out, 0.007, 0.094, 40, 0.88)
        add(out, 0.023, burst(0.13, 72, 257, 0.035), 0.84)
        grit(out, 0.016, 0.066, 17, 141, 1035, 0.54)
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
    if name.startswith("hit.") and name[4:] in ("stone", "earth", "grass", "wood", "flesh", "armor"):
        return room(impact(name[4:]), "plaza", 0.15)
    out = blank(2)
    if name == "explosion":
        for d, f in [(0, 0.89), (0.016, 0.73), (0.052, 0.59)]:
            blast(out, d, f * u(0.9, 1.1), 1.23)
        add(out, 0.09, burst(1.85, 32, 167, 0.33, 0.039), 1.17)
        grit(out, 0.042, 0.97, 119, 230, 4900, 0.79)
        for d in u(0.13, 1.22, 27):
            add(out, d, strike("stone", u(160, 1090)), 0.61 * np.exp(-2.2 * d))
        return room(out, "court", 0.48)
    if name.startswith("xp."):
        return xp(name[3:])
    if name.startswith("hit."):
        return crunch(name)
    elif name == "melee.swing":
        add(out, 0, swipe(0.23, 1.06))
        add(out, 0.054, strike("iron", 880), 0.16)
    elif name == "finisher.start":
        add(out, 0, swipe(0.175, 1.58))
        bolt(out, 0.075, 0.56, 1.63)
        add(out, 0.083, burst(0.07, 240, 1700, 0.011), 0.48)
    elif name == "finisher.hit":
        add(out, 0, impact("flesh"), 1.36)
        add(out, 0.004, piston(49, 0.098, 3.68), 3.16)
        add(out, 0.029, impact("wood"), 0.89)
        for d in [0.061, 0.104, 0.138]:
            add(out, d, strike("wood", u(182, 395), 0.54), 1.18)
        spray(out, 0.043, 0.41, 113, 1.02)
        add(out, 0.15, swipe(0.26, 1.03), 0.78)
        add(out, 0.27, impact("earth"), 0.48)
    elif name == "tool.use":
        t = clock(0.67)
        p = phase(shape(t, 42, 94, 68, 61, 82, 115, 32) * (1 + 0.053 * wander(t, 69)))
        cutter = np.tanh(4 * np.sin(p) + 1.7 * np.sin(5.3 * p))
        teeth = np.maximum(0, np.sin(p * 3)) ** 6
        cutter += teeth * air(t, 780, 6100) + 0.44 * air(t, 145, 980)
        add(out, 0, cutter * shape(t, 0.23, 1, 0.74, 0.89, 0.81, 0.52, 0))
        for d in [0.12, 0.23, 0.29, 0.38]:
            add(out, d, impact("flesh"), 0.58)
            add(out, d, impact("wood"), 0.39)
        for d in [0.48, 0.61, 0.71]:
            bolt(out, d, 0.51, 1.3)
    elif name == "tool.ready":
        bolt(out, 0, 0.73)
        add(out, 0.057, strike("hide", 115), 1.11)
        add(out, 0.061, burst(0.19, 115, 823, 0.056), 0.48)
    return room(out, "court" if name.startswith(("finisher", "tool")) else "plaza", 0.14)
