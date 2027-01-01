import os
import sys
from pathlib import Path

os.environ["OPENBLAS_NUM_THREADS"] = "1"
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "sfx/studio"))

import argparse
import subprocess
from zlib import crc32

import numpy as np
from acoustics import burst, rng
from charts import SONGS
from instruments import (
    RATE,
    air,
    amp,
    band,
    cabinet,
    choir,
    clay,
    clock,
    drum,
    eq,
    fade,
    grind,
    low_end,
    pluck,
    sat,
    shape,
    strike,
    u,
)
from ringing import scan
from scipy import signal

DEST = Path(__file__).parent / "stems"


def write(name, data, bitrate):
    if name.endswith(("-ritual", "-pulse")):
        for channel in np.atleast_2d(data):
            channel[:] = scan(channel, RATE, suppress=True, music=True)
    channels = 1 if data.ndim == 1 else len(data)
    raw = np.asarray(data.T, dtype="<f4").tobytes()
    dest = DEST / (name + ".ogg")
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-f",
            "f32le",
            "-ar",
            str(RATE),
            "-ac",
            str(channels),
            "-i",
            "-",
            "-c:a",
            "libopus",
            "-b:a",
            str(bitrate) + "k",
            "-vbr",
            "off",
            "-application",
            "audio",
            "-compression_level",
            "10",
            str(dest),
        ],
        input=raw,
        check=True,
    )
    print(name, round(len(data.T) / RATE, 2), "s", dest.stat().st_size, "bytes", flush=True)


def lay(track, at, x, gain=1, pan=0):
    i = round(at * RATE) % track.shape[-1]
    if track.ndim == 2:
        x = x[None, :] * np.sqrt([[1 - pan], [1 + pan]])
    dest = track[..., i : i + x.shape[-1]]
    n = dest.shape[-1]
    dest += x[..., :n] * gain
    if n < x.shape[-1]:
        track[..., : x.shape[-1] - n] += x[..., n:] * gain


def send(x, space, amt):
    t = clock(space)
    ir = band(rng.normal(size=len(t)), 125, 7400)
    ir *= np.exp(-6.4 * t / space) * (t > 0.014)
    ir /= np.linalg.norm(ir)
    diffuse = signal.oaconvolve(x, ir)
    x += amt * diffuse[: len(x)]
    x[: len(ir) - 1] += amt * diffuse[len(x) :]


def target(x, db, drive):
    x = sat(x, drive)
    return x * (10 ** (db / 20) / np.sqrt(np.mean(x * x)))


class Press:
    def __init__(self, song):
        self.song = song
        self.step = 15 / song.bpm
        self.form = song.sections.replace(" ", "")
        self.n = round(len(self.form) * 64 * self.step * RATE)
        self.skins = np.zeros((2, self.n))
        self.strings = np.zeros_like(self.skins)
        self.sub = np.zeros(self.n)
        self.cut = np.zeros(self.n)
        self.vox = np.zeros(self.n)

    def hit(self, kind, time, gain, pan=0):
        lay(self.skins, time, drum(kind, int(u(0, 7))), gain * u(0.91, 1.05), pan)
        if kind == "kick":
            t = clock(0.22)
            lay(self.cut, time, np.exp(-t / 0.052), gain)

    def riff(self, phrase, mode, bar, at, block):
        s = self.step
        root = self.song.root * (2 ** (-2 / 12) if mode == "G" else 1)
        if mode == "D" and block >= 10:
            root *= 2 ** (2 / 12)
        for k, symbol in enumerate(phrase):
            if symbol in ".-":
                continue
            dead = symbol == "x"
            note = 0 if dead else int(symbol, 16)
            units = 1
            while k + units < 16 and phrase[k + units] == "-":
                units += 1
            accent = k == 0 or units >= 2 or k in self.song.logs
            vol = 1 if accent else 0.79
            slide = 0.53 if mode == "G" and units >= 3 and bar % 2 == 0 else 0
            if mode == "E" and units >= 4:
                slide = 1.5
            when = at + s * k + u(-0.0019, 0.0019)
            hz = root * 2 ** (note / 12)
            if not dead:
                lay(self.sub, when, low_end(hz, units, s, int(u(0, 3)), slide), vol)
            for i, side in enumerate([-1, 1]):
                dry = pluck(hz, units, s, side, int(u(0, 4)), dead, slide)
                lay(self.strings[i], when + u(-0.0041, 0.0043), dry, vol * u(0.89, 1.09))
            if mode not in "CE" and not dead and (accent or mode in "BFH" or k % 2 == 0):
                self.hit("kick", when, 1 if accent else 0.81)
            if mode == "E" and k == 0:
                self.hit("kick", when, 0.95)
            if units >= 4 and note >= 3:
                t = clock(units * s)
                feedback = np.sin(t * hz * 6.016 * np.pi + 0.83 * np.sin(t * 28))
                lay(self.vox, when, feedback * shape(t, 0, 0.06, 0.27, 0.4, 0.01), 0.44)

    def kit(self, mode, bar, at, block):
        s = self.step
        half = mode in "DGE"
        blast = mode == "C" and (block > 6 or bar > 1)
        if self.song.name == "Coloso" and mode in "GDH":
            for k in [0, 4, 5, 10, 13]:
                self.hit("tom3", at + s * k, 0.67)
                self.hit("steel", at + s * k, 0.34, -0.6 if k % 2 else 0.6)
        if self.song.name == "Pedernal" and mode in "AH":
            for k in [1, 5, 9, 13]:
                self.hit("kick", at + s * k, 0.76)
        if self.song.name == "Ceniza" and mode in "DB":
            for j, k in enumerate([2, 5.5, 6.5, 10, 13.5]):
                self.hit("log" + str(j % 3), at + s * k, 0.39, (-1) ** j * 0.6)
        if mode == "C":
            for k in range(16):
                if bar == 3 and k >= 12:
                    break
                self.hit("kick", at + s * k + u(-0.002, 0.002), 1 if k % 4 == 0 else 0.79 if k % 2 else 0.87)
        snares = [8] if half else list(range(1, 16, 2)) if blast else [4, 12]
        if mode == "F":
            snares = list(range(0, 16, [4, 3, 2, 1][bar]))
        if mode == "E" and bar < 3:
            snares = []
        for k in snares:
            if mode == "F" and bar == 3 and k >= 12:
                break
            self.hit("snare", at + k * s + u(-0.001, 0.006), 0.85 if blast else 0.98)
        if mode in "ABDH" and bar in (1, 2):
            self.hit("snare", at + s * (10 if half else 7.5), 0.21)
        if mode != "E":
            cym = {"A": "open", "B": "china", "C": "ride", "D": "ride", "F": "hat", "G": "china", "H": "crash"}[mode]
            for k in range(0, 16, 4 if half or cym in ("china", "crash") else 2):
                if mode == "F" and bar == 3 and k >= 12:
                    continue
                strength = (0.25 if k % 4 == 0 else 0.16) * (0.78 if cym in ("china", "crash") else 1)
                self.hit(cym, at + k * s + u(-0.003, 0.004), strength, -0.35 if cym in ("open", "hat") else 0.39)
        if bar == 0:
            self.hit("crash", at, 0.35, -0.61)
            self.hit("steel", at, 0.35)
        if bar == 3 and mode not in "EF":
            for i, k in enumerate([11, 12.5, 13, 14, 14.5, 15]):
                self.hit("tom" + str(i * 4 // 6), at + k * s + u(-0.003, 0.002), 0.61 + 0.22 * i / 6, -0.56 + 0.22 * i)
        for j, k in enumerate(self.song.logs):
            if mode == "F" and bar == 3 and k >= 12:
                continue
            self.hit(
                f"log{(j + bar) % 3}", at + k * s + u(-0.004, 0.004), 0.36 if mode in "AEF" else 0.19, (-1) ** j * 0.44
            )
        if bar == 3 and mode == "F":
            self.hit("steel", at + 12 * s, 0.7)

    def ritual(self, mode, bar, at, block):
        s = self.step
        f = self.song.root
        if mode in "BDGH" and bar in (0, 2):
            pitch = 2 ** (-2 / 12) if mode == "G" else 1
            for i, k in enumerate([0, 6, 10] if mode != "D" else [0, 8]):
                note = self.song.hook[(bar + i + block // 4) % 8]
                lay(self.vox, at + k * s, choir(s * (5 if i == 0 else 3), f * 2 ** (note / 12) * pitch), 0.52)
        if mode in "AEFH" or (mode == "B" and bar % 2):
            for i, k in enumerate([0, 3, 6, 10] if bar % 2 == 0 else [2, 6, 8, 11]):
                note = self.song.hook[(4 * (bar % 2) + i) % 8]
                duration = s * (1.53 if i in (0, 2) else 2.74)
                freq = f * 4 * 2 ** (note / 12)
                flute = clay(duration, freq)
                lay(self.vox, at + k * s, flute, 0.53 if mode == "E" else 0.29)
                lay(self.vox, at + (k + 3) * s, flute, 0.086)
        if bar == 3 and (mode in "BCEF" or block % 4 == 3):
            lay(self.vox, at + 8 * s, clay(7.7 * s, f * 19, True), 0.63)
            lay(self.sub, at + 8 * s, grind(7.8 * s, f * 1.5), 0.56)
        if mode in "CG" and bar in (0, 2):
            lay(self.vox, at, grind(7 * s, f * 3), 0.55)
        if self.song.name == "Coloso" and mode in "GH" and bar % 2:
            lay(self.vox, at, choir(s * 10, f * 2), 0.78)
            lay(self.vox, at + 11 * s, clay(4.4 * s, f * 22, True), 0.58)
        if self.song.name == "Ceniza" and mode in "DE":
            lay(self.vox, at + 2 * s, clay(9 * s, f * 8 * 2 ** ([5, 8, 7, 1][bar] / 12)), 0.34)
        if bar == 3:
            for i in range(2):
                lay(self.strings[i], at + 10 * s, burst(5.7 * s, 1700, 6200, s * 1.37)[::-1], 0.076)
        if mode == "F" and bar == 3:
            for i in range(4):
                lay(self.vox, at + (12 + i) * s, grind(0.59 * s, f * (4 - i * 0.5)), 0.62)
        if mode == "G" and bar == 0:
            lay(self.sub, at, grind(9 * s, f * 1.31), 0.9)

    def print(self, name):
        for block, mode in enumerate(self.form):
            for bar, phrase in enumerate(self.song.themes[mode]):
                assert len(phrase) == 16, (mode, phrase, len(phrase))
                at = (block * 64 + bar * 16) * self.step
                self.riff(phrase, mode, bar, at, block)
                self.kit(mode, bar, at, block)
                self.ritual(mode, bar, at, block)
        duck = np.maximum(0.32, 1 - 0.72 * self.cut)
        for i, side in enumerate([-1, 1]):
            x = amp(self.strings[i], side)
            send(x, 0.23, 0.097)
            self.strings[i] = x * (0.55 + 0.45 * duck)
            send(self.skins[i], 0.47, 0.185)
        for block, mode in enumerate(self.form):
            if mode not in "FCEH":
                continue
            end = round((block + 1) * 64 * self.step * RATE)
            size = round(self.step * RATE * (0.5 if mode == "C" else 1))
            for bed in [self.strings, self.skins]:
                src = bed[:, end - 5 * size : end - 4 * size].copy()
                for i in range(4):
                    start = end - (4 - i) * size
                    stutter = src if i % 2 == 0 else src[:, ::-1]
                    bed[:, start : start + size] = stutter * np.interp(
                        np.arange(size) / size, [0, 0.04, 0.58, 0.63, 1], [0, 1, 1, 0, 0]
                    )
        for i in range(2):
            self.skins[i] = eq(eq(self.skins[i], 49, 1.25, -3.2), 217, 0.86, 2.2)
        self.skins = target(self.skins, -18.9, 1.29)
        self.skins += target(eq(self.sub * duck, 55, 0.81, -4.4), -21.4, 1.44)
        self.strings = target(self.strings, -17.7, 1.12)
        send(self.vox, 0.99, 0.24)
        self.vox = target(eq(band(self.vox, 93, 6900), 2150, 1.2, -3) * duck, -24, 1.58)
        for data in (self.skins, self.strings, self.vox):
            for channel in np.atleast_2d(data):
                fade(channel, 0.0008, 0.004)
        write(name + "-pulse", self.skins, 96)
        write(name + "-amp", self.strings, 96)
        write(name + "-ritual", self.vox, 48)


def intermission():
    t = clock(38.4)
    bed = np.zeros((2, len(t)))
    for i in range(2):
        for j, f in enumerate([38.02, 46.24, 69.375, 92.56, 139.03, 195.74]):
            p = t * 2 * np.pi * f * (1 + 0.0023 * i)
            bed[i] += 0.39 * np.sin(p + 1.42 * np.sin(p * 0.501)) * (0.59 + 0.41 * np.sin(t * (0.49 + j * 0.27) + i))
        bed[i] += 0.18 * air(t, 78, 891)
        bed[i] = fade(sat(bed[i], 1.2), 0.3, 0.4)
    for k in range(24):
        at = 1.6 * k
        lay(bed, at, drum("tom3", k % 5), 1.7)
        lay(bed, at + 0.26, drum("log0", k % 3), 0.68, 0.5)
        if k % 3 == 1:
            lay(bed, at + 0.57, choir(2.83, 92.5), 0.71, -0.25)
        if k % 6 == 3:
            lay(bed, at + 0.85, clay(1.36, 678, True), 0.28, 0.6)
        if k % 4 == 2:
            lay(bed, at + 0.68, strike("iron", 95, 5), 0.62, -0.7)
    for channel in bed:
        send(channel, 2.4, 0.6)
    write("dread", target(bed, -23.2, 0.94), 76)
    for name in ["taken", "death"]:
        x = np.zeros(2 * RATE)
        lay(x, 0, drum("kick", 0), 1.2)
        lay(x, 0.003, drum("steel", 2), 0.71)
        if name == "taken":
            for d in [.01,.045,.11]:
                lay(x, d, strike("hide", u(79,117), 1.54), .64)
            lay(x, .014, burst(.29, 70, 1140, .037), .49)
            lay(x, 0.07, choir(0.53, 87), 0.39)
        else:
            lay(x, 0, grind(1.4, 73), 0.88)
            lay(x, 0.06, clay(0.81, 719, True), 0.39)
        send(x, 0.56, 0.31)
        write(name, fade(target(x, -21, 1.1)), 56)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("songs", nargs="*")
    args = parser.parse_args()
    DEST.mkdir(exist_ok=True)
    for key in args.songs or ["dread", *SONGS]:
        for fn in (drum, low_end, pluck, cabinet):
            fn.cache_clear()
        rng.bit_generator.state = np.random.default_rng(crc32(key.encode())).bit_generator.state
        if key == "dread":
            intermission()
        else:
            Press(SONGS[key]).print(key)
