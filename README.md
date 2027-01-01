# Mayan Shooter

Working title. A fast first-person shooter in the spirit of 2016-era arena shooters, set on the
layout of the Maya city of Copán, Honduras, in the browser.

## Español

Un shooter en primera persona rápido, en el espíritu de los arena shooters de 2016, ambientado en el
trazado de la ciudad maya de Copán, Honduras, y corrido en el navegador.

**En desarrollo.** Lo que hay hoy en el repositorio es el esqueleto del juego: una carabina
provisional, un enemigo provisional y una arena, la Gran Plaza, con dos oleadas. Las criaturas y la
estructura del combate son ficción, no historia.

El trazado de Copán viene de [CopánQuest](https://github.com/SaintMikeNode/copanquest) (MIT), commit
`a0b20ad5f2bebc30a3f3b165f67fcec90d288ab4`.

### Cómo correrlo

Necesitás Node 24 y un navegador de escritorio con teclado y mouse.

```bash
npm install
npm run dev        # servidor de desarrollo; con ?debug en la URL salen las herramientas de desarrollo
npm run typecheck  # revisa los tipos
npm run build      # typecheck + build de producción en dist/
npm run preview    # sirve dist/
```

También hay `npm run heightmap` (regenera `public/terrain/`) y `npm run icons` (regenera los íconos
de `public/icons/`).

### Controles

| | |
| --- | --- |
| Moverte | W A S D / flechas |
| Mirar | Mouse |
| Disparar | Clic izquierdo |
| Saltar, y otra vez en el aire | Espacio |
| Correr más | Shift |
| Armas | 1–9 o rueda del mouse |
| Pausa | Esc |
| Panel de depuración | F3 |

### Cómo está armado el código

- `src/fps/`: el juego. Armas, enemigos, criaturas, arenas, encuentros, HUD, audio, iluminación y
  los sistemas que corren a 60 Hz sobre Rapier.
- `src/world/` y `src/voxel/`: el paisaje de Copán, que viene de CopánQuest; los voxels se generan en
  el navegador.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): cómo se divide el código, las interfaces y qué
  archivo es de quién. Leelo antes de tocar `src/fps/`.
- [CLAUDE.md](CLAUDE.md): reglas para agentes que trabajan acá.
- [docs/copanquest-readme.md](docs/copanquest-readme.md): el README de CopánQuest, guardado por sus
  fuentes y créditos.

Quedaron carpetas de CopánQuest que hoy no se usan y no se debieran usar como base: `src/npc/`,
`src/vehicle/`, `src/room/`, `src/poi/`, `src/audio/`, `src/dev/` (salvo `directorCam.ts`),
`src/player/` (salvo `playerState.ts`) y casi todo `src/ui/` y `src/game/` (salvo `time.ts`,
`layers.tsx`, `torches.ts` y `gameData.ts`).

### Créditos y licencia

MIT ([LICENSE](LICENSE)). El material de terceros conserva su propia licencia:
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

- El trazado de Copán viene de [CopánQuest](https://github.com/SaintMikeNode/copanquest) (MIT).
- Las criaturas, las armas, sus nombres, los modelos, los sonidos y la interfaz son propios. Las
  criaturas y la estructura del combate son ficción, no historia.
- Todos los sonidos se sintetizan en el navegador; no se usa el audio de CopánQuest.
- El mapa se apoya en datos © OpenStreetMap contributors (ODbL 1.0) y el relieve del terreno en el
  DEM Copernicus GLO-30.

## English

A fast first-person shooter in the spirit of 2016-era arena shooters, set on the layout of the Maya
city of Copán, Honduras, in the browser.

**In development.** What is in the repository now is the skeleton: one placeholder carbine, one
placeholder enemy and one arena, the Great Plaza, with two waves. The creatures and the combat
structures are fiction, not history.

The layout of Copán comes from [CopánQuest](https://github.com/SaintMikeNode/copanquest) (MIT),
commit `a0b20ad5f2bebc30a3f3b165f67fcec90d288ab4`.

### Running and building

Needs Node 24, and a desktop browser with keyboard and mouse.

```bash
npm install
npm run dev        # dev server; add ?debug to the URL for the dev tools
npm run typecheck  # type check
npm run build      # typecheck + production build in dist/
npm run preview    # serves dist/
```

There are also `npm run heightmap` (regenerates `public/terrain/`) and `npm run icons` (regenerates
the icons in `public/icons/`).

### Controls

| | |
| --- | --- |
| Move | W A S D / arrows |
| Look | Mouse |
| Fire | Left click |
| Jump, and again in the air | Space |
| Sprint | Shift |
| Weapons | 1–9 or mouse wheel |
| Pause | Esc |
| Debug panel | F3 |

### How the code is laid out

- `src/fps/`: the game. Weapons, enemies, creatures, arenas, encounters, HUD, audio, lighting, and
  the systems that run at 60 Hz on Rapier.
- `src/world/` and `src/voxel/`: the Copán landscape, which comes from CopánQuest; voxels are
  generated in the browser.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the code is split, the interfaces, and who owns
  which file. Read it before changing anything in `src/fps/`.
- [CLAUDE.md](CLAUDE.md): rules for working here.
- [docs/copanquest-readme.md](docs/copanquest-readme.md): CopánQuest's README, kept for its sources
  and credits.

Folders left over from CopánQuest are not used and should not be built on: `src/npc/`,
`src/vehicle/`, `src/room/`, `src/poi/`, `src/audio/`, `src/dev/` except `directorCam.ts`,
`src/player/` except `playerState.ts`, and most of `src/ui/` and `src/game/` except `time.ts`,
`layers.tsx`, `torches.ts` and `gameData.ts`.

### Credits and licence

MIT ([LICENSE](LICENSE)). Third-party material keeps its own licence:
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

- The layout of Copán comes from [CopánQuest](https://github.com/SaintMikeNode/copanquest) (MIT).
- The creatures, weapons, their names, the models, the sounds and the interface are original. The
  creatures and the combat structures are fiction, not history.
- All sounds are synthesized in the browser; no CopánQuest audio is used.
- The map draws on © OpenStreetMap contributors data (ODbL 1.0) and the terrain relief on the
  Copernicus GLO-30 DEM.

## Self-play and GitHub Pages

Add `?demo` to the address and the game plays itself (Enter takes over). `npm run build` uses relative paths, so `dist/` can be published as it is, in any folder.
