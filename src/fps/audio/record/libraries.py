"""Downloads the recordings the music is played with. Nothing here is committed: about 8 GB go to
~/.cache/mayan-music, or to $MUSIC_LIBS. Run it again to continue a download that was cut.

`python libraries.py` gets what press.py needs; `python libraries.py rig` adds what rig.py measures the amplifier from.
Authors and licences are in README.md and THIRD_PARTY_NOTICES.md.
"""

import hashlib
import io
import json
import re
import subprocess
import sys
import time
import zipfile
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import quote
from urllib.request import Request, urlopen

from takes import LIBS

FILES = {
    "MuldjordKit3.zip": ("https://drumgizmo.org/kits/MuldjordKit/MuldjordKit3.zip", "8a66a3e90bbf15687b2d34fd355024f2"),
    "geoffs-guitar-di.zip": (
        "https://github.com/gwaggott/geoffs-guitar-di/releases/download/v1.0/geoffs-guitar-di-2026-11-26.zip",
        "7f93503623dc2f9e3a410aa58047406a5f08194305678913a6430c2480c8df57",
    ),
    "power-chords-di.xrni": (
        "https://files.renoise.com/forum/downloads/Instruments/Carbonthief-Power_Chords_Std_DI/Power%20Chords%20Std%20DI.xrni",
        "c67d5e586e9129c4da38ea9549a6c570a6c0594752068125675583779512b862",
    ),
    # Freesound gives the originals only to members: these are its own high quality previews.
    "fs/aztec-death-whistle-832472.mp3": (
        "https://cdn.freesound.org/previews/832/832472_2825355-hq.mp3",
        "48db5dc1c521285ae3874f39f95a74ad318f04d6049fdf92c146842726e53f66",
    ),
    "fs/death-whistle-876641.mp3": (
        "https://cdn.freesound.org/previews/876/876641_13725710-hq.mp3",
        "0ba52d0dacc2f792e1f86f19bc33b16ca31d754a464e7614d1997c931437d610",
    ),
}
REPOS = {
    "karoryfer.emilyguitar": ("sfzinstruments", "b4920dc662fd9cad6dcaccdeecffdd91c8725d8c", ["noises/"]),
    "karoryfer.growlybass": ("sfzinstruments", "4f483268fc66b5a6d5781d421c0d11b8d08d3fc6", ["sustain/.*_f", "staccato/"]),
    "karoryfer.272-merry-orks": (
        "sfzinstruments",
        "a437e2c02014e02710a104a6692193eab8672d0a",
        ["samples/vowels/(oo_from_door|a_from_car)", "samples/misc/oh_rr"],
    ),
    "VSCO-2-CE": (
        "sgossner",
        "52ceb8232052f43e60090dbdccc6eff7d0252ac2",
        [
            "Brass/OldTrombone/Sustain/.*_v[45]_",
            "Brass/Tenor Trombone/(sus/.*_v[23]_|stac/)",
            "Brass/F Horn/(sus|stac)/.*_v[34]_",
            "Brass/Tuba/sus/.*_v[23]_",
            "Strings/Cello Section/(trem/.*_v2_|spic/)",
            "Strings/Viola Section/spic/",
            "Strings/Solo Contrabass/(Trem/.*_v2_|SusVib/.*_v3_)",
            "VSCO 1 Percussion/drums/other/ethnic/giant/.*_f+_",
            "VSCO 1 Percussion/varWood/log_drum/",
        ],
    ),
    "VCSL": (
        "sgossner",
        "7f9e4b50cf48d03092cbcb8091c77bc67cd81409",
        [
            "Struck Idiophones/(Brake Drum/.*Hammer.*_v3|Anvil/.*_v3_|Gong 1/)",
            "Struck Membranophones/(Bass Drum 1/|Bass Drum 2/bassdrum_(roll|rub))",
            "Lip Aerophones/Didgeridoo/",
        ],
    ),
}
ZENODO = "https://zenodo.org/api/records/{}/files/{}/content"
SG = [f"HB-bridge/DI/{t}" for t in ("muted", "ordinario", "staccato", "harmonics", "scratch")]
SG += [f"HB-couple/DI/{t}" for t in ("muted", "staccato", "harmonics")]
MIKED = [f"HB-bridge/{m}/{t}" for m in ("DI", "dyn", "rib", "room") for t in ("snap-pizz", "scratch", "palmstrike", "staccato")]


def get(url, start=None, end=None):
    for wait in (5, 20, 60, 120, None):
        try:
            span = {} if start is None else {"Range": f"bytes={start}-{end}"}
            with urlopen(Request(url, headers={"User-Agent": "mayan-shooter-music", **span}), timeout=120) as r:
                return r.read()
        except OSError as error:
            if wait is None:
                raise
            print("  again in", wait, "s:", error, flush=True)
            time.sleep(wait)


def whole(name, url, digest):
    path = LIBS / name
    if path.exists():
        return path
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_name(path.name + ".part")
    subprocess.run(["curl", "-L", "--fail", "--retry", "5", "-C", "-", "-o", str(part), url], check=True)
    with part.open("rb") as f:
        found = hashlib.file_digest(f, "md5" if len(digest) == 32 else "sha256").hexdigest()
    assert found == digest, f"{name} is not the file this was written for ({found})"
    return part.rename(path)


def repo(name, owner, commit, wanted):
    tree = json.loads(get(f"https://api.github.com/repos/{owner}/{name}/git/trees/{commit}?recursive=1"))["tree"]
    files = [t["path"] for t in tree if t["path"].endswith(".wav") and any(re.search(w, t["path"]) for w in wanted)]
    files = [p for p in files if not (LIBS / name / p).exists()]

    def fetch(p):
        data = get(f"https://raw.githubusercontent.com/{owner}/{name}/{commit}/{quote(p)}")
        (LIBS / name / p).parent.mkdir(parents=True, exist_ok=True)
        (LIBS / name / p).write_bytes(data)

    with ThreadPoolExecutor(8) as pool:
        list(pool.map(fetch, files))
    print(name, len(files), "new files", flush=True)


class Remote(io.RawIOBase):
    """A file on a server, read a piece at a time: two Zenodo archives are far bigger than what we need of them."""

    def __init__(self, url):
        self.url, self.at, self.held = url, 0, (0, b"")
        with urlopen(Request(url, headers={"Range": "bytes=0-0"}), timeout=120) as r:
            self.size = int(r.headers["Content-Range"].split("/")[1])

    def seekable(self):
        return True

    def readable(self):
        return True

    def tell(self):
        return self.at

    def seek(self, to, whence=0):
        self.at = to + [0, self.at, self.size][whence]
        return self.at

    def hold(self, start, end):
        """Reads a long stretch at once, for the many small reads that follow."""
        self.held = (start, get(self.url, start, min(self.size, end) - 1))

    def readinto(self, buffer):
        end = min(self.size, self.at + len(buffer))
        start, held = self.held
        if start <= self.at < end <= start + len(held):
            data = held[self.at - start : end - start]
        else:
            data = get(self.url, self.at, end - 1) if end > self.at else b""
        buffer[: len(data)] = data
        self.at += len(data)
        return len(data)


def pieces(record, archive, folders, place):
    """Folders lie together inside the archive: each one is a single read."""
    remote = Remote(ZENODO.format(record, archive))
    with zipfile.ZipFile(io.BufferedReader(remote, 1 << 16)) as z:
        entries = [i for i in z.infolist() if i.filename.endswith(".wav") and not i.filename.startswith("__")]
        for folder in folders:
            inside = sorted((i for i in entries if f"{folder}/" in i.filename), key=lambda i: i.header_offset)
            missing = [i for i in inside if not (LIBS / place(i.filename)).exists()]
            if not missing:
                continue
            remote.hold(missing[0].header_offset, missing[-1].header_offset + missing[-1].compress_size + (1 << 17))
            for i in missing:
                path = LIBS / place(i.filename)
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(z.read(i))
            print(archive, folder, len(missing), "new files", flush=True)


def decode(source, target):
    if not target.exists():
        subprocess.run(["ffmpeg", "-v", "error", "-i", str(source), "-c:a", "pcm_f32le", str(target)], check=True)


if __name__ == "__main__":
    LIBS.mkdir(parents=True, exist_ok=True)
    got = {name: whole(name, *source) for name, source in FILES.items()}
    for name, folder in (("MuldjordKit3.zip", "."), ("geoffs-guitar-di.zip", "geoff"), ("power-chords-di.xrni", "carbon/source")):
        mark = LIBS / folder / ("MuldjordKit3" if folder == "." else "")
        if not mark.exists():
            zipfile.ZipFile(got[name]).extractall(LIBS / folder)
    (LIBS / "carbon/di").mkdir(parents=True, exist_ok=True)
    for path in (LIBS / "carbon/source/SampleData").glob("*.flac"):
        decode(path, LIBS / "carbon/di" / (path.stem + ".wav"))
    for path in got.values():
        if path.suffix == ".mp3":
            decode(path, path.with_suffix(".wav"))
    for name, source in REPOS.items():
        repo(name, *source)
    pieces("15205644", "EG-IPT.zip", SG, lambda f: f)
    if "rig" in sys.argv:
        pieces("15205644", "EG-IPT.zip", MIKED, lambda f: f)
        pieces("7970723", "MarshallJVM410H.zip", ["final/B5_M5_T5_G10"], lambda f: "jvm/" + f.split("/")[-1])
