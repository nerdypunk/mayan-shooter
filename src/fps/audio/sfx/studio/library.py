"""The recordings the guns are made of: where each comes from, and how to get it.

Every source is CC0 (public domain). `python library.py` downloads what is missing into CACHE and checks it.
The raw recordings are never committed.
"""

import hashlib
import json
import os
import subprocess
import urllib.request
from functools import lru_cache
from pathlib import Path

import numpy as np

RATE = 48000
CACHE = Path(os.environ.get("GUN_LIBRARY", Path.home() / ".cache/mayan-shooter/recordings"))
SOURCES = json.loads((Path(__file__).parent / "sources.json").read_text())
ARCHIVE = SOURCES["archive"]
RECORDINGS = SOURCES["recordings"]


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def download(url, path, sha):
    if path.exists() and digest(path) == sha:
        return
    print("downloading", url)
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    part = path.with_suffix(".part")
    with urllib.request.urlopen(request, timeout=120) as response, open(part, "wb") as out:
        while block := response.read(1 << 20):
            out.write(block)
    if digest(part) != sha:
        raise SystemExit(f"{url} is not the file this was made from")
    part.rename(path)


def fetch():
    CACHE.mkdir(parents=True, exist_ok=True)
    inside = [r["file"] for r in RECORDINGS.values() if "url" not in r]
    if not all((CACHE / f).exists() for f in inside):
        package = CACHE / "firearms.7z"
        download(ARCHIVE["url"], package, ARCHIVE["sha256"])
        subprocess.run(["7z", "x", "-y", f"-o{CACHE}", package], check=True, stdout=subprocess.DEVNULL)
    for key, r in RECORDINGS.items():
        path = CACHE / r.get("file", f"{key}.mp3")
        if "url" in r:
            download(r["url"], path, r["sha256"])
        elif digest(path) != r["sha256"]:
            raise SystemExit(f"{path} is not the file this was made from")


@lru_cache(None)
def recording(key):
    r = RECORDINGS[key]
    path = CACHE / r.get("file", f"{key}.mp3")
    if not path.exists():
        fetch()
    probe = ["ffprobe", "-v", "error", "-select_streams", "a:0", "-show_entries", "stream=channels", "-of", "default=nw=1:nk=1"]
    channels = int(subprocess.run([*probe, path], capture_output=True, text=True, check=True).stdout)
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ar", str(RATE), "-"], capture_output=True, check=True
    ).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, channels).T.astype(float)


if __name__ == "__main__":
    fetch()
    print(len(RECORDINGS), "recordings ready in", CACHE)
