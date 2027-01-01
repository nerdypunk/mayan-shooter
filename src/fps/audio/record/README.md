# Sol negro

Run `node src/fps/audio/record/serve.mjs` from the repo root after `npm ci`. Port 4187 has a bilingual player for all four pieces. The transport loops the selected arrangement, not a short preview. Pick an intensity, seek on the waveform, or use the combat button to automate intensity and hear the SFX alongside the music.

## Master sources

Use the Python environment from `../sfx/README.md` and FFmpeg with `libopus`. From this directory run `python -B press.py` then `python -B meter.py`. To render just one piece, supply `mandibula`, `pedernal`, `ceniza` or `coloso`. `dread` builds the low-state bed and both stingers. No recordings, downloaded loops, soundfonts or external impulse responses.

`charts.py` holds the original musical material. Each section is four bars of sixteenth-note cells: hex digits are fret offsets, `-` extends a note, `.` rests and `x` chokes the string. The sections control groove, fills, hook assignments, detuning and edits; the repeated motifs change as the arrangement advances. `instruments.py` implements two independent string performances, dispersive harmonics, transient pick noise, a two-stage oversampled amp, a synthesized minimum-phase speaker response, bass, skins, cymbals, wood, clay and vocal models. `press.py` plays the charts, adds room sends, pumps other parts under the kick and prints three aligned 48 kHz Opus streams per song.

## Playback

`score.ts` lists each piece and intensity gains in pulse/amp/ritual/dread order. `music.ts` primes the first three stems, the dread bed and stingers, then fetches later pieces compressed. When changing pieces it retains only the current decoded band after the short overlap. The game worker only renders fallback sound effects. `GameAudio.tsx` uses the survival store when present, or the original arena state on the standalone audio branch.

Mandíbula (150 BPM), Pedernal (180) and Ceniza (132) rotate by wave. Coloso (164) overrides that rotation for a live boss. Enemy count, a rolling five-second kill window, powers, pace, eclipse and low health drive the layers. The continuous bed carries breathers. The next beat of the outgoing piece anchors transitions. Death and objective hits bypass that quantization. The existing mixer handles gunfire ducking and peak limiting.

`meter.py` checks decoded alignment and reports integrated LUFS, peak, crest, band energy relative to total power (20/60/120/260/700/1800/4500/9000/16000 Hz boundaries), 100 ms RMS percentiles and distinct 10 ms accents above −25 dBFS with ≥5 dB prominence and ≥60 ms spacing. These are engineering checks, not an audition.
