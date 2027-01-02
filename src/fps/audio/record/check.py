"""Measures the printed stems and compares what was played with what charts.py asks for. It is not a listening test."""

import json
import sys
from collections import defaultdict
from itertools import pairwise

import numpy as np
import soundfile as sf
from scipy import signal

from band import root
from charts import SONGS
from mix import loudness
from press import DEST, LEVELS, LOGS, cells
from takes import RATE, hertz

MIX = {"pulse": 0.62, "amp": 0.63, "ritual": 0.66}  # levels[3] in ../score.ts


def decibels(x):
    return 20 * np.log10(np.maximum(x, 1e-9))


def peak(x):
    return decibels(np.abs(signal.resample_poly(x, 4, 1, axis=0)).max())


def asked(song):
    """(second, semitones over the root, steps, straight) of every note in the chart, up to the stops."""
    step = 15 / song.bpm
    for block, mode in enumerate(song.sections.replace(" ", "")):
        for bar, phrase in enumerate(song.themes[mode]):
            cut = {"F": 12, "E": 12, "H": 12, "C": 14}.get(mode, 16) if bar == 3 else 16
            move = -2 if mode == "G" else 2 if mode == "D" and block >= 10 else 0
            for k, fret, units in cells(phrase):
                if k < cut and fret is not None:
                    bent = (mode == "G" and units >= 3 and bar % 2 == 0) or (mode == "E" and units >= 4)
                    yield (block * 64 + bar * 16 + k) * step, fret + move, min(units, cut - k), not bent


def notes(key, rows, amp):
    """Was each written note played by both guitars and the bass, when, and is its pitch what comes out of the speakers?"""
    song, base = SONGS[key], root(SONGS[key])
    chart = list(asked(song))
    who = defaultdict(list)
    for r in rows:
        if r["who"] in ("guitarL", "guitarR", "muteL", "muteR", "bass"):
            who["bass" if r["who"] == "bass" else r["who"][-1]].append((r["at"], r["midi"]))
    late, missing = defaultdict(list), 0
    for at, fret, _, _ in chart:
        for player, octave in (("L", 12), ("R", 12), ("bass", 0)):
            near = [t - at for t, midi in who[player] if abs(t - at) < 0.03 and midi == base + fret + octave]
            missing += not near
            late[player] += [min(near, key=abs)] if near else []
    print("  notes", len(chart), "missing", missing, "| ms off the grid (mean, spread):", end=" ")
    print(", ".join(f"{p} {np.mean(v) * 1000:+.1f} {np.std(v) * 1000:.1f}" for p, v in late.items()))
    gap = [a - b for a, b in zip(late["L"], late["R"], strict=False)]
    print(f"  left against right guitar: {np.std(gap) * 1000:.1f} ms apart")
    right = heard = 0
    size = 1 << 17
    for at, fret, units, straight in chart:
        sec = units * 15 / song.bpm
        if units < 2 or not straight or sec < 0.18:
            continue
        x = amp[int((at + 0.05) * RATE) : int((at + sec - 0.01) * RATE)]
        for side in (0, 1):
            p = np.abs(np.fft.rfft(x[:, side] * np.hanning(len(x)), size))
            score = [sum(p[round(hertz(base + 12 + s) * h * size / RATE)] ** 0.5 for h in range(1, 9)) for s in range(-3, 16)]
            heard += 1
            right += int(np.argmax(score)) in (fret + 3, fret + 3 + 12, fret + 3 - 12)
    print(f"  root recognised in the finished guitars: {right} of {heard} held chords")


def hits(rows, pulse):
    """Strokes land where they were played, and no recording follows itself."""
    by = defaultdict(list)
    for r in rows:
        by[r["who"]].append((r["at"], r["take"]))
    again = {w: sum(a[1] == b[1] for a, b in pairwise(sorted(v))) for w, v in by.items()}
    print("  same recording twice in a row:", {w: n for w, n in again.items() if n} or "never")
    for name in ("kickL", "kickR", "snare", "muteL", "muteR", "bass"):
        print(f"  {name} {len(by[name])} from {len({t for _, t in by[name]})} recordings;", end="")
    print()
    for name, band in (("kick", (2500, 8000)), ("snare", (1500, 9000))):
        x = signal.sosfiltfilt(signal.butter(3, band, "bandpass", fs=RATE, output="sos"), pulse.mean(axis=1))
        env = np.convolve(np.abs(x), np.ones(96) / 96, "same")
        rise = np.maximum(0, np.diff(env, prepend=0))
        off = []
        for at in (t for w, v in by.items() if w.startswith(name) for t, _ in v):
            i = int(at * RATE)
            if 2400 < i < len(x) - 2400:
                off.append((np.argmax(rise[i - 720 : i + 720]) - 720) / RATE * 1000)
        print(f"  {name} attack found {np.median(off):+.1f} ms from where it was played, half of them within {np.median(np.abs(off - np.median(off))):.1f} ms")


def seam(x):
    """The jump from the last sample to the first against the biggest jumps inside, and the level on both sides."""
    jump = np.abs(x[0] - x[-1]).max() / np.percentile(np.abs(np.diff(x, axis=0)), 99.9)
    return f"{jump:.2f}"


if __name__ == "__main__":
    for key in sys.argv[1:] or SONGS:
        song = SONGS[key]
        stems = {s: sf.read(DEST / f"{key}-{s}.ogg", always_2d=True)[0] for s in LEVELS}
        exact = round(len(song.sections.replace(" ", "")) * 64 * 15 / song.bpm * RATE)
        mix = sum(MIX[s] * x for s, x in stems.items())
        print(key, "length", "exact" if {len(x) for x in stems.values()} == {exact} else [len(x) for x in stems.values()], end=" | ")
        print("all at full:", round(loudness(mix.T), 1), "LUFS, peak", round(peak(mix), 1), "dBTP")
        for s, x in stems.items():
            print(f"  {s}: {loudness(x.T):.1f} LUFS, peak {peak(x):.1f} dBTP, left/right correlation {np.corrcoef(x.T)[0, 1]:.2f}, seam {seam(x)}")
        rows = json.loads((LOGS / f"{key}.json").read_text())
        notes(key, rows, stems["amp"])
        hits(rows, stems["pulse"])
