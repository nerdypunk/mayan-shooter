# Copán sound bank

`index.ts` is the bank's connection to the game. There are 168 distinct cues in `bank/`, as mono 48 kHz Vorbis takes: four each, except the guns and bullets, which have from three to ten (`LEVELS` in `studio/guns.py`). The fifteen additional registry names reuse files: two defaults and thirteen species-to-material impacts. Web Audio handles position, distance filtering, voice stealing, ducking and the output ceiling in `../mixer.ts`.

## Audition

From the repo root with `npm ci` complete:

```sh
node src/fps/audio/sfx/serve.mjs
```

Open port 4175. Click a cue name to cycle its takes, or click a number to play that exact render. **Esc** stops playback. Solos are the decoded files, without random detuning or spatial filtering. The 14-second combat scene renders through the actual game mixer, including take selection, panning and distance. The page and its scripts are not part of the game's production entry point.

`ambient.night` already contains wind. `ambient.fire` is a positional loop: register each flame with `addEmitter({sound: "ambient.fire", pos})` from `audio/live.ts` when mounting fire fixtures; call the returned cleanup on unmount. `ambient.wind` is available separately for an exposed area. `ambient.thunder` is the only `ambient.` cue that isn't a loop.

## Render and test

Offline tools only; the player doesn't need Python. From `src/fps/audio/sfx` with Python 3.12:

```sh
python -m venv /tmp/copan-sfx
. /tmp/copan-sfx/bin/activate
python -m pip install numpy==2.6.0 scipy==1.18.1 soundfile==0.14.0 pyloudnorm==0.2.0
python studio/render.py
python studio/measure.py
python studio/ringing.py bank
```

The guns are cut from real recordings, which are not in the repository. The first render that needs them downloads about 210 MB into `~/.cache/mayan-shooter/recordings` (or `$GUN_LIBRARY`), checks each file, and needs `ffmpeg` and `7z`. `python studio/library.py` does only that.

Pass prefixes to rebuild just a family, e.g. `python studio/render.py jaguar. escudo.windup`. Each take has a seed based on its name. The Ogg encoder assigns stream serials, so the renderer preserves existing files if their decoded samples already match. New files named `<cue>-<take>.ogg` join the registry on the next build.

In the soundboard's browser console, run `await (await import("/studio/verify.js")).verify()` to decode every unique file, render the demo, then stress the mix with 40 enemies, 100 rotary shots, explosions, impacts, steps and Mandíbula at maximum music volume. It reports the high-water mark of the mixer's voice counter and checks shot admission and sample peaks. The optional callback `verify((name, stereo) => …)` receives interleaved 48 kHz stereo Float32 samples. Save as WAV and pass the paths to `measure.py` for the same 4× oversampled peak and loudness checks as the bank.

The meter checks the loudest sliding 50 ms against the intended mix, the last 10 ms of one-shots, seam discontinuities for loops, and the 12 MB cap. LUFS uses silence padding for sub-500 ms files; it is not a substitute for matching short transients. The species check holds one take out at a time, comparing 21-band log-energy statistics against the other three takes per species for the same action. This checks separability, not human recognition.

`ringing.py` flags stationary lines from 800 Hz to 15.5 kHz in nine consecutive 48 ms windows spaced 12 ms apart. A line must exceed 4.3 times its local 23-bin mean magnitude and 2.9% of the file's largest spectral magnitude. The renderer attenuates these regions, then the scanner checks the encoded files. Short non-tonal cracks are intentional. The XP layer adds weight at three and six kills in a 3.5 s chain. The kill pulse and XP layer have separate retrigger limits.

## Guns and bullets

Everything that fires, explodes or hits in `studio/guns.py` is layered from real recordings, with no synthesis. `studio/sources.json` lists them: all CC0, with author, page and checksum (credits in `THIRD_PARTY_NOTICES.md`). A new source must be CC0, public domain or otherwise clearly allowed in a game that is sold.

- **Jaguar**: the crack of four 12 gauges up close, the body of two of them from a few metres, a SPAS-12 with heavy loads, a field gun under 230 Hz, and a Remington 870 pump over a Winchester 1897. The slide opens at 0.42 s and shuts at 0.61 s, like the viewmodel.
- **Serpiente**: ten shots of one Gatling gun with a Mosin Nagant's crack. Spin-up and spin-down are an M134G's barrels; their lengths match `SPIN_UP` and `SPIN_DOWN` in `weapons/serpiente.ts`.
- **Eclipse**: a Mk 19 grenade launcher, an RPG, cannon and a field gun.
- **Explosion**: 4 kg of TNT, tannerite, debris blasts, falling rocks.
- **Hits**: rocks, gravel, sticks in dirt, wood, metal, raw meat, chicken bones and snapped celery. Ricochets are .22 rounds in a desert.

`../rounds.ts` decides when a near miss, a ricochet or a falling shell is heard. The game has no synthesized version of any of these: a file that fails to download is tried once more, then stays silent.

## Sound design

Everything else is made without recordings or external samples. `acoustics.py` builds a pressure pulse, a dissipating gas body, modal impact responses, a variable-period two-fold vocal source with filtered breath, and synthetic impulse responses for an open plaza, a fluttering stone court and an inner chamber. Room responses are convolved before mastering. Contacts use modal ratios, displacement weights and material-specific decay, intermixed with close-up granular debris and air.

| Voice | Cue to track |
| --- | --- |
| Ascua | Chopped hot snarl and ember crackle |
| Astilla | Hiss over a wet, fluttering reptile snarl |
| Púas | Thin pitched cry under beating wings |
| Caldera | The lowest animal roar, with rock shifting under it |
| Cría | Small torn squeal with a snarl under it, needle teeth |
| Acechador | Inward, reversed breath and claw streaks |
| Escudo | Bull snort, then a bellow from the gut; stone on stone |
| Bombardero | Inflating sac, wet gurgle and a hollow launch |
| Invocador | Three differently sized vocal tracts in chorus |
| Coloso | Two low throats, sub pressure and collapsing masonry |
| Descarnado | Dry breath and failing vocal cords, loose bones, a jaw snap just before it lunges |
| Guerrero | A man's war cry, hoarse to breaking; bone heels and an obsidian edge |
| Sacerdote | Low voices a half step apart, whispering between the words |

`crypt.py` holds the last three and the remade Astilla, Cría, Escudo and Caldera, one function per kind, played on the instruments in `larynx.py`: vocal folds built cycle by cycle, a five-resonance mouth that moves, dry breath and dry bone. The other kinds stay in `bestiary.py`. A kind's wind-up sound must be as long as its `WINDUP` in `src/fps/enemies/`: set it in `TELLS`. `<kind>.attack.<name>` overrides `<kind>.attack` for one attack (`sacerdote.attack.raise`).

Every `.windup` plays 5 dB above its file and carries weight at 1-5 kHz, where the rotary gun leaves room: below 1 kHz a warning disappears under it.

Acoustic references (text, not sampled): [Routh & Maher, short direct firearm impulses](https://eu.montana.edu/rmaher/publications/routh_maher_asa_0516.pdf), [broadband foot–ground responses](https://doi.org/10.1117/12.663978), [irregularities in mammalian voices](https://pmc.ncbi.nlm.nih.gov/articles/PMC11966168/). These inform the onset/reflection split, impact versus friction layers, and subharmonic vocal motion. The renders exaggerate all three for gameplay.
