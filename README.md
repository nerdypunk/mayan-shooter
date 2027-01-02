# Mayan Shooter

Working title. A browser first-person survival shooter set in the Maya city of Copán, Honduras, on
the night of the eclipse.

## Español

Un shooter en primera persona de supervivencia, ambientado en la ciudad maya de Copán, Honduras, la
noche del eclipse. El sol se apagó y las criaturas de Xibalbá subieron a la plaza. Aguantás lo más
que podés: las oleadas no se acaban y el tiempo que sobrevivís es tu puntaje.

**En desarrollo.** Lo que hay hoy en la rama `main`:

- Enemigos de Xibalbá: Ascua, Astilla, Púas, Caldera, Cría, Acechador, Escudo, Bombardero e
  Invocador, y el Coloso como jefe desde la oleada 4, cada cinco oleadas.
- Tres armas: Jaguar (escopeta), Serpiente (ametralladora que sube revoluciones y se calienta) y
  Eclipse (carga lenta que revienta sobre un grupo).
- Soles repartidos por Copán (Gran Plaza, Juego de Pelota, Acrópolis, Rosalila y otros lugares):
  cada uno que tomás retrasa el eclipse. Si dejás pasar el tiempo sin tomar otro, la noche se cierra
  y vienen más y peores; si te quedás quieto en un lugar, llegan morteros y acechadores.
- Poderes, cadena de bajas, XP, y tu mejor intento guardado en este navegador.
- Remate (F) a un enemigo aturdido, cosecha de munición (G), doble salto y trepada de bordes.

Las criaturas y la estructura del combate son ficción, no historia. El trazado de Copán viene de
[CopánQuest](https://github.com/SaintMikeNode/copanquest) (MIT), commit
`a0b20ad5f2bebc30a3f3b165f67fcec90d288ab4`.

### Cómo correrlo

Necesitás Node 24 y un navegador de escritorio con teclado y mouse.

```bash
npm install
npm run dev        # servidor de desarrollo (http://localhost:5173/)
npm run typecheck  # revisa los tipos
npm run build      # typecheck + build de producción en dist/
npm run preview    # sirve dist/
```

Con el juego abierto:

- `?demo` en la dirección: la máquina lo juega solo (Enter toma el control).
- `?debug`: herramientas de desarrollo en `window.fps` (también salen en `npm run dev`); F3 abre el
  panel de rendimiento.
- `?hud`: laboratorio del HUD, para ver estados sin jugar.

También hay `npm run heightmap` (regenera `public/terrain/`), `npm run icons` (regenera los íconos
de `public/icons/`) y `npm run playtest` (después de `npm run build`, juega solo en Chrome con
`window.fps`; necesita Chrome instalado). Sin navegador: `node scripts/survival-sim.mjs routes|runs|check`,
`node scripts/check-arenas.mjs`, `node scripts/check-objectives.mjs` y
`node scripts/export-layout.mjs`.

### Controles

| | |
| --- | --- |
| Moverte | WASD / flechas |
| Mirar | Mouse |
| Disparar | Clic izquierdo |
| Saltar, y otra vez en el aire | Espacio |
| Correr más | Shift |
| Rematar a un enemigo aturdido | F |
| Sacar munición (onda que marca y hiere) | G |
| Cambiar de arma | 1 2 3 o rueda del mouse |
| Pausa | Esc |
| Panel de rendimiento | F3 |

### GitHub Pages

El juego publicado sale de la rama `gh-pages`, que tiene una copia ya compilada de `dist/` en su
raíz (con `.nojekyll`). El build usa rutas relativas (`base: "./"` en `vite.config.ts`), así que
sirve en cualquier carpeta. Para actualizarla: `npm run build` y copiar el contenido de `dist/` a la
raíz de `gh-pages`. No se sube a `gh-pages` desde otra rama: esa rama se publica a mano.

### Cómo está armado el código

- `src/fps/`: el juego. Armas, enemigos, criaturas, supervivencia, HUD, audio, iluminación y los
  sistemas que corren a 60 Hz sobre Rapier.
- `src/world/` y `src/voxel/`: el paisaje de Copán, que viene de CopánQuest; los voxels se generan en
  el navegador.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): cómo se divide el código y las interfaces. Leelo
  antes de tocar `src/fps/`.
- [CLAUDE.md](CLAUDE.md): reglas para agentes que trabajan acá.
- [docs/copanquest-readme.md](docs/copanquest-readme.md): el README de CopánQuest, guardado por sus
  fuentes y créditos.

### Créditos y licencia

MIT ([LICENSE](LICENSE)). El material de terceros conserva su propia licencia:
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

- El trazado de Copán viene de [CopánQuest](https://github.com/SaintMikeNode/copanquest) (MIT).
- Las criaturas, las armas, sus nombres, los modelos y la interfaz son propios. Las
  criaturas y la estructura del combate son ficción, no historia.
- Las armas, las explosiones y los balazos están editados a partir de grabaciones reales (CC0); los demás efectos se sintetizaron en el estudio del proyecto. La música es propia y está tocada con grabaciones de instrumentos reales (CC0 y CC BY 4.0). Los autores están en THIRD_PARTY_NOTICES.md y los que piden crédito, en los créditos del juego. No se usa el audio de CopánQuest.
- El mapa se apoya en datos © OpenStreetMap contributors (ODbL 1.0) y el relieve del terreno en el
  DEM Copernicus GLO-30.

## English

A first-person survival shooter set in the Maya city of Copán, Honduras, on the night of the
eclipse. The sun went out and the creatures of Xibalba climbed into the plaza. You hold out as long
as you can: the waves never end and the time you survive is your score.

**In development.** What is on `main` now:

- Xibalba creatures: Ascua, Astilla, Púas, Caldera, Cría, Acechador, Escudo, Bombardero and
  Invocador, with the Coloso as a boss from wave 4, every five waves.
- Three weapons: Jaguar (shotgun), Serpiente (machine gun that spins up and overheats) and Eclipse
  (a slow charge that bursts over a group).
- Suns scattered across Copán (Great Plaza, Ball Court, Acropolis, Rosalila and other places):
  taking one holds back the eclipse. Wait too long and the night closes in, with more and worse
  enemies; stay in one spot and mortars and stalkers come.
- Powers, kill chains, XP, and your best run saved in this browser.
- Finishers (F) on a staggered enemy, the ammo harvest (G), double jump and ledge mantling.

Creatures and combat structures are fiction, not history. The layout of Copán comes from
[CopánQuest](https://github.com/SaintMikeNode/copanquest) (MIT), commit
`a0b20ad5f2bebc30a3f3b165f67fcec90d288ab4`.

### Running and building

Needs Node 24, and a desktop browser with keyboard and mouse.

```bash
npm install
npm run dev        # dev server (http://localhost:5173/)
npm run typecheck  # type check
npm run build      # typecheck + production build in dist/
npm run preview    # serves dist/
```

With the game open:

- `?demo` in the URL: the machine plays by itself (Enter takes over).
- `?debug`: dev tools on `window.fps` (also on in `npm run dev`); F3 opens the performance panel.
- `?hud`: the HUD lab, to see states without playing.

There are also `npm run heightmap` (regenerates `public/terrain/`), `npm run icons` (regenerates
`public/icons/`) and `npm run playtest` (after `npm run build`, plays in Chrome through `window.fps`;
needs Chrome installed). Without a browser: `node scripts/survival-sim.mjs routes|runs|check`,
`node scripts/check-arenas.mjs`, `node scripts/check-objectives.mjs` and
`node scripts/export-layout.mjs`.

### Controls

| | |
| --- | --- |
| Move | WASD / arrows |
| Look | Mouse |
| Fire | Left click |
| Jump, and again in the air | Space |
| Sprint | Shift |
| Finish a staggered enemy | F |
| Burst for ammo (wave that hurts and marks) | G |
| Switch weapon | 1 2 3 or mouse wheel |
| Pause | Esc |
| Performance panel | F3 |

### GitHub Pages

The published game comes from the `gh-pages` branch, which holds a built copy of `dist/` at its root
(with `.nojekyll`). The build uses relative paths (`base: "./"` in `vite.config.ts`), so it works
from any folder. To update it: `npm run build` and copy the contents of `dist/` to the root of
`gh-pages`. Other branches never push there; that branch is published by hand.

### How the code is laid out

- `src/fps/`: the game. Weapons, enemies, creatures, the survival run, HUD, audio, lighting, and the
  systems that run at 60 Hz on Rapier.
- `src/world/` and `src/voxel/`: the Copán landscape, which comes from CopánQuest; voxels are
  generated in the browser.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the code is split and its interfaces. Read it
  before changing anything in `src/fps/`.
- [CLAUDE.md](CLAUDE.md): rules for working here.
- [docs/copanquest-readme.md](docs/copanquest-readme.md): CopánQuest's README, kept for its sources
  and credits.

### Credits and licence

MIT ([LICENSE](LICENSE)). Third-party material keeps its own licence:
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

- The layout of Copán comes from [CopánQuest](https://github.com/SaintMikeNode/copanquest) (MIT).
- The creatures, weapons, their names, the models and the interface are original. The
  creatures and the combat structures are fiction, not history.
- The guns, explosions and bullets are edited from real recordings, all CC0; the other effects were synthesized in the project's sound studio. The music is original and played with recordings of real instruments (CC0 and CC BY 4.0). Authors are listed in the notices, and those who ask for credit are in the game's credits. No CopánQuest audio is used.
- The map draws on © OpenStreetMap contributors data (ODbL 1.0) and the terrain relief on the
  Copernicus GLO-30 DEM.
