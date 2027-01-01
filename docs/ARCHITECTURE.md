# Architecture

The game lives in `src/fps/`. The Copán scenery (`src/world/`, `src/voxel/`) comes from CopánQuest.

Two rules hold it together:

1. **Gameplay doesn't know about presentation.** Systems change state and `emit` events. Models, effects,
   HUD and sound read state and listen. A weapon or enemy can change its looks without touching its logic.
2. **Content is registered, not wired.** Weapons, viewmodels, enemies, creatures, arenas, waves and
   projectile looks are lists. Add a file and one line in the registry of your own folder.

```mermaid
flowchart LR
  input[player/input] --> systems
  subgraph systems[Systems, 60 Hz fixed step, in this order]
    player --> weapons --> enemies --> projectiles --> pickups --> arenas --> encounters --> lights
  end
  systems -->|events| bus[core/events]
  systems -->|setView| view[core/session]
  bus --> hud & audio & vfx & viewmodels
  view --> hud
  systems -->|read-only objects| creatures
  creatures & vfx & viewmodels --> pipeline[lighting/RenderPipeline]
```

## Who owns what

| Lane | Files | Starts from |
| --- | --- | --- |
| Movement and weapons | `player/`, `weapons/` | `weapons/jaguar.ts`, `player/tuning.ts` |
| Enemies and encounters | `enemies/`, `encounters/`, `pickups/` | `enemies/placeholder.ts`, `encounters/waves.ts` |
| Arenas | `arenas/`, `src/world/siteData.ts` and the other map files in `src/world/`, `src/voxel/` generation (`decorate`, `village`, `mesher`) | `arenas/data.ts` |
| Weapon models | `viewmodels/` | `viewmodels/Carbine.tsx` |
| Creature models | `creatures/` | `creatures/Placeholder.tsx` |
| Lighting and atmosphere | `lighting/`, `vfx/`, `src/voxel/material.ts`, `src/game/time.ts`, `src/world/Environment.tsx`, `Background.tsx`, `Torches.tsx`, `Smoke.tsx`, `Ambient.tsx` | `lighting/mood.ts`, `lighting/RenderPipeline.tsx` |
| Interface and sound | `hud/`, `audio/`, `core/settings.ts` | `hud/Hud.tsx`, `audio/GameAudio.tsx` |
| Integration (shared) | `core/` except `settings.ts`, `world/CopanWorld.tsx`, `src/Game.tsx`, `src/App.tsx`, `src/main.tsx`, `package.json`, `docs/`, `CLAUDE.md` | |

Paths without `src/` are inside `src/fps/`.

If you need something in a file you don't own, prefer a way that stays in yours (below). If there is
none, make the smallest additive change, in its own commit, and name it in your hand-back.

- **New event:** declare it from your own file:
  `declare module "../core/events" { interface GameEvents { "weapon:charged": { level: number } } }`
- **New dependency:** say so in the hand-back; `package.json` is a shared file.

## Time and order

- `<Physics>` steps at a fixed 60 Hz. Before each step `core/GameLoop.tsx` runs `step(dt)` of every
  system in the order of `core/systems.ts`, only while the phase is `playing`.
- Every drawn frame it runs `frame(dt, alpha, camera)`, which computes interpolated positions.
- In components, use `useFrame(fn, FRAME.visuals)` to read `player.eye`, `enemy.renderPos` or `muzzle`.
  At the default priority you get last frame's value.
- Gameplay timers use `clock.time` (it stops while paused), never `performance.now()`.
- `reset()` must put a system back to the start of a run: dying and restarting doesn't reload the page.
  Rays see colliders only after a physics step, so look for the ground in `step`, not in `reset`.

Phases (`core/session.ts`): `title → playing ⇄ paused`, `playing → dead | won`, and `restart()` from any of them.

## Interfaces

### Weapons: `weapons/types.ts`
`WeaponDef` has the numbers (slot, interval, ammo pool) and `fire(shot)`. There is no reload. Aim from
`shot.origin` along `shot.dir`; draw from `shot.muzzle`. Ways to hurt things are in `core/combat.ts` and
`core/projectiles.ts`: `hitscan`, `spread`, `explode`, `spawnProjectile`. Switching is instant.
`weapons/live.ts` has the spin and heat of the weapon in hand. `shakeView(back, roll)` in `player/player.ts` shakes the view without moving the aim.

- **Finisher (F)**, `weapons/finisher.ts`: lunges at a staggered enemy within 4 m and kills it with `Damage.cause` `FINISHER` ("finisher").
  The player can't be hurt meanwhile. Events `finisher:target` (who F would hit now, for a prompt), `finisher:started`, `finisher:struck`, `melee:swing`.
- **Ammo tool (G)**, `weapons/tool.ts`: a wave that hurts and marks every enemy in front. In an `enemy:died` handler, `isMarked(enemy)`
  says whether it owes ammo. Kills by the wave itself have the cause `TOOL` ("tool"). Events `tool:charge`, `tool:used`, `tool:denied`, `enemy:marked`.
- **Mantle**, `player/mantle.ts`: in the air, pushing into a wall with a top up to `MOVE.mantleReach` above the soles. Event `player:mantle`.

### Viewmodels: `viewmodels/types.ts`
`ViewmodelDef` with the same id as the weapon: a component in camera space (metres, barrel to -z), the
muzzle position and the recoil. The rig adds bob, sway, kick and the draw motion, and draws the model over
the world so it can't clip into walls. Animate from `state`. Ordinary three.js materials work here.

### Enemies: `enemies/types.ts`
`EnemyDef` has the numbers and `think(enemy, dt)`, which sets `vel`, `yaw` and `setAction`. The manager
moves the capsule, applies gravity, knockback and separation, and handles damage, stagger and death.
States: `spawning → active ⇄ staggered → dying`. Hurt the player with `hurtPlayer(amount, from)` or an
enemy-owned projectile. `enemy.state === "staggered"` is the window for a finisher; `Damage.cause`
reaches `enemy:died`, so drops can depend on how it died.

### Creatures: `creatures/types.ts`
`CreatureDef` with the same kind: a component inside a group that is already at the enemy's feet and facing
its way (-z). Animate from `enemy.state`, `stateTime`, `action`, `actionTime`, `hurtAt`. Never write to it.
`createMonumentMaterial(texture)` is lit like the world, including flashes, and has a `flash` uniform for hits.
`buildPixelModel` paints pixel-art boxes at the world's density. Hit capsules come from `EnemyDef`
(`radius`, `height`): match them.

### Arenas and encounters: `arenas/types.ts`, `encounters/waves.ts`
An `ArenaDef` is the place: trigger box, barriers, spawn points, pickups. `WAVES[arena.id]` is the fight:
which kinds, how many, and optionally which spawn points. Walking into the trigger locks the arena, the
waves run, and clearing the last one opens it. When every arena is cleared the phase becomes `won`.
An arena without waves never triggers. Barriers and the map's edge stop bodies, not bullets.
The map is open and keeps Copán's original layout: no lane adds, moves or removes a building or a wall.
`arenas/places.ts` has every place of it (`PLACES`: objectives, spawns, pickups), the routes between them (`LINKS`)
and `placeAt`; `showTrail` in `ArenaVisuals.tsx` draws a route. Arenas are three of those places and have
no barriers. After changing any of it run `node scripts/check-arenas.mjs` (1 minute, no browser).
`node scripts/export-layout.mjs` writes the layout as data.

### Pickups: `pickups/pickups.ts`
`dropPickup(kind, amount, pos, life?)`. Arenas list theirs in `ArenaDef.pickups`; enemies can drop them.

### Lighting: `lighting/`
- `mood.ts`: time of day and haze. `LightingRig.tsx` applies it to the shared uniforms every frame.
- `lights.ts`: `flashLight` (fades out) and `addLight` (stays) put point lights on the voxel world. The
  best 8 near the camera are used. The world's shaders ignore three.js lights.
- `RenderPipeline.tsx`: draws background, world, then viewmodel. Nothing else renders. Post-processing goes here.

### Effects: `vfx/`
Listens to hits, deaths, tracers and explosions. Projectiles look as `PROJECTILE_LOOKS[kind]` says.

### HUD: `hud/`
Reads `useView` and `useSession`, and events for hit markers and damage direction. Text is in `hud/text.ts`; the
game's name is in `hud/brand.ts`. React draws a piece only when its number changes: anything that moves every
frame (sway, the sight, damage arcs, the boss bar, the objective marker, the clock) is written straight to its
element from the one tick in `hud/state.ts`.

- **HUD lab:** add `?hud` to the address for a panel that triggers every state without playing
  (`?hud=survival,hurt,kill&bg=target&hold` starts with scenes applied, over the concept image, held still).
- **Survival mode:** the HUD reads `useSurvival` (`encounters/survival.ts`) for the wave, objective, eclipse,
  camping and powers, takes the time survived from `clock.time`, and builds the death screen around `result`
  against `best`.
- **Mouse capture refused:** emit `mouse:refused` from input; until then `hud/mouse.ts` detects it by itself.
- **Boss bar:** any live enemy whose kind is in `hud/bosses.ts` gets one, from `health / def.maxHealth`.

### Audio: `audio/`

`GameAudio.tsx` turns events into sound names, `mixer.ts` plays them, `music.ts` follows the fight.

**Sound effects plug in at `audio/sfx/index.ts`**, one entry per name. Nothing else needs to change:

```ts
import a from "./jaguar-fire-1.ogg";
export const SFX: SoundRegistry = { "jaguar.fire": { files: [a, b, c, d], db: -2 } };
```

- `audio/types.ts` has every option: level, bus, priority, copies at once, reach in metres, loop.
- A name with no entry, or whose file fails to load, plays the synthesized version in `sounds.ts`. Names that
  have neither are silent, so optional ones can be left out.
- Files are downloaded on page load and decoded on the first click. Any sample rate and format the browser decodes.
  Mono for anything with a position (the engine pans it and adds distance).
- Level: the engine doesn't normalize. The `db` column in `sounds.ts` (loudest 50 ms) is the balance to match:
  weapons -7 to -13, explosions -9, enemy tells and deaths -14 to -16, hits -18, footsteps -31. Leave peaks under -0.5 dB.
- Buses: weapons and player go straight to the limiter; enemies and world are compressed together and dip under
  gunfire, like the music. Limits: 48 voices in all, 16 for enemies, 12 for the world; the least important gives way.

Names the game asks for (`<weapon>` = jaguar, serpiente, eclipse; `<kind>` = enemy kind):

| Name | When |
| --- | --- |
| `<weapon>.fire`, `.switch`, `dry` | every shot, switching, empty |
| `<weapon>.start`, `<weapon>.stop` | first shot of a burst, 0.22 s after the last (optional) |
| `<kind>.spawn`, `.alert`, `.idle`, `.windup`, `.attack`, `.hurt`, `.stagger`, `.death` | `.alert` = done arriving; `.attack.<attack>` wins over `.attack` if it exists |
| `<kind>.impact` | a shot lands on it, at that place, along with `hit.enemy` (optional) |
| `hit.enemy`, `hit.kill`, `hit.weak`, `hit.world`, `explosion` | the first three are feedback in the player's ears, not in the world |
| `melee.swing`, `finisher.start`, `finisher.hit`, `tool.use`, `tool.ready` | |
| `player.step`, `.jump`, `.airjump`, `.land`, `.mantle`, `.hurt`, `.armor`, `.death`, `.heart` | `.armor` = a hit the armor took; `.heart` = one beat at low health |
| `pickup.health`, `.armor`, `.ammo`, `.weapon` | |
| `arena.lock`, `arena.wave`, `arena.clear`, `victory`, `ui.move`, `ui.press` | |
| `player.step.<surface>`, `hit.<surface>` | stone, earth, grass, wood (`surface.ts`); without a file, `player.step` and `hit.world` |
| `ambient.night` | `loop: true`, all the time while playing (optional) |

Anything else from code: `playSound(name, { distance, pan, volume, duck })` in `live.ts` returns a voice that can
`move` and `stop`. A place that sounds all the time: `addEmitter({ sound, pos })`; the nearest three are heard.

Events other lanes emit for the HUD and the sound are declared in `hud/events.ts`.

**Music** is written as text patterns in `score.ts` and rendered by a worker: one track per arena (`plaza`,
`ballcourt`, `acropolis`; any other id gets `plaza`), each with five stems. `music.ts` fades them by fight level:
0 calm, 1 locked, 2 fighting, 3 last wave, a crowd of 10, a caldera or a boss. Each track is made before its
fight because it takes seconds; only one is kept in memory.

## Collision groups: `core/physics.ts`
Use `SHOT_FILTER`, `WORLD_FILTER` and `MOVE_FILTER` for queries. CopánQuest's colliders belong to every
group, so "only enemies" can't be a filter: look the collider up instead, as `hitscan` does.

## Testing
`npm run dev` or `?debug` gives `window.fps`: `teleport(x, y, z, yaw)`, `spawnEnemy(kind, x, y, z)`,
`spawnProjectile`, `hurt`, `giveWeapon`, `switchWeapon`, `giveAmmo`, `mood`, `player`, `enemies`, `view()`,
`phase()`. F3 opens the performance panel and the collider view.

## Not built yet
Enemy drops, checkpoints (dying restarts the run), flyers
(supported by the manager, no example), pathfinding (the placeholder walks straight and can get stuck),
ladders (drawn by CopánQuest, not mounted or climbable), a minimap, and touch controls.
