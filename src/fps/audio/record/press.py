"""Plays charts.py with the recordings in takes.py, mixes the three stems of each song and prints them to stems/."""

import os

os.environ.setdefault("OPENBLAS_NUM_THREADS", "4")

import argparse
import subprocess
from pathlib import Path
from zlib import crc32

import numpy as np

import rig
from band import Bassist, Doubler, Drummer, Feel, Guitarist, Noise, Percussion, Ritual, root
from charts import SONGS
from mix import db, eq, hall, master, shape, squeeze, warm
from takes import LIBS, RATE, Log, Loop, Take, resample

HERE = Path(__file__).parent
DEST = HERE / "stems"
LOGS = Path.home() / ".cache/mayan-music-logs"
# Loudness of each stem at full, and the highest its peaks may reach.
LEVELS = {"pulse": (-13.3, -4.0), "amp": (-13.9, -5.5), "ritual": (-20.0, -7.0)}


def write(name, data, bitrate):
    data = np.atleast_2d(data)
    dest = DEST / (name + ".ogg")
    command = ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", str(len(data)), "-i", "-"]
    command += ["-c:a", "libopus", "-b:a", f"{bitrate}k", "-vbr", "off", "-application", "audio", "-compression_level", "10"]
    subprocess.run([*command, str(dest)], input=np.asarray(data.T, dtype="<f4").tobytes(), check=True)
    print(name, round(data.shape[1] / RATE, 2), "s", dest.stat().st_size, "bytes", flush=True)


def cells(phrase):
    """The notes of a bar: step, fret (None when choked) and length in steps."""
    out = []
    for k, symbol in enumerate(phrase):
        if symbol in ".-":
            continue
        units = 1
        while k + units < 16 and phrase[k + units] == "-":
            units += 1
        out.append((k, None if symbol == "x" else int(symbol, 16), units))
    return out


class Session:
    """The band in a room with one chart."""

    def __init__(self, key):
        self.key, self.song = key, SONGS[key]
        self.step = 15 / self.song.bpm
        self.form = self.song.sections.replace(" ", "")
        self.size = round(len(self.form) * 64 * self.step * RATE)
        sec = self.size / RATE
        self.rng = np.random.default_rng(crc32(key.encode()))
        self.log = Log()
        self.feel = Feel(len(self.form) * 64, self.rng)
        self.drums = Drummer(sec, self.rng, self.log)
        self.others = Percussion(sec, self.rng, self.log)
        self.pair = [Guitarist(sec, self.rng, self.log, side) for side in "LR"]
        self.second = [Doubler(sec, self.rng, self.log, side) for side in "LR"]
        self.noise = Noise(sec, self.rng, self.log)
        self.bass = Bassist(sec, self.rng, self.log)
        self.ritual = Ritual(sec, self.rng, self.log)
        self.low = Loop(sec)
        self.beats = {"kick": [], "snare": []}

    def when(self, step, own=0.0012):
        return step * self.step + self.feel.late(step, own)

    # The last steps of these sections are hit together and stopped dead: (first step, steps between hits).
    def stops(self, mode, bar):
        return {"F": (12, 1), "E": (12, 1), "H": (12, 1), "C": (14, 0.5)}.get(mode, (16, 1)) if bar == 3 else (16, 1)

    def strings(self, phrase, mode, bar, at, block):
        base = root(self.song) + (-2 if mode == "G" else 2 if mode == "D" and block >= 10 else 0)
        cut, gap = self.stops(mode, bar)
        last, kicks = base, {}
        for k, fret, units in cells(phrase):
            if k >= cut:
                break
            units = min(units, cut - k)
            accent = k == 0 or units >= 2 or k in self.song.logs
            up = k % 2 == 1
            gain = (1 if accent else 0.84) * (0.93 if up else 1)
            if fret is None:
                for player in self.pair:
                    player.choke(self.when(at + k, 0.0026), gain)
                continue
            note = last = base + fret
            glide = None
            if mode == "G" and units >= 3 and bar % 2 == 0:
                glide = [1, 1, 0.99, 0.76, 0.53]
            elif mode == "E" and units >= 4:
                glide = [1, 1, 1.01, 1.24, 1.5]
            if mode not in "CE" and (accent or mode in "BFH" or k % 2 == 0) or (mode == "E" and k == 0):
                kicks[k] = 0.9 if accent else 0.66
            sec = units * self.step
            for player in self.pair:
                time = self.when(at + k, 0.0026)
                if units == 1:
                    player.mute(time, note + 12, sec * 0.95, gain)
                else:
                    player.chord(time, note + 12, sec * 0.975, gain, up, glide)
            if units >= 2:
                for player in self.second:
                    player.chord(self.when(at + k, 0.0045), note + 12, sec * 0.96, gain, glide)
            self.bass.note(self.when(at + k, 0.0014) + 0.001, note, sec * (0.9 if units == 1 else 0.97), gain, glide)
            if units >= 4 and fret >= 3:
                self.noise.howl(self.when(at + k), note + 31, sec * 0.98, 1)
        for i in range(4 if cut < 16 else 0):
            k = cut + i * gap
            sec = gap * self.step * 0.56
            for player in self.pair:
                if gap == 1:
                    player.chord(self.when(at + k, 0.0018), last + 12, sec, 1)
                else:
                    player.mute(self.when(at + k, 0.0018), last + 12, sec * 1.4, 1)
            self.bass.note(self.when(at + k, 0.001), last, sec, 1)
            kicks[k] = 0.95
            if i % 2 == 0 or gap == 1:
                self.hit("snare", at + k, 0.8 + 0.05 * i)
        if bar == 3:
            self.noise.scrape(self.when(at + 10), 5.7 * self.step, 1 if cut == 16 else 0.5)
        return kicks

    def hit(self, kind, step, force, own=0.0016, late=0.0):
        time = self.when(step, own) + late
        self.drums.hit(kind, time, force)
        if kind in ("kick", "snare"):
            self.beats[kind].append((time, force))

    def kit(self, mode, bar, at, block, kicks):
        cut, _ = self.stops(mode, bar)
        half = mode in "DGE"
        blast = mode == "C" and (block > 6 or bar > 1)
        name = self.key
        if name == "coloso" and mode in "GDH":
            for k in [0, 4, 5, 10, 13]:
                self.hit("tom3", at + k, 0.78)
                self.others.hit("giant", self.when(at + k, 0.004), 1.0, -0.35 if k % 2 else 0.35)
                self.others.hit("steel", self.when(at + k, 0.003), 0.5, -0.6 if k % 2 else 0.6)
        if name == "pedernal" and mode in "AH":
            kicks |= {k: kicks.get(k, 0.62) for k in [1, 5, 9, 13] if k < cut}
        if name == "ceniza" and mode in "DB":
            for j, k in enumerate([2, 5.5, 6.5, 10, 13.5]):
                self.others.hit(f"log{j % 3}", self.when(at + k, 0.004), 0.8, (-1) ** j * 0.6)
        if mode == "C":
            kicks |= {k: 0.88 if k % 4 == 0 else 0.6 if k % 2 else 0.7 for k in range(cut) if k not in kicks}
        for k in sorted(kicks):
            self.hit("kick", at + k, kicks[k], 0.0013)
        snares = [8] if half else list(range(1, 16, 2)) if blast else [4, 12]
        if mode == "F":
            snares = list(range(0, 16, [4, 3, 2, 1][bar]))
        if mode == "E":
            snares = []
        for k in snares:
            if k < cut:
                force = 0.56 + 0.05 * (k % 4 == 1) if blast else 0.88
                if mode == "F" and bar == 3:
                    force = 0.45 + 0.45 * k / 12
                self.hit("snare", at + k, force, 0.0018, 0.0015)
        if mode in "ABDH" and bar in (1, 2):
            self.hit("snare", at + (10 if half else 7.5), 0.06)
        fill = [(11, 0), (12.5, 0), (13, 1), (14, 2), (14.5, 2), (15, 3)] if bar == 3 and mode not in "EF" else []
        fill = [(k, tom) for k, tom in fill if k < cut]
        if mode != "E":
            cymbal = {"A": "open", "B": "china", "C": "ride", "D": "ride", "F": "hat", "G": "china", "H": "crash"}[mode]
            for k in range(0, 16, 4 if half or cymbal in ("china", "crash") else 2):
                # Two hands: whoever plays the fill has left the cymbals, and the crash takes the first beat.
                if k >= cut or (fill and k >= 11) or (bar == 0 and k == 0):
                    continue
                self.hit(cymbal, at + k, 0.8 if k % 4 == 0 else 0.5, 0.0024)
        if bar == 0:
            self.hit("crash", at, 0.92)
            self.hit("china", at, 0.6)
            self.others.hit("steel", self.when(at), 0.7)
            self.others.hit("boom", self.when(at), 1.0)
        for i, (k, tom) in enumerate(fill):
            self.hit(f"tom{tom}", at + k, 0.62 + 0.07 * i, 0.0024)
        for j, k in enumerate(self.song.logs):
            if k < cut or mode != "F":
                strong = mode in "AEF"
                self.others.hit(f"log{(j + bar) % 3}", self.when(at + k, 0.003), 0.8 if strong else 0.45, (-1) ** j * 0.5)
                if strong and j % 2 == 0:
                    self.others.hit("giant", self.when(at + k, 0.004), 0.55, (-1) ** (j // 2) * 0.4)
        if bar == 3 and mode == "F":
            self.others.hit("steel", self.when(at + 12), 0.9)
            self.others.hit("boom", self.when(at + 12), 0.9)

    def rite(self, mode, bar, at, block):
        s, key, hook = self.step, root(self.song), self.song.hook
        play = self.ritual.play
        if mode in "BDGH" and bar in (0, 2):
            down = -2 if mode == "G" else 0
            for i, k in enumerate([0, 6, 10] if mode != "D" else [0, 8]):
                note = key + hook[(bar + i + block // 4) % 8] + down
                sec = s * (5 if i == 0 else 3)
                time = self.when(at + k, 0.004)
                play("trombones", time, note, sec, 1.1, -0.25)
                play("trombones", time + 0.006, note, sec, 0.9, 0.3)
                play("horns", time + 0.004, note + 12, sec, 0.45, 0.1)
                play("tuba", time, note - 12 if note >= 46 else note, sec, 0.8)
                if i == 0:
                    self.ritual.growl(time, sec, 0.35)
        if mode in "AEFH" or (mode == "B" and bar % 2):
            for i, k in enumerate([0, 3, 6, 10] if bar % 2 == 0 else [2, 6, 8, 11]):
                note = key + 24 + hook[(4 * (bar % 2) + i) % 8]
                sec = s * (1.53 if i in (0, 2) else 2.74)
                gain = 1.25 if mode == "E" else 0.8
                time = self.when(at + k, 0.005)
                play("violas", time, note, sec * 1.5, gain * 0.55, 0.45)
                play("celli", time + 0.003, note - 12, sec * 1.5, gain, 0.3)
                play("stabs", time + 0.002, note - 12, sec, gain * 0.7, -0.4)
                play("celli", self.when(at + k + 3, 0.005), note - 12, sec * 1.5, gain * 0.28, -0.6)
        if bar == 3 and (mode in "BCEF" or block % 4 == 3):
            self.ritual.scream(self.when(at + 8), 7.7 * s, 1.0, 0.25 * (-1) ** block, -2)
            play("basses", self.when(at + 8), key + 7, 7.8 * s, 1.0, glide=[1, 0.98, 0.9, 0.7, 0.5], track=self.low)
        if mode in "CG" and bar in (0, 2):
            time = self.when(at)
            play("trombones", time, key + 19, 7 * s, 0.9, -0.2, [1, 0.97, 0.9, 0.7, 0.5])
            play("basses", time, key + 7, 7 * s, 0.9, 0.2, [1, 0.97, 0.9, 0.7, 0.5])
        if self.key == "coloso" and mode in "GH" and bar % 2:
            time = self.when(at)
            for pan, note in ((-0.35, key + 12), (0.35, key + 12), (0, key)):
                play("trombones" if note > key else "tuba", time, note, 10 * s, 1.0, pan)
            self.ritual.growl(time, 10 * s, 0.7, -7)
            self.ritual.scream(self.when(at + 11), 4.4 * s, 0.9, -0.3, 1)
        if self.key == "ceniza" and mode in "DE":
            note = key + 24 + [5, 8, 7, 1][bar]
            play("shiver", self.when(at + 2), note, 9 * s, 0.9, 0.35, attack=0.2)
            play("horns", self.when(at + 2), note, 9 * s, 0.7, -0.3, attack=0.08)
        if mode == "F" and bar == 3:
            for i, move in enumerate([24, 22, 19, 16]):
                play("stabs", self.when(at + 12 + i), key + move, 0.59 * s, 1.1, -0.2)
                play("tuba", self.when(at + 12 + i), key + move - 12, 0.59 * s, 0.9, 0.2)
        if mode == "G" and bar == 0:
            self.ritual.breath(self.when(at), key + (0 if key > 27 else 12), 9 * s, 1.0)
            play("basses", self.when(at), key + 5, 9 * s, 0.9, glide=[1, 0.97, 0.9, 0.7, 0.5], track=self.low)

    def perform(self):
        for block, mode in enumerate(self.form):
            for bar, phrase in enumerate(self.song.themes[mode]):
                at = block * 64 + bar * 16
                kicks = self.strings(phrase, mode, bar, at, block)
                self.kit(mode, bar, at, block, kicks)
                self.rite(mode, bar, at, block)
        self.log.save(LOGS / f"{self.key}.json")
        return {"pulse": self.pulse(), "amp": self.amp(), "ritual": self.voices()}

    # ---------------------------------------------------------------- the desk

    def at_desk(self, x):
        """From the guitar rig's rate to the desk's, to the exact sample."""
        pad = rig.HEAD_RATE // 10 * 2
        y = resample(np.concatenate([x[-pad:], x, x[:pad]]), rig.HEAD_RATE, RATE)
        skip = pad * RATE // rig.HEAD_RATE
        return y[skip : skip + self.size]

    def ducked(self, x, depth, drum="kick"):
        """Room for a drum: short, and only as deep as it was hit hard."""
        gain = np.ones(self.size + RATE, dtype="float32")
        t = np.arange(int(0.16 * RATE)) / RATE
        for time, force in self.beats[drum]:
            i = int(time * RATE) % self.size
            dip = 1 - (1 - db(-depth)) * force * np.minimum(1, t / 0.002) * np.exp(-np.maximum(0, t - 0.03) / 0.035)
            gain[i : i + len(t)] = np.minimum(gain[i : i + len(t)], dip)
        gain[:RATE] = np.minimum(gain[:RATE], gain[self.size :])
        return x * gain[: self.size]

    def bassline(self):
        direct = self.bass.direct.data[0]
        clean = self.at_desk(direct)
        low = squeeze(eq(clean, ("above", 32, 2), ("below", 210, 2), ("low", 58, 0.7, 4)), -22, 5, 0.006, 0.09)
        bright = clean_boost(direct, 130, 900, 5, 0.5)
        grit = rig.speaker(self.at_desk(rig.head(bright)), 0.35)
        grit = eq(grit, ("above", 170, 3), ("bell", 700, 0.7, 7), ("bell", 1500, 1, 3), ("below", 4800, 2))
        body = eq(clean, ("above", 90, 2), ("bell", 450, 0.8, -4), ("bell", 1100, 1, 4), ("below", 5000, 2))
        return 1.0 * level(low, 0.1) + 0.42 * level(grit, 0.1) + 0.3 * level(body, 0.1)

    def pulse(self):
        d = {k: v.data for k, v in self.drums.tracks.items()}
        kick = eq(d["kick"], ("above", 34, 2), ("bell", 58, 1.0, 7), ("bell", 330, 0.8, -9), ("bell", 3800, 0.8, 11), ("bell", 7500, 1, 4))
        kick = squeeze(kick, -16, 3.5, 0.012, 0.07)
        snare = eq(d["snare"], ("above", 95, 2), ("bell", 190, 1.1, 2.5), ("bell", 520, 1, -4), ("bell", 3800, 0.7, 8), ("high", 8000, 0.7, 5))
        snare = squeeze(snare, -18, 4, 0.014, 0.1)
        toms = eq(d["toms"], ("above", 55, 2), ("bell", 95, 1, 4), ("bell", 420, 0.9, -8), ("bell", 4500, 0.9, 5))
        cymbals = eq(d["cymbals"], ("above", 420, 2), ("bell", 3200, 1.2, -3))
        over = eq(d["over"], ("above", 190, 2), ("bell", 450, 0.9, -4), ("bell", 3300, 1, -2), ("high", 9000, 0.7, 2))
        over = squeeze(over, -24, 2, 0.012, 0.15)
        room = eq(d["room"], ("above", 70, 2), ("bell", 380, 0.8, -4), ("below", 9000, 1))
        room = squeeze(room, -32, 8, 0.004, 0.13)
        kit = 1.2 * kick + 1.55 * snare + 1.0 * toms + 0.7 * cymbals + 1.1 * over + 0.6 * room
        kit = warm(kit + 0.35 * squeeze(kit, -28, 8, 0.002, 0.11), 0.9)
        o = {k: v.data for k, v in self.others.tracks.items()}
        wood = eq(o["wood"], ("above", 120, 2), ("bell", 260, 0.9, 4), ("bell", 1300, 0.9, -4), ("below", 5200, 2))
        skin = eq(o["skin"], ("above", 38, 2), ("bell", 90, 1, 3), ("bell", 320, 0.9, -4), ("below", 6000, 2))
        iron = eq(o["iron"], ("above", 200, 2), ("bell", 2400, 0.8, -6), ("below", 4200, 2))
        side = 0.5 * wood + 0.6 * skin + 0.28 * iron
        side = side + hall(side, 1.1, self.rng, 3800) * 0.35
        kit = level(kit, 0.115) + side * 0.16
        bass = self.ducked(self.bassline(), 7)
        low = self.ducked(eq(self.low.data, ("above", 36, 2), ("below", 900, 2)), 6)
        out = kit + level(bass, 0.088) + 0.32 * low
        out = squeeze(out, -12, 2, 0.02, 0.12)
        return self.finish(warm(out * 1.3, 1.1), "pulse")

    def amp(self):
        sides = []
        tones = [(95, 820, 5, 0.75), (115, 980, 4.5, 0.45)]
        for player, second, (low, mid, push, close) in zip(self.pair, self.second, tones, strict=True):
            main = rig.head(clean_boost(player.direct.data[0], low, mid, push, 1.0))
            under = rig.head(clean_boost(second.direct.data[0], 100, 700, 3, 0.55))
            main, under = self.at_desk(main), self.at_desk(under)
            sides.append((rig.speaker(main, close), rig.speaker(under, 1 - close), rig.room(main)))
        (l, l2, lr), (r, r2, rr) = ([level(x, 0.1) for x in side] for side in sides)
        out = np.stack([l + 0.42 * l2 + 0.2 * rr, r + 0.42 * r2 + 0.2 * lr])
        for i in range(2):
            scrape = rig.speaker(self.at_desk(rig.head(clean_boost(self.noise.scrapes[i].data[0], 200, 1200, 3, 0.5))), 0.6)
            out[i] += 0.17 * quiet(scrape)
        # The cabinet was measured through the clean channel of its own amplifier, which scoops 700 Hz: give it back.
        out = eq(
            out,
            ("above", 78, 3),
            ("bell", 112, 1.3, -2),
            ("bell", 235, 0.9, -4),
            ("bell", 780, 0.55, 10.5),
            ("bell", 1500, 0.9, 2),
            ("bell", 3400, 0.75, -7.5),
            ("below", 9800, 3),
        )
        out = squeeze(out, -17, 2.2, 0.015, 0.1)
        return self.finish(self.ducked(self.ducked(out, 2.2), 2.5, "snare"), "amp")

    def voices(self):
        x = eq(self.ritual.track.data, ("above", 70, 2), ("bell", 320, 0.8, -3), ("bell", 2400, 1, -2), ("below", 8500, 2))
        howl = rig.speaker(self.at_desk(rig.head(clean_boost(self.noise.feedback.data[0], 300, 1000, 2, 0.5))), 0.3)
        howl = eq(quiet(howl), ("above", 250, 2), ("below", 4200, 2))
        x = squeeze(x, -20, 2.5, 0.015, 0.2) + 0.1 * np.stack([howl, howl])
        x = x + 0.42 * hall(x, 2.3, self.rng)
        return self.finish(self.ducked(warm(x * 1.6, 1), 3), "ritual")

    def finish(self, x, stem):
        return master(x, *LEVELS[stem])


def clean_boost(x, low, mid, push, gain):
    """What sits between the guitar and the head: less flab, more middle."""
    n = len(x)
    hz = np.fft.rfftfreq(n, 1 / rig.HEAD_RATE) * RATE / rig.HEAD_RATE
    k = RATE / rig.HEAD_RATE
    y = np.fft.irfft(np.fft.rfft(x, n) * shape(hz, ("above", low * k, 2), ("bell", mid * k, 0.6, push), ("below", 7500 * k, 1)), n)
    loud = np.percentile(np.abs(y[:: 7]), 99.5)
    return (y * gain * 0.45 / loud).astype("float32")


def level(x, want):
    return x * (want / np.sqrt(np.mean(np.square(x)) + 1e-12))


def quiet(x):
    """Level of the parts that play, for tracks that mostly rest."""
    heard = np.sqrt(np.mean(x[: len(x) // 4800 * 4800].reshape(-1, 4800) ** 2, axis=1))
    return x / (np.percentile(heard[heard > 0.1 * heard.max()], 60) + 1e-9)


class Vigil:
    """What plays when nothing is fighting: the same low strings and skins, far away."""

    def __init__(self, sec, seed):
        self.rng, self.log = np.random.default_rng(crc32(seed.encode())), Log()
        self.others = Percussion(sec, self.rng, self.log)
        self.ritual = Ritual(sec, self.rng, self.log)
        self.drums = Drummer(sec, self.rng, self.log)

    def strike(self, name, at, semis, sec, gain):
        take = Take(LIBS / name, sec=8, mono=False)
        x = take.play(sec, semis, fade=sec * 0.6)
        self.ritual.track.lay(at, x, gain * 0.1 / np.sqrt(np.mean(x[:, : RATE // 2] ** 2)))

    def sum(self):
        o = {k: v.data for k, v in self.others.tracks.items()}
        drums = sum(v.data for k, v in self.drums.tracks.items() if k in ("over", "room"))
        drums = drums + sum(self.drums.tracks[k].data for k in ("kick", "toms"))
        iron = eq(o["iron"], ("below", 1800, 2))
        return self.ritual.track.data + 0.16 * (1.2 * o["wood"] + 3.5 * o["skin"] + 0.8 * iron) + 0.9 * drums


def dread():
    sec, beat, key = 38.4, 1.6, 30
    v = Vigil(sec, "dread")
    lines = [("bowed", key, 0.5, -0.1), ("basses", key + 7, 0.14, 0.3), ("shiver", key + 12, 0.12, -0.5), ("shiver", key + 19, 0.1, 0.5), ("bowed", key - 3, 0.25, 0.2), ("shiver", key + 25, 0.05, -0.2)]
    for i, (name, note, gain, pan) in enumerate(lines):
        every = [6.4, 7.68, 6.4, 9.6, 12.8, 12.8][i]
        for k in range(round(sec / every)):
            v.ritual.play(name, k * every + i * 0.9, note, min(8.4, every * 1.35), gain, pan, attack=2.2, fade=2.6)
    for k in range(round(sec / 12.8)):
        v.ritual.breath(k * 12.8 + 3, key + 12, 9, 0.2, 0.4 * (-1) ** k)
        v.strike("VCSL/Membranophones/Struck Membranophones/Bass Drum 2/bassdrum_roll_pp.wav", k * 12.8 + 7, -2, 6, 0.4)
    for k in range(24):
        at = beat * k
        v.others.hit("boom", at, 1.0)
        v.others.hit("giant", at + v.rng.normal(0, 0.006), 0.8, 0.1)
        v.others.hit("log0", at + 0.26, 0.9, 0.5)
        if k % 3 == 1:
            v.ritual.play("trombones", at + 0.57, key + 12, 2.83, 0.4, -0.25, attack=0.5, fade=1.2)
            v.ritual.play("tuba", at + 0.57, key, 2.83, 0.5, -0.1, attack=0.5, fade=1.2)
            v.ritual.growl(at + 0.57, 1.5, 0.2, -9)
        if k % 6 == 3:
            v.ritual.scream(at + 0.85, 1.9, 0.22, 0.6, -5)
        if k % 4 == 2:
            v.others.hit("steel", at + 0.68, 0.8, -0.7)
    x = eq(v.sum(), ("above", 30, 2), ("bell", 52, 0.8, 9), ("bell", 115, 1, -4), ("bell", 300, 0.8, -2), ("high", 2500, 0.7, 8))
    x = x + 0.9 * hall(x, 3.2, v.rng, 3000)
    write("dread", master(x, -20.6, -6), 76)


def stinger(name):
    v = Vigil(4, name)
    if name == "death":
        for kind, force in (("kickR", 1), ("tom3", 1)):
            v.drums.hit(kind, 0, force)
        v.others.hit("boom", 0, 1.3)
        v.strike("VCSL/Idiophones/Struck Idiophones/Gong 1/gong_2_f.wav", 0, -9, 1.9, 0.6)
        v.ritual.play("trombones", 0.01, 37, 1.5, 1.3, -0.2, [1, 0.97, 0.9, 0.72, 0.5])
        v.ritual.play("tuba", 0.01, 36, 1.5, 1.2, 0.2, [1, 0.97, 0.9, 0.72, 0.5])
        v.ritual.scream(0.06, 1.1, 0.7, 0, -4)
    else:
        v.drums.hit("kickR", 0, 1)
        for i, at in enumerate((0.003, 0.045, 0.11)):
            v.others.hit("giant", at, 1.2 - 0.25 * i, 0.3 * (i - 1))
        v.others.hit("steel", 0.003, 0.6)
        v.others.hit("boom", 0, 1.1)
        for section, note in (("trombones", 41), ("stabs", 53), ("tuba", 41)):
            v.ritual.play(section, 0.05, note, 0.62, 1.1, fade=0.3)
        v.ritual.growl(0.07, 0.6, 0.6, -6)
    x = eq(v.sum(), ("above", 32, 2), ("bell", 62, 0.8, 9), ("bell", 420, 0.7, -5), ("high", 3000, 0.7, 6))
    x = (x + 0.45 * hall(x, 0.8, v.rng, 3200)).mean(axis=0)[: 2 * RATE]
    x[-14400:] *= np.cos(np.linspace(0, np.pi / 2, 14400)) ** 2
    write(name, master(x, -18.5, -4), 56)


def press(key):
    if key == "dread":
        dread()
        stinger("death")
        stinger("taken")
        return
    for stem, data in Session(key).perform().items():
        write(f"{key}-{stem}", data, 64 if stem == "ritual" else 96)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("songs", nargs="*")
    DEST.mkdir(exist_ok=True)
    for key in parser.parse_args().songs or ["dread", *SONGS]:
        press(key)
