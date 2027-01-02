"""The players. Each one turns parts of the chart into takes of a real instrument on its own tracks."""

from functools import lru_cache

import numpy as np

import rig
from takes import LIBS, RATE, Deck, Loop, Take, hertz, hits, named

OLD_TROMBONE = "VSCO-2-CE/Brass/OldTrombone"
GIANT = "VSCO-2-CE/VSCO 1 Percussion/drums/other/ethnic/giant"
SLITS = "VSCO-2-CE/VSCO 1 Percussion/varWood/log_drum"
METAL = "VCSL/Idiophones/Struck Idiophones"
SKIN = "VCSL/Membranophones/Struck Membranophones"


def rms(x):
    return float(np.sqrt(np.mean(np.square(x)) + 1e-12))


class Feel:
    """How the band leans on the grid: everyone follows the same small drift, and adds their own."""

    def __init__(self, steps, rng):
        drift = rng.normal(0, 1, steps * 2)
        for i in range(1, len(drift)):
            drift[i] = 0.72 * drift[i - 1] + 0.69 * drift[i]
        self.drift = drift * 0.0016
        self.rng = rng

    def late(self, step, own):
        return self.drift[int(step * 2) % len(self.drift)] + float(np.clip(self.rng.normal(0, own), -2.2 * own, 2.2 * own))


# ------------------------------------------------------------------ drums

MICS = ["AmbL", "AmbR", "Hihat", "KickL", "KickR", "OHL", "OHR", "RideL", "RideR", "Bottom", "Top", "T1", "T2", "T3", "T4"]
#        folder        close microphones       seconds kept, weakest hit used
KIT = {
    "kickL": ("KdrumL", ["KickL"], 0.9, 6),
    "kickR": ("KdrumR", ["KickR"], 0.9, 6),
    "snare": ("Snare", ["Top", "Bottom"], 1.3, 0.3),
    "tom0": ("Tom1", ["T1"], 1.9, 4),
    "tom1": ("Tom2", ["T2"], 1.9, 4),
    "tom2": ("Tom3", ["T3"], 2.1, 4),
    "tom3": ("Tom4", ["T4"], 2.4, 4),
    "hat": ("HihatClosed", ["Hihat"], 0.5, 0.15),
    "open": ("HihatOpen", ["Hihat"], 1.2, 0.4),
    "ride": ("RideR", ["RideR"], 2.6, 0.1),
    "china": ("China", ["RideR"], 3.6, 1.0),
    "crashL": ("CrashL", ["Hihat"], 4.0, 0.2),
    "crashR": ("CrashR", ["RideR"], 4.0, 0.2),
}

TOMS = {"tom0": -0.5, "tom1": -0.2, "tom2": 0.25, "tom3": 0.55}


@lru_cache(None)
def kit(kind):
    """Every hit of one drum as all its microphones heard it: close, overheads and room, in time with each other."""
    import re

    import soundfile as sf

    from takes import resample

    folder, close, sec, weakest = KIT[kind]
    home = LIBS / "MuldjordKit3" / folder
    found = re.findall(r'<sample name="[^"]*-(\d+)" power="([^"]*)"', (home / f"{folder}.xml").read_text())
    out = []
    for number, power in found:
        if float(power) < weakest:
            continue
        x, fs = sf.read(home / "samples" / f"{number}-{folder}.wav", dtype="float32", frames=int(sec * 44100), always_2d=True)
        x = resample(x.T, fs, RATE)
        x[:, -4800:] *= np.linspace(1, 0, 4800) ** 2
        take = Take.__new__(Take)
        take.name, take.midi, take.rate, take.power = f"MuldjordKit3/{folder}/{number}", None, RATE, float(power)
        take.close = x[[MICS.index(m) for m in close]].astype("float32")
        take.wide = x[[5, 6, 0, 1]].astype("float32")
        take.peak = float(np.abs(take.close).max())
        out.append(take)
    out.sort(key=lambda t: t.power)
    for i, take in enumerate(out):
        take.rank = i / max(1, len(out) - 1)
    return tuple(out)


class Drummer:
    def __init__(self, sec, rng, log):
        self.rng, self.log = rng, log
        self.decks = {kind: Deck(kit(kind), rng) for kind in KIT}
        self.tracks = {k: Loop(sec) for k in ("kick", "snare", "toms", "cymbals", "over", "room")}
        self.foot, self.stepped = "R", -9.0

    def hit(self, kind, at, force):
        """`force` 0..1 picks how hard the recorded stroke was; the fader only evens out what is left."""
        if kind == "kick":
            self.foot = ("L" if self.foot == "R" else "R") if at - self.stepped < 0.16 else "R"
            self.stepped = at
            kind += self.foot
        elif kind == "crash":
            kind += self.rng.choice(["L", "R"])
        deck = self.decks[kind]
        force = float(np.clip(force + self.rng.normal(0, 0.035), 0, 1))
        take = deck.deal(at, lambda t: min(8, 0.5 * len(deck.takes)) * abs(t.rank - force))
        want = np.interp(force, [t.rank for t in deck.takes], [t.peak for t in deck.takes])
        gain = (want / take.peak) ** 0.6
        self.log.add(kind, at, take, force=round(force, 2))
        if kind.startswith("kick"):
            self.tracks["kick"].lay(at, take.close, gain)
        elif kind == "snare":
            self.tracks["snare"].lay(at, take.close[0] - 0.55 * take.close[1], gain)
        elif kind.startswith("tom"):
            self.tracks["toms"].lay(at, take.close, gain, TOMS[kind])
        else:
            pan = {"hat": -0.45, "open": -0.45, "crashL": -0.6}.get(kind, 0.5)
            self.tracks["cymbals"].lay(at, take.close, gain, pan)
        self.tracks["over"].lay(at, take.wide[:2], gain)
        self.tracks["room"].lay(at, take.wide[2:], gain)


class Percussion:
    """Slit drums, a giant skin drum and struck iron, off to the sides of the kit."""

    def __init__(self, sec, rng, log):
        self.rng, self.log = rng, log
        wood = [Deck(hits(SLITS, f"slitdrum{i}_*[mf]*.wav", sec=0.6), rng) for i in (3, 1, 2)]
        giant = hits(GIANT, "*/EthnicLarge[MS]*_f*.wav", sec=1.6, mono=False) + hits(GIANT, "*/EthnicLargeHand_hit_f*.wav", sec=1.2, mono=False)
        iron = [t for p in ("Brake Drum/*Hammer*_v3*.wav", "Anvil/*_v3_*.wav") for t in hits(METAL, p, sec=1.2)]
        self.decks = {"log0": wood[0], "log1": wood[1], "log2": wood[2], "giant": Deck(giant, rng), "steel": Deck(iron, rng)}
        self.decks["boom"] = Deck(hits(SKIN, "Bass Drum 1/*_v[57]_*.wav", sec=2.5, mono=False), rng)
        self.tracks = {"wood": Loop(sec), "skin": Loop(sec), "iron": Loop(sec)}

    def hit(self, kind, at, gain, pan=0.0):
        take = self.decks[kind].deal(at)
        low = {"log0": -5, "log1": -3, "log2": -5, "steel": -9}.get(kind, 0) + self.rng.normal(0, 0.12)
        sec = take.x.shape[-1] / RATE / 2 ** (low / 12)
        # Iron is choked at once: a blow, never a bell.
        x = take.play(0.16, low, fade=0.13) if kind == "steel" else take.play(min(sec, 2.4), low, fade=0.1)
        self.log.add(kind, at, take)
        track = "wood" if kind.startswith("log") else "iron" if kind == "steel" else "skin"
        self.tracks[track].lay(at, x, gain * 0.25 / rms(x[:, : int(0.08 * RATE)]), pan)


# ------------------------------------------------------------------ strings

OPEN = [40, 45, 50]
HEAD = rig.HEAD_RATE


@lru_cache(None)
def sg(technique, pickup="bridge"):
    """Gibson SG, direct: one take per fret and string. Returns the three low strings."""
    out = []
    for n, low in enumerate(OPEN):
        files = (LIBS / f"EG-IPT/HB-{pickup}/DI/{technique}").glob(f"*_{6 - n}s_DI.wav")
        files = sorted(files, key=lambda p: int(p.name.split("-")[-1].split("_")[0]))
        out.append([Take(p, HEAD, midi=low + fret, sec=2.6) for fret, p in enumerate(files[:20])])
    return out


@lru_cache(None)
def strat(kinds):
    """Geoffrey Waggott's S-style guitar, direct."""
    out = []
    for name, low in zip(("LowE", "A", "D"), OPEN, strict=True):
        home = LIBS / "geoff/geoffs-guitar-di/Samples"
        out.append([Take(home / f"{name}_f{f:02d}_{k}.flac", HEAD, midi=low + f, sec=2.6) for f in (0, 1, 4, 7, 10, 13, 16) for k in kinds])
    return out


@lru_cache(None)
def doubled(side):
    """Carbonthief's power chords, direct: two separate performances, one for each side."""
    keys = ["E", "F", "F#", "G", "G#", "A", "A#", "B", "C", "C#", "D", "D#"]
    out = []
    for path in sorted((LIBS / "carbon/di").glob(f"*{side}).wav"))[:12]:
        out.append(Take(path, HEAD, midi=40 + keys.index(path.name.split("(")[1].split()[0]), sec=3.0))
    return out


class Guitarist:
    """One performance: picks strings and frets, alternates the pick, mutes with the palm, and never copies the other side."""

    def __init__(self, sec, rng, log, side):
        self.rng, self.log, self.side = rng, log, side
        self.direct = Loop(sec, HEAD, 1)
        if side == "L":
            mute = [a + b for a, b in zip(sg("muted"), sg("muted", "couple"), strict=True)]
            ring = [a + b + c for a, b, c in zip(sg("ordinario"), sg("staccato"), sg("staccato", "couple"), strict=True)]
        else:
            mute, ring = strat(("mute_hard", "mute_med")), strat(("hard", "med"))
        self.mutes, self.rings = [Deck(s, rng) for s in mute], [Deck(s, rng) for s in ring]
        self.dead = Deck([t for i in range(1, 6) for t in hits("karoryfer.emilyguitar/noises", f"muted{i}_rr{'[135]' if side == 'L' else '[24]'}.wav", rate=HEAD)], rng)

    def string(self, deck, at, midi, sec, gain, glide=None, who="guitar", fade=0.005):
        take = deck.note(at, midi, 3.2)
        x = take.play(sec, midi - take.midi + self.rng.normal(0, 0.03), glide, fade)
        want = {"guitar": 0.1, "mute": 0.1}[who]
        self.direct.lay(at, x, gain * want / rms(x[:, : int(0.12 * HEAD)]))
        self.log.add(f"{who}{self.side}", at, take, midi=midi, sec=round(sec, 4))

    def chord(self, at, midi, sec, gain, up=False, glide=None):
        """Root, fifth and octave on neighbouring strings, in the order the pick crosses them."""
        low = 0 if midi - OPEN[0] <= 9 else 1
        notes = [(low, midi, 1.0), (low + 1, midi + 7, 0.82), (low + 2, midi + 12, 0.6)]
        late = 0.0
        for string, note, level in notes[:: -1 if up else 1]:
            if string < 3:
                self.string(self.rings[string], at + late, note, max(0.03, sec - late), gain * level, glide, fade=0.012)
            late += self.rng.uniform(0.0015, 0.0042)

    def mute(self, at, midi, sec, gain):
        low = 0 if midi - OPEN[0] <= 9 else 1
        self.string(self.mutes[low], at, midi, sec, gain, who="mute")

    def choke(self, at, gain):
        take = self.dead.deal(at)
        x = take.play(0.07, self.rng.normal(0, 0.5), fade=0.02)
        self.direct.lay(at, x, gain * 0.09 / rms(x))
        self.log.add(f"dead{self.side}", at, take)


class Doubler:
    """The second pair of rhythm guitars: held chords only, under the main pair."""

    def __init__(self, sec, rng, log, side):
        self.rng, self.log, self.side = rng, log, side
        self.direct = Loop(sec, HEAD, 1)
        self.deck = Deck(doubled(side), rng)

    def chord(self, at, midi, sec, gain, glide=None):
        take = self.deck.note(at, midi, 3.2)
        x = take.play(sec, midi - take.midi + self.rng.normal(0, 0.04), glide, 0.012)
        self.direct.lay(at, x, gain * 0.13 / rms(x[:, : int(0.15 * HEAD)]))
        self.log.add(f"double{self.side}", at, take, midi=midi, sec=round(sec, 4))


class Noise:
    """What a loud guitar does between notes: pick scrapes, and harmonics that swell like feedback."""

    def __init__(self, sec, rng, log):
        self.rng, self.log = rng, log
        self.scrapes = [Loop(sec, HEAD, 1), Loop(sec, HEAD, 1)]
        self.feedback = Loop(sec, HEAD, 1)
        takes = [t for t in hits("EG-IPT/HB-bridge/DI/scratch", "*card*.wav", rate=HEAD, sec=3.3) if t.peak > 0.02]
        self.decks = [Deck(takes[i::2], rng) for i in range(2)]
        harmonics = [t for p in ("bridge", "couple") for t in natural(p)]
        self.harmonics = Deck(harmonics, rng)

    def scrape(self, at, sec, gain):
        for i in range(2):
            take = self.decks[i].deal(at)
            x = take.play(sec, self.rng.normal(0, 1)) * 1
            x *= np.linspace(0.15, 1, x.shape[-1]) ** 1.5
            self.scrapes[i].lay(at + self.rng.uniform(-0.01, 0.01), x, gain * 0.05 / rms(x))
            self.log.add("scrape" + "LR"[i], at, take)

    def howl(self, at, midi, sec, gain):
        take = self.harmonics.note(at, midi, 4)
        x = take.play(sec, midi - take.midi)
        x *= np.interp(np.arange(x.shape[-1]) / x.shape[-1], [0, 0.25, 0.6, 0.92, 1], [0, 0.2, 0.75, 1, 0])
        self.feedback.lay(at, x, gain * 0.07 / rms(x))
        self.log.add("howl", at, take, midi=midi)


@lru_cache(None)
def natural(pickup):
    """Artificial harmonics on the D and G strings from the first fret up, an octave above the fretted note."""
    out = []
    for string, low in ((4, 50), (3, 55)):
        files = (LIBS / f"EG-IPT/HB-{pickup}/DI/harmonics").glob(f"*art-harmonic*_{string}s_DI.wav")
        files = sorted(files, key=lambda p: int(p.name.split("-")[-1].split("_")[0]))
        out += [Take(p, HEAD, midi=low + 13 + fret, sec=3.0) for fret, p in enumerate(files)]
    return out


class Bassist:
    """A Jazz Bass with round strings, fingers dug in."""

    def __init__(self, sec, rng, log):
        self.rng, self.log = rng, log
        self.direct = Loop(sec, HEAD, 1)
        home = "karoryfer.growlybass/"
        self.long = Deck(named(home + "sustain", "*_f*_rr*.wav", rate=HEAD, sec=3.5), rng)
        self.short = Deck(named(home + "staccato", "*.wav", rate=HEAD) + named(home + "sustain", "*_ff_rr*.wav", rate=HEAD, sec=3.5), rng, self.long.played)

    def note(self, at, midi, sec, gain, glide=None):
        take = (self.short if sec < 0.14 else self.long).note(at, midi, 2.2)
        x = take.play(sec, midi - take.midi + self.rng.normal(0, 0.02), glide, 0.008)
        self.direct.lay(at, x, gain * 0.16 / rms(x[:, : int(0.15 * HEAD)]) ** 0.8)
        self.log.add("bass", at, take, midi=midi, sec=round(sec, 4))


# ------------------------------------------------------------------ the ritual

V = "VSCO-2-CE/"


@lru_cache(None)
def section(name):
    how = {"mono": False, "octave": 2, "gate": 0.1}
    return {
        "trombones": lambda: named(OLD_TROMBONE, "Sustain/*_v[45]_*.wav", **how) + named(V + "Brass/Tenor Trombone/sus", "*_v[23]_*.wav", **how),
        "horns": lambda: named(V + "Brass/F Horn/sus", "*_v[34]_*.wav", **how),
        "stabs": lambda: named(V + "Brass/F Horn/stac", "*_v[34]_*.wav", **how) + named(V + "Brass/Tenor Trombone/stac", "*.wav", **how),
        "tuba": lambda: named(V + "Brass/Tuba/sus", "*_v[23]_*.wav", **how),
        "shiver": lambda: named(V + "Strings/Cello Section/trem", "*_v2_*.wav", sec=9, **how),
        "celli": lambda: named(V + "Strings/Cello Section/spic", "*.wav", **how),
        "violas": lambda: named(V + "Strings/Viola Section/spic", "*.wav", **how),
        "basses": lambda: named(V + "Strings/Solo Contrabass/Trem", "*_v2_*.wav", sec=9, **how),
        "bowed": lambda: named(V + "Strings/Solo Contrabass/SusVib", "*.wav", sec=12, **how),
    }[name]()


class Ritual:
    """Low brass, low strings, a torn voice and a clay death whistle."""

    def __init__(self, sec, rng, log):
        self.rng, self.log = rng, log
        self.track = Loop(sec)
        self.decks = {}
        orks = "karoryfer.272-merry-orks/samples"
        self.throat = Deck(hits(orks, "vowels/oo_from_door*.wav") + hits(orks, "misc/oh_rr*.wav") + hits(orks, "vowels/a_from_car*.wav"), rng)
        self.whistles = Deck(whistles(), rng)
        self.reeds = Deck(hits("VCSL/Aerophones/Lip Aerophones/Didgeridoo", "*Phrase[1568]*.wav", sec=12), rng)

    def play(self, name, at, midi, sec, gain, pan=0.0, glide=None, attack=0.004, track=None, fade=None):
        """A note from a section, out of its range it is played in the nearest octave that has it."""
        if name not in self.decks:
            self.decks[name] = Deck(section(name), self.rng)
        deck = self.decks[name]
        low, high = min(t.midi for t in deck.takes) - 3, max(t.midi for t in deck.takes) + 2
        while midi < low:
            midi += 12
        while midi > high:
            midi -= 12
        take = deck.note(at, midi, 3)
        x = take.play(sec, midi - take.midi + self.rng.normal(0, 0.04), glide, fade or min(0.12, sec * 0.35))
        loud = rms(x[:, : int(0.3 * RATE)])
        k = min(x.shape[-1], int(attack * RATE))
        x[:, :k] *= np.linspace(0, 1, k)
        (track or self.track).lay(at, x, gain * 0.1 / loud, pan)
        self.log.add(name, at, take, midi=int(midi), sec=round(sec, 4))

    def growl(self, at, sec, gain, low=-5.0, pan=0.0):
        """Two throats, slowed until they are no longer human."""
        for side in (-0.4, 0.4):
            take = self.throat.deal(at)
            x = take.play(sec, low + self.rng.normal(0, 0.8), fade=min(0.2, sec * 0.4))
            self.track.lay(at + self.rng.uniform(0, 0.02), x, gain * 0.1 / rms(x), pan + side)
            self.log.add("growl", at, take)

    def scream(self, at, sec, gain, pan=0.0, semis=0.0):
        take = self.whistles.deal(at)
        x = take.play(sec, semis + self.rng.normal(0, 0.5), fade=min(0.25, sec * 0.5))
        k = int(0.03 * RATE)
        x[:, :k] *= np.linspace(0, 1, k)
        self.track.lay(at, x, gain * 0.1 / rms(x), pan)
        self.log.add("scream", at, take)

    def breath(self, at, midi, sec, gain, pan=0.0):
        """The didgeridoo, which sits around C#2, moved to the key of the song."""
        take = self.reeds.deal(at)
        x = take.play(sec, midi - 37, fade=min(0.3, sec * 0.3))
        self.track.lay(at, x, gain * 0.1 / rms(x), pan)
        self.log.add("breath", at, take, midi=midi)


@lru_cache(None)
def whistles():
    """The separate cries inside the death whistle recordings."""
    out = []
    for path in sorted((LIBS / "fs").glob("*whistle*.wav")):
        whole = Take(path, sec=70, gate=0.02)
        x = whole.x[0]
        size = RATE // 50
        loud = np.sqrt(np.mean(x[: len(x) // size * size].reshape(-1, size) ** 2, axis=1))
        on = loud > 0.12 * np.percentile(loud, 99)
        i = 0
        while i < len(on):
            if not on[i]:
                i += 1
                continue
            j = i
            while j < len(on) and on[j : j + 8].any():
                j += 1
            if j - i > 25:
                cry = Take.__new__(Take)
                cry.name, cry.midi, cry.rate, cry.tune = f"{whole.name}@{i / 50:.1f}s", None, RATE, 0.0
                cry.x = whole.x[:, i * size : j * size]
                out.append(cry)
            i = j
    return tuple(out)


def root(song):
    """The chart gives the bass its pitch; the guitars play it an octave higher, where a real one can reach."""
    return round(69 + 12 * np.log2(song.root / hertz(69)))
