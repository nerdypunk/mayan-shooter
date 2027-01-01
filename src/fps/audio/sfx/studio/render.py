import argparse
import os
from concurrent.futures import ProcessPoolExecutor
from io import BytesIO
from pathlib import Path
from zlib import crc32

os.environ["OPENBLAS_NUM_THREADS"] = "1"
import foley
import numpy as np
import soundfile as sf
from acoustics import RATE, band, rng
from arsenal import LEVELS, weapon
from bestiary import KINDS, creature, cues
from ringing import scan

import world

BANK = Path(__file__).resolve().parents[1] / "bank"


def rms50(x):
    energy = np.cumsum(np.r_[0, x * x])
    width = RATE // 20
    return np.sqrt(np.max(energy[width:] - energy[:-width]) / width)


def master(x, db, name):
    loop = name.startswith("ambient.") and name != "ambient.thunder"
    gun = name.endswith(".fire") and not loop
    near = name.split(".")[0] in KINDS or name.endswith(".windup")
    x = band(x, 27, 11200 if gun or near else 6400)
    x += (0.35 if gun else 0.15 if near else 0.72) * band(x, 42, 736)
    if not near and name.startswith(("hit.", "xp.", "pickup.", "ui.", "arena.", "tool.ready")):
        x = band(x, 31, 2180)
    if loop:
        fade = np.linspace(0, np.pi / 2, RATE)
        x[:RATE] = np.sin(fade) * x[:RATE] + np.cos(fade) * x[-RATE:]
        x = x[:-RATE]
    else:
        last = np.flatnonzero(abs(x) > max(abs(x)) * 0.002)[-1]
        x = x[: max(RATE // 10, last + 2200)]
        x[:14] *= np.linspace(0, 1, 14)
        x[-2000:] *= np.linspace(1, 0, 2000)
        if name in ("hit.enemy", "hit.kill", "hit.weak") or name.startswith("xp."):
            x[-2000:] *= np.linspace(1, 0, 2000) ** 2
    x = np.tanh(x * (0.51 if db >= -14 else 0.29) / rms50(x))
    x *= 10 ** (db / 20) / rms50(x)
    return scan(0.82 * np.tanh(x / 0.82), RATE, suppress=True)


def render(task):
    name, take, db = task
    stem = f"{name}-{take}"
    rng.bit_generator.state = np.random.default_rng(crc32(stem.encode())).bit_generator.state
    if name in LEVELS:
        x = weapon(name)
    elif name in foley.LEVELS:
        x = foley.foley(name)
    elif name in world.LEVELS:
        x = world.world(name)
    else:
        x = creature(*name.split(".", 1))
    y = master(x, db, name)
    dest = BANK / (stem + ".ogg")
    stream = BytesIO()
    sf.write(
        stream, y, RATE, format="OGG", subtype="VORBIS", compression_level=0.56 if name.startswith("ambient.") else 0.36
    )
    stream.seek(0)
    if dest.exists() and np.array_equal(sf.read(dest)[0], sf.read(stream)[0]):
        return
    dest.write_bytes(stream.getvalue())


def jobs():
    for name, db in {**LEVELS, **foley.LEVELS, **world.LEVELS}.items():
        yield name, db, {"serpiente.fire": 8, "jaguar.fire": 6, "jaguar.switch": 6}.get(name, 4)
    for name, db in cues():
        yield name, db, 4


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("prefix", nargs="*")
    args = parser.parse_args()
    BANK.mkdir(exist_ok=True)
    tasks = [
        (name, i, db)
        for name, db, n in jobs()
        if not args.prefix or name.startswith(tuple(args.prefix))
        for i in range(1, n + 1)
    ]
    with ProcessPoolExecutor(max_workers=4) as pool:
        list(pool.map(render, tasks))
    print(f"{len(tasks)} takes rendered to {BANK}")
