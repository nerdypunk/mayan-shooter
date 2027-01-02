"""Recordings in, performances out: loads takes of real instruments and lays them on a loop."""

import json
import os
import re
from bisect import bisect
from functools import lru_cache
from math import gcd
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

RATE = 48000
LIBS = Path(os.environ.get("MUSIC_LIBS", Path.home() / ".cache/mayan-music"))
NOTES = {"c": 0, "db": 1, "c#": 1, "d": 2, "eb": 3, "d#": 3, "e": 4, "f": 5, "gb": 6, "f#": 6}
NOTES |= {"g": 7, "ab": 8, "g#": 8, "a": 9, "bb": 10, "a#": 10, "b": 11}


def hertz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def resample(x, old, new):
    if old == new:
        return x
    k = gcd(old, new)
    return signal.resample_poly(x, new // k, old // k, axis=-1)


class Take:
    """One recording of one note or one hit, cut at its attack."""

    def __init__(self, path, rate=RATE, midi=None, sec=6.0, mono=True, head=0.002, gate=0.12):
        x, fs = sf.read(path, dtype="float32", always_2d=True)
        self.name = str(Path(path).relative_to(LIBS))
        self.midi = midi
        level = np.abs(x).max(axis=1)
        on = max(0, int(np.argmax(level > gate * level.max())) - int(head * fs))
        x = x[on : on + int(sec * fs)]
        x = x.mean(axis=1)[None] if mono else np.repeat(x, 2, 1)[:, :2].T if x.shape[1] == 1 else x[:, :2].T
        self.rate = rate
        self.x = resample(x, fs, rate).astype("float32")
        self.peak = float(np.abs(self.x).max())
        n = min(self.x.shape[-1], int(0.25 * rate))
        self.rms = float(np.sqrt(np.mean(self.x[..., :n] ** 2)))
        self.tune = tuning(self.x.mean(axis=0), rate, midi) if midi is not None else 0.0

    def play(self, sec, semis=0.0, glide=None, fade=0.006):
        """The take for `sec` seconds, moved by `semis`; `glide` bends the pitch over its length (ratios)."""
        n = max(8, int(sec * self.rate))
        ratio = 2 ** ((semis - self.tune) / 12)
        if glide is None:
            at = np.arange(n) * ratio
        else:
            at = np.cumsum(ratio * np.interp(np.arange(n) / n, np.linspace(0, 1, len(glide)), glide))
        at = at[at < self.x.shape[-1] - 2]
        i = at.astype(int)
        part = (at - i).astype("float32")
        y = self.x[:, i] * (1 - part) + self.x[:, i + 1] * part
        k = min(y.shape[-1], int(fade * self.rate))
        y[:, -k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
        return y


def tuning(x, rate, midi):
    """How far a take is from the note it is named after, in semitones."""
    a, n = int(0.05 * rate), int(0.6 * rate)
    s = x[a : a + n]
    if len(s) < 0.1 * rate:
        return 0.0
    size = 1 << 19
    p = np.abs(np.fft.rfft(s * np.hanning(len(s)), size))
    bins = np.linspace(-0.7, 0.7, 141)
    score = np.zeros(len(bins))
    for h in range(1, 6):
        at = hertz(midi + bins) * h * size / rate
        if at.max() < len(p):
            score += np.interp(at, np.arange(len(p)), p) ** 0.5
    return float(bins[np.argmax(score)])


class Deck:
    """Takes of the same thing. Never deals the same one twice in a row, and avoids the last few."""

    def __init__(self, takes, rng, played=None):
        assert takes, "no recordings found: run libraries.py"
        self.takes = takes
        self.rng = rng
        self.last = []
        self.played = [] if played is None else played

    def deal(self, at, cost=lambda t: 0):
        """The cheapest take that isn't the one sounding before or after `at`, in whatever order parts are written."""
        k = bisect(self.played, (at, "~"))
        beside = {name for _, name in self.played[max(0, k - 1) : k + 1]}
        scored = sorted((cost(t) + self.rng.uniform(0, 0.35), i) for i, t in enumerate(self.takes))
        scored = [s for s in scored if self.takes[s[1]].name not in beside] or scored
        pool = [i for c, i in scored if c < scored[0][0] + 2.0]
        hold = self.last[-(len(pool) // 2) :] if len(pool) > 1 else []
        pick = next((i for i in pool if i not in hold), pool[-1])
        self.last = [*self.last[-40:], pick]
        self.played.insert(k, (at, self.takes[pick].name))
        return self.takes[pick]

    def note(self, at, midi, reach=2.5):
        return self.deal(at, lambda t: 0.55 * abs(t.midi - midi) + 50 * max(0, abs(t.midi - midi) - reach))


@lru_cache(None)
def named(folder, pattern, octave=0, **how):
    """Every take whose file name carries its note, like `a#1_v3.wav`. `octave` is what the library calls octave 0."""
    out = []
    for path in sorted((LIBS / folder).glob(pattern)):
        m = re.search(r"(?:^|_)([A-Ga-g][#b]?)(-?\d)(?=_|\.)", path.name)
        if m:
            out.append(Take(path, midi=NOTES[m[1].lower()] + 12 * (int(m[2]) + octave), **how))
    return tuple(out)


@lru_cache(None)
def hits(folder, pattern, **how):
    return tuple(Take(p, **how) for p in sorted((LIBS / folder).glob(pattern)))


class Loop:
    """A track that wraps around: what rings past the end is heard again at the start."""

    def __init__(self, sec, rate=RATE, channels=2):
        self.rate = rate
        self.data = np.zeros((channels, round(sec * rate)), dtype="float32")

    def lay(self, at, x, gain=1.0, pan=None):
        x = np.atleast_2d(x)
        if x.shape[0] == 1 and len(self.data) == 2:
            x = np.repeat(x, 2, 0)
        if pan is not None:
            turn = (pan + 1) * np.pi / 4
            x = x * np.float32([[np.cos(turn) * 2**0.5], [np.sin(turn) * 2**0.5]])
        size = self.data.shape[-1]
        i = round(at * self.rate) % size
        while x.shape[-1]:
            n = min(size - i, x.shape[-1])
            self.data[:, i : i + n] += x[:, :n] * gain
            x, i = x[:, n:], 0


class Log:
    """What was played, when and with which recording: check.py reads it back."""

    def __init__(self):
        self.rows = []

    def add(self, who, at, take, **more):
        self.rows.append({"who": who, "at": round(float(at), 5), "take": take.name, **more})

    def save(self, path):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(self.rows))
