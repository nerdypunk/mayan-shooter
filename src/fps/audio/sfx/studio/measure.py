from argparse import ArgumentParser
from itertools import pairwise
from pathlib import Path

import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from bestiary import CALLS, KINDS, SPECIES
from render import BANK, RATE, jobs, rms50
from scipy.signal import resample_poly, stft
from scipy.spatial.distance import cdist

EVERY = [*SPECIES, *KINDS]


def db(amplitude):
    return 20 * np.log10(max(1e-12, amplitude))


def measurements(path):
    samples, rate = sf.read(path, always_2d=True)
    assert rate == RATE and np.isfinite(samples).all(), path
    x = np.sqrt(np.mean(samples**2, axis=1))
    assert x.max() > 0.001, path
    peak = np.max(np.abs(resample_poly(samples, 4, 1, axis=0)))
    lufs = pyln.Meter(rate).integrated_loudness(np.pad(samples, ((0, max(0, rate // 2 - len(x))), (0, 0))))
    power = np.mean(np.abs(np.fft.rfft(samples, axis=0)) ** 2, axis=1)
    hz = np.fft.rfftfreq(len(x), 1 / rate)
    quantile = np.interp([0.1, 0.5, 0.9], power.cumsum() / power.sum(), hz)
    times = np.interp([0.01, 0.99], (x**2).cumsum() / (x**2).sum(), np.arange(len(x)) / rate)
    front = np.argmax(x > 0.25 * x.max()) * 1000 / rate
    return np.array(
        [
            len(x) / rate,
            db(peak),
            db(x.max()),
            db(rms50(x)),
            lufs,
            *quantile,
            front,
            *(1000 * times),
            db(np.sqrt(np.mean(x[-480:] ** 2))),
        ]
    )


def voiceprint(path):
    x, rate = sf.read(path)
    hz, _, spectrum = stft(x, rate, nperseg=1920, noverlap=1440)
    power = abs(spectrum) ** 2
    power = power[:, power.sum(0) > power.sum(0).max() * 0.01]
    edges = np.geomspace(35, 13500, 22)
    bands = np.array([power[(hz >= a) & (hz < b)].sum(0) for a, b in pairwise(edges)])
    relative = 10 * np.log10(1e-6 + bands / bands.sum(0))
    return np.r_[relative.mean(1), relative.std(1)]


def distinguish(action):
    voices = np.array([[voiceprint(p) for p in sorted(BANK.glob(f"{kind}.{action}-*.ogg"))] for kind in EVERY])
    hits = 0
    for i in range(4):
        prototypes = np.delete(voices, i, axis=1).mean(1)
        nearest = cdist(voices[:, i], prototypes).argmin(1)
        hits += (nearest == np.arange(len(EVERY))).sum()
    return hits


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("mixes", nargs="*", type=Path)
    args = parser.parse_args()
    labels = "s dBTP peakDBFS RMS50 LUFS Hz10 Hz50 Hz90 onsetMS energy1MS energy99MS last10DB"
    print("median per event:", labels)
    expected = set()
    data = []
    for name, target, n in jobs():
        paths = [BANK / f"{name}-{i}.ogg" for i in range(1, n + 1)]
        expected.update(paths)
        batch = np.stack([measurements(p) for p in paths])
        assert np.max(abs(batch[:, 3] - target)) < 3, name
        assert np.max(batch[:, 1]) < -0.5, name
        if not name.startswith("ambient.") or name == "ambient.thunder":
            assert np.max(batch[:, -1]) < -55, name
        else:
            for path in paths:
                y, _ = sf.read(path)
                assert abs(y[0] - y[-1]) < np.quantile(abs(np.diff(y)), 0.999), path
        data.extend(batch)
        print(name, *np.median(batch, axis=0).round(2))
    total = sum(p.stat().st_size for p in expected)
    assert expected == set(BANK.glob("*.ogg")) and total <= 12_000_000
    print("bank:", len(expected), "files,", total, "bytes,", round(np.sum(data, axis=0)[0], 2), "seconds")
    print("hottest true peak:", np.max(data, axis=0)[1], "dBTP")
    print("held-out spectral matches out of 52 per action:", {k: int(distinguish(k)) for k in CALLS})
    for path in args.mixes:
        metrics = measurements(path)
        print(path.stem, *metrics.round(2))
        assert metrics[1] < 0, path
