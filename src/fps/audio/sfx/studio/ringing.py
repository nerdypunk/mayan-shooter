import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import ndimage, signal


def scan(y, rate, suppress=False, music=False):
    width = int(0.048 * rate)
    hop = int(0.012 * rate)
    f, _, z = signal.stft(y, rate, nperseg=width, noverlap=width - hop)
    mag = abs(z)
    region = (f >= 800) & (f < 15500)
    local = mag[region]
    floor = ndimage.uniform_filter1d(local, 23, axis=0, mode="reflect")
    ratio, threshold, frames = (3.66, .017, 7) if music and suppress else (4.3, .029, 9)
    prominent = (local > floor * ratio) & (local > mag.max() * threshold)
    steady = ndimage.minimum_filter1d(ndimage.maximum_filter1d(prominent, 3, axis=0), frames, axis=1, mode="constant")
    if not suppress:
        return int(np.sum(np.any(steady, axis=0)))
    if not np.any(steady):
        return y
    mask = ndimage.maximum_filter(steady, size=(7, 13))
    z[region] *= 1 - 0.97 * ndimage.gaussian_filter(mask.astype(float), (0.83, 1.6))
    return signal.istft(z, rate, nperseg=width, noverlap=width - hop)[1][: len(y)]


if __name__ == "__main__":
    paths = [p for folder in sys.argv[1:] for p in Path(folder).glob("*.ogg")]
    peaks = []
    for path in paths:
        data, fs = sf.read(path, always_2d=True)
        count = max(scan(x, fs) for x in data.T)
        if count:
            peaks.append((count, path.name))
    print(f"{len(peaks)} of {len(paths)} files with sustained narrow peaks:", sorted(peaks, reverse=True)[:20])
