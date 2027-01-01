from itertools import pairwise
from pathlib import Path

import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from scipy import signal

root = Path(__file__).parent / "stems"


def db(y):
    return np.round(10 * np.log10(np.maximum(y, 1e-12)), 1)


def stats(data):
    fs = 48000
    x = data[:, 0]
    freqs, p = signal.welch(x, fs, nperseg=8192)
    bands = [20, 60, 120, 260, 700, 1800, 4500, 9000, 16000]
    energy = [p[(freqs >= a) & (freqs < b)].sum() / p.sum() for a, b in pairwise(bands)]
    rms = db((x[: len(x) // 4800 * 4800].reshape(-1, 4800) ** 2).mean(axis=1))
    attack = db((x[: len(x) // 480 * 480].reshape(-1, 480) ** 2).mean(axis=1))
    hits = signal.find_peaks(attack, prominence=5, distance=6, height=-25)[0]
    print(
        "LUFS",
        round(pyln.Meter(fs).integrated_loudness(data), 1),
        "peak",
        db(np.max(abs(data)) ** 2),
        "crest",
        db(np.max(abs(data)) ** 2 / np.mean(data**2)),
        "bands",
        db(energy),
        "100ms p10/90",
        np.percentile(rms, [10, 90]).round(1),
        "accents/s",
        round(len(hits) * fs / len(x), 1),
    )


if __name__ == "__main__":
    for path in sorted(root.glob("*-pulse.ogg")):
        print(path.stem, end=" ")
        parts = [
            sf.read(str(path).replace("-pulse.", "-" + key + "."), always_2d=True)[0]
            for key in ("pulse", "amp", "ritual")
        ]
        assert all(len(p) == len(parts[0]) for p in parts)
        stats(parts[0] * 0.62 + parts[1] * 0.63 + parts[2] * 0.66)
