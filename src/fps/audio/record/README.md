# Sol negro

Four songs and the quiet bed between fights, played with recordings of real instruments. Nothing here is synthesized: the code chooses takes, plays them in time and mixes (only the room reverb is computed). No generated music exists in the game, not even as a fallback.

Run `node src/fps/audio/record/serve.mjs` from the repo root after `npm ci`. Port 4187 has a bilingual player for all four pieces. The transport loops the selected arrangement, not a short preview. Pick an intensity, seek on the waveform, or use the combat button to automate intensity and hear the SFX alongside the music.

## Print the music again

With Python 3.12 and FFmpeg with `libopus`, from this directory:

```sh
python -m venv /tmp/mayan-music
. /tmp/mayan-music/bin/activate
python -m pip install numpy==2.6.0 scipy==1.18.1 soundfile==0.14.0 pyloudnorm==0.2.0
python libraries.py
python press.py
python check.py
```

`libraries.py` downloads about 8 GB of recordings to `~/.cache/mayan-music` (or `$MUSIC_LIBS`), which never goes in the repository. Run it again if it is cut. `press.py mandibula` prints one song (`mandibula`, `pedernal`, `ceniza`, `coloso`; `dread` is the bed and both stingers) and takes about three minutes on four cores.

| File | What it does |
| --- | --- |
| `charts.py` | The songs. Each section is four bars of sixteenth notes: hex digits are frets, `-` holds, `.` rests, `x` chokes the strings |
| `takes.py` | Loads recordings, measures how far each is from its note, deals them without repeating one in a row |
| `band.py` | The players: which recording answers each written note, and how they lean on the beat |
| `rig.py`, `rig.npz` | The guitar amplifier and speakers, measured from recordings of real ones. `python rig.py` measures them again (`libraries.py rig`, PyTorch and an hour); printing only needs `rig.npz` |
| `mix.py`, `press.py` | Equalizer, compressor, room, loudness; the arrangement and the three 48 kHz Opus stems per song |
| `check.py` | Exact lengths, loudness, peaks, seams, every written note played by both guitars and the bass, and how often a recording repeats. Measurements, not listening |

Guitars play an octave over the bass: no open library has clean takes low enough, and pitching them down that far sounds fake. Left and right are different guitars and different performances, never a copied or delayed take.

## The recordings

| Recording | Plays | By | Licence |
| --- | --- | --- | --- |
| [MuldjordKit 3](https://drumgizmo.org/wiki/doku.php?id=kits:muldjordkit) | Drum kit, fifteen microphones | Lars Muldjord, DrumGizmo.org | CC BY 4.0 |
| [EG-IPT](https://doi.org/10.5281/zenodo.15205644) | Left guitar (Gibson SG), scrapes, feedback; speakers and microphones | Fiorini, Brochec, Borg, Pasini | CC BY 4.0 |
| [Marshall JVM 410H Dataset](https://doi.org/10.5281/zenodo.7970723) | The amplifier | Miklánek, Wright, Välimäki, Schimmel | CC BY 4.0 |
| [Geoff's Guitar DI](https://github.com/gwaggott/geoffs-guitar-di) | Right guitar | Geoffrey Waggott | CC BY 4.0, no credit asked for music |
| [Power Chords Std DI](https://files.renoise.com/forum/downloads/Instruments/Carbonthief-Power_Chords_Std_DI/) | Second pair of guitars | Carbonthief | CC0 |
| [Growlybass](https://github.com/sfzinstruments/karoryfer.growlybass), [Emilyguitar](https://github.com/sfzinstruments/karoryfer.emilyguitar), [272 Merry Orks](https://github.com/sfzinstruments/karoryfer.272-merry-orks) | Bass, choked strings, growls | Karoryfer Samples | CC0 |
| [VSCO 2 CE](https://github.com/sgossner/VSCO-2-CE), [VCSL](https://github.com/sgossner/VCSL) | Low brass and strings, giant drum, log drums, iron, gong, didgeridoo | Versilian Studios | CC0 |
| Death whistles [832472](https://freesound.org/s/832472/), [876641](https://freesound.org/s/876641/) | Screams | Guy_Personface, Alpaca_Audio | CC0 |

Add only CC0, public domain, MIT or CC BY recordings, and write them in `THIRD_PARTY_NOTICES.md` too. CC BY ones also go in `CREDITS` in `src/fps/hud/text.ts`.

## Playback

`score.ts` lists each piece and intensity gains in pulse/amp/ritual/dread order. `music.ts` primes the first three stems, the dread bed and stingers, then fetches later pieces compressed. When changing pieces it retains only the current decoded band after the short overlap. The game worker only renders fallback sound effects. `GameAudio.tsx` uses the survival store when present, or the original arena state on the standalone audio branch.

Mandíbula (150 BPM), Pedernal (180) and Ceniza (132) rotate by wave. Coloso (164) overrides that rotation for a live boss. Enemy count, a rolling five-second kill window, powers, pace, eclipse and low health drive the layers. The continuous bed carries breathers. The next beat of the outgoing piece anchors transitions. Death and objective hits bypass that quantization. The existing mixer handles gunfire ducking and peak limiting.
