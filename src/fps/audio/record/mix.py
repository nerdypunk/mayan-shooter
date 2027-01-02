"""The desk. Everything here works on a whole loop at once, so no effect ever hears an edge."""

import numpy as np
import pyloudnorm
from scipy import ndimage, signal

from takes import RATE


def db(x):
    return 10 ** (x / 20)


def shape(hz, *bands):
    """Gain over frequency of a chain of ("bell" | "low" | "high" | "above" | "below", Hz, Q or order, dB) filters."""
    z = np.exp(-2j * np.pi * hz / RATE)
    out = np.ones(len(hz), complex)
    for kind, f, q, *gain in bands:
        if kind in ("above", "below"):
            sos = signal.butter(q, f, "highpass" if kind == "above" else "lowpass", fs=RATE, output="sos")
            out *= signal.sosfreqz(sos, 2 * np.pi * hz / RATE)[1]
            continue
        a = 10 ** (gain[0] / 40)
        w = 2 * np.pi * f / RATE
        c, al = np.cos(w), np.sin(w) / (2 * q)
        if kind == "bell":
            num, den = (1 + al * a, -2 * c, 1 - al * a), (1 + al / a, -2 * c, 1 - al / a)
        else:
            s = 1 if kind == "low" else -1
            r = 2 * np.sqrt(a) * al
            num = (a * (a + 1 - s * (a - 1) * c + r), s * 2 * a * (a - 1 - s * (a + 1) * c), a * (a + 1 - s * (a - 1) * c - r))
            den = (a + 1 + s * (a - 1) * c + r, -s * 2 * (a - 1 + s * (a + 1) * c), a + 1 + s * (a - 1) * c - r)
        out *= (num[0] + num[1] * z + num[2] * z * z) / (den[0] + den[1] * z + den[2] * z * z)
    return out


def eq(x, *bands):
    n = x.shape[-1]
    return np.fft.irfft(np.fft.rfft(x, n) * shape(np.fft.rfftfreq(n, 1 / RATE), *bands), n).astype("float32")


def squeeze(x, threshold, ratio, attack, release, key=None, knee=6.0, block=32):
    """A compressor. `key` listens to something else, in dBFS; the second lap starts where the first one ended."""
    heard = np.atleast_2d(x if key is None else key)
    n = x.shape[-1]
    pad = -n % block
    power = np.pad(np.max(heard**2, axis=0), (0, pad)).reshape(-1, block).mean(axis=1)
    over = 10 * np.log10(power + 1e-10) - threshold
    want = np.where(over < -knee / 2, 0, np.where(over > knee / 2, over, (over + knee / 2) ** 2 / (2 * knee))) * (1 - 1 / ratio)
    up, down = (1 - np.exp(-block / RATE / t) for t in (attack, release))
    g, held = 0.0, np.empty(len(want))
    for _ in range(2):
        for i, w in enumerate(want.tolist()):
            g += (w - g) * (up if w > g else down)
            held[i] = g
    at = (np.arange(n) + 0.5) / block - 0.5
    return (x * db(-np.interp(at, np.arange(len(held)), held))).astype("float32")


def warm(x, drive):
    """Tape: rounds peaks, adds a little of its own."""
    return (np.tanh(x * drive) / drive).astype("float32")


def limit(x, ceiling, sec=0.0025):
    """Turns peaks down before they arrive, also between samples."""
    wide = np.atleast_2d(x)
    n = wide.shape[-1]
    fine = signal.resample_poly(np.concatenate([wide[:, -64:], wide, wide[:, :64]], axis=1), 4, 1, axis=1)[:, 256:-256]
    top = np.abs(fine).max(axis=0).reshape(n, 4).max(axis=1)
    size = int(sec * RATE) * 2 + 1
    gain = ndimage.minimum_filter1d(np.minimum(1, ceiling / np.maximum(top, 1e-9)), size, mode="wrap")
    return (x * ndimage.uniform_filter1d(gain, size, mode="wrap")).astype("float32")


def hall(x, sec, rng, dark=5200, wait=0.018):
    """A stone chamber around the tail of a track, wrapping with the loop."""
    n = x.shape[-1]
    t = np.arange(int(sec * RATE)) / RATE
    wet = []
    for channel in np.atleast_2d(x):
        ir = signal.sosfilt(signal.butter(1, [140, dark], "bandpass", fs=RATE, output="sos"), rng.normal(size=len(t)))
        ir *= np.exp(-6.9 * t / sec) * np.minimum(1, t / 0.02)
        ir = np.concatenate([np.zeros(int(wait * RATE)), ir / np.linalg.norm(ir)])
        wet.append(np.fft.irfft(np.fft.rfft(channel, n) * np.fft.rfft(ir, n), n))
    return np.float32(wet)


def loudness(x):
    return pyloudnorm.Meter(RATE).integrated_loudness(np.atleast_2d(x).T)


def master(x, lufs, ceiling):
    """To a loudness, under a ceiling (dBTP)."""
    for _ in range(4):
        x = limit(x * db(lufs - loudness(x)), db(ceiling))
    return x
