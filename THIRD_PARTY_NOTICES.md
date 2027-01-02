# Third-party notices

Mayan Shooter is MIT licensed ([LICENSE](LICENSE)). The project's own code and assets —
weapons, creatures, models, sound effects, the songs as written, interface copy, and the code and assets imported from
CopánQuest — are covered by that licence. These files are third-party and used under their
own terms:

- public/terrain/ — derived from the Copernicus DEM GLO-30 (© DLR e.V.
  2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under
  COPERNICUS by the European Union and ESA).
- The site layout in src/world/siteData.ts draws on map data © OpenStreetMap
  contributors (ODbL 1.0).
- The Pixelify Sans font (SIL Open Font License 1.1) is an npm dependency.
- The runtime libraries (three.js, React Three Fiber, Rapier, React, zustand, ecctrl,
  nipplejs and leva) are npm dependencies under their own licences.

## Recordings in the music

The songs in src/fps/audio/record/stems/ were written for this game and are played with recordings by other people,
cut, tuned, filtered, sent through a modelled amplifier and mixed. The recordings themselves are not in this
repository: src/fps/audio/record/libraries.py downloads them.

Creative Commons Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/). The first three must be credited
wherever the music is used, and are in the credits on the game's title screen:

- **MuldjordKit 3** by Lars Muldjord, DrumGizmo: the drum kit. "Drum samples provided by DrumGizmo.org".
  https://drumgizmo.org/wiki/doku.php?id=kits:muldjordkit
- **EG-IPT Dataset** by Marco Fiorini, Nicolas Brochec, Joakim Borg and Riccardo Pasini: the left guitar, pick
  scrapes and harmonics, and the speakers and microphones measured into rig.npz.
  https://doi.org/10.5281/zenodo.15205644
- **Marshall JVM 410H Dataset** by Štěpán Miklánek, Alec Wright, Vesa Välimäki and Jiří Schimmel: the amplifier
  measured into rig.npz. https://doi.org/10.5281/zenodo.7970723
- **Geoff's Guitar DI** by Geoffrey Waggott: the right guitar. Its author asks no credit for music made with it.
  https://github.com/gwaggott/geoffs-guitar-di

Public domain (CC0 1.0), no credit required:

- **Power Chords Std DI** by Carbonthief: the second pair of guitars.
  https://files.renoise.com/forum/downloads/Instruments/Carbonthief-Power_Chords_Std_DI/
- **Growlybass**, **Emilyguitar** and **272 Merry Orks** by Karoryfer Samples: the bass, choked strings and the
  growls. https://github.com/sfzinstruments
- **VSCO 2 Community Edition** and **Versilian Community Sample Library** by Versilian Studios: low brass, low
  strings, giant drum, log drums, bass drum, iron, gong and didgeridoo. https://github.com/sgossner/VSCO-2-CE and
  https://github.com/sgossner/VCSL
- **Aztec Death Whistle** by Guy_Personface (https://freesound.org/s/832472/) and **death whistle1** by Alpaca_Audio
  (https://freesound.org/s/876641/).

The layout of the Copán site comes from CopánQuest (MIT). CopánQuest's music and sound effects
(Ovani Sound) are NOT in this repository and must not be added: their license does not allow
redistribution. The full list of CopánQuest's sources and credits is in
[docs/copanquest-readme.md](docs/copanquest-readme.md).
