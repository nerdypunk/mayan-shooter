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

## Where things are

Paths without `src/` are inside `src/fps/`.

| Folder | What is in it |
| --- | --- |
| `player/` | Input, movement, mantle, the player capsule and camera (`tuning.ts` has the movement numbers) |
| `weapons/` | Jaguar, Serpiente and Eclipse (`registry.ts`), the finisher (F), the ammo tool (G) |
| `enemies/` | One file per kind plus the manager, nav, senses, drops and the director |
| `creatures/` | How each kind is drawn: one `CreatureDef` per kind |
| `viewmodels/` | The weapon models in camera space |
| `encounters/` | The endless run: survival state, objectives, roster, spawner, supplies, score |
| `arenas/` | Places and routes of the open map (`places.ts`), spawn points, arena visuals |
| `pickups/` | Pickups and the powers they give |
| `lighting/`, `vfx/` | Eclipse mood, lights, render pipeline, effects |
| `hud/` | HUD, menus, crosshair, the HUD lab (`lab/`), text in `text.ts`, game name in `brand.ts` |
| `audio/` | Music, sound effects (`sfx/`) and their studio, mixer |
| `world/` | Copán rendered for the game (`CopanWorld.tsx`, `court/`) |
| `core/` | Loop, session, events, physics filters, combat, projectiles, settings, devtools, autopilot |
| `src/crash-screen/` | The screen for when the game dies, doesn't load or has no WebGL |
| `src/world/`, `src/voxel/` | Site layout and voxel generation from CopánQuest |

- **New event:** declare it from your own file:
  `declare module "../core/events" { interface GameEvents { "weapon:charged": { level: number } } }`

## When it breaks

`vite.config.ts` writes `src/crash-screen/` and its font into `index.html`, so the screen needs no other file, no
React and no canvas; it imports nothing. `src/crash.ts` decides when a failure is fatal: call `reportFatal(what, error)`
from there. The details a player can copy carry the build's commit; anything the game adds to them is a line in
`core/crashFacts.ts`. Nothing is sent anywhere.

## Time and order

- `<Physics>` steps at a fixed 60 Hz. Before each step `core/GameLoop.tsx` runs `step(dt)` of every
  system in the order of `core/systems.ts`, only while the phase is `playing`.
- Every drawn frame it runs `frame(dt, alpha, camera)`, which computes interpolated positions.
- In components, use `useFrame(fn, FRAME.visuals)` to read `player.eye`, `enemy.renderPos` or `muzzle`.
  At the default priority you get last frame's value.
- Speed measured from `renderPos` or `renderYaw` needs `clock.drawn`, which moves every drawn frame; `clock.time` only moves each step.
- Gameplay timers use `clock.time` (it stops while paused), never `performance.now()`.
- `reset()` must put a system back to the start of a run: dying and restarting doesn't reload the page.
  Rays see colliders only after a physics step, so look for the ground in `step`, not in `reset`.

Phases (`core/session.ts`): `title → playing ⇄ paused`, `playing → dead`. The endless run only ends in
death; `won` is still in the type but nothing sets it. `restart()` works from any of them.

## Interfaces

### Weapons: `weapons/types.ts`
`WeaponDef` has the numbers (slot, interval, ammo pool) and `fire(shot)`. There is no reload. Aim from
`shot.origin` along `shot.dir`; draw from `shot.muzzle`. Ways to hurt things are in `core/combat.ts` and
`core/projectiles.ts`: `hitscan`, `spread`, `explode`, `spawnProjectile`. Switching is instant.
`weapons/live.ts` has the spin and heat of the weapon in hand. `shakeView(back, roll)` in `player/shake.ts` is the weapon's own kick of the view.

- **Finisher (F)**, `weapons/finisher.ts`: lunges at a staggered enemy within 4 m and kills it with `Damage.cause` `FINISHER` ("finisher").
  The player can't be hurt meanwhile. Events `finisher:target` (who F would hit now, for a prompt), `finisher:started`, `finisher:struck`, `melee:swing`.
- **Ammo tool (G)**, `weapons/tool.ts`: a wave that hurts and marks every enemy in front. In an `enemy:died` handler, `isMarked(enemy)`
  says whether it owes ammo. Kills by the wave itself have the cause `TOOL` ("tool"). Events `tool:charge`, `tool:used`, `tool:denied`, `enemy:marked`.
- **Rocket jump**, `player/blast.ts` (its numbers) and `MOVE.throw*`: a player's shot whose `splash` has `throws` bursts close to them and adds speed
  away from it. While `player.thrown`, keys bend the flight instead of stopping it. It costs health through `hurtSelf`, never the last point, and emits
  `player:thrown` (cause "self"), not `player:hurt`. Check with `node scripts/check-rocket-jump.mjs throws|random|places`.
- **Mantle**, `player/mantle.ts`: in the air, pushing into a wall with a top up to `MOVE.mantleReach` above the soles. Event `player:mantle`.

### Viewmodels: `viewmodels/types.ts`
`ViewmodelDef` with the same id as the weapon: a component in camera space (metres, barrel to -z), the
muzzle position and the recoil. The rig adds bob, sway, kick and the draw motion, and draws the model over
the world so it can't clip into walls. Animate from `state`. Ordinary three.js materials work here.

### Enemies: `enemies/types.ts`
`EnemyDef` has the numbers and `think(enemy, dt)`, which sets `vel`, `yaw` and `setAction`. The manager
moves the capsule, applies gravity, knockback and separation, and handles damage, stagger and death.
`heft` gives a kind inertia (speed and turns build up, no jinking or fleeing): the skeletons have it.
States: `spawning → active ⇄ staggered → dying`. Hurt the player with `hurtPlayer(amount, from)` or an
enemy-owned projectile; `from` is the side they will feel it from, and a third argument `true` says it is one tick of
something that burns, which gets one soft effect instead of a jolt each time. `enemy.state === "staggered"` is the window for a finisher; `Damage.cause`
reaches `enemy:died`, so drops can depend on how it died.

`enemies/squad.ts` makes them a pack: each gets a side of the player to come from, and the whole pack pushes (player hurt
or out of ammo) or breaks and regroups (half of it fell at once). `chase`, `keepRange`, `breakAway` and `claimAttack`
follow it by themselves; `memory.nextAt` (ready again) and `memory.side` (which way round) are read by it.
`node scripts/survival-sim.mjs groups` measures how well packs surround.

### Creatures: `creatures/types.ts`
Kinds listed in `profiles` (`creatures/index.ts`) are drawn together by `Swarm` (`Creature.tsx`), in one draw call per
shape of piece (`pile.ts`): adding one needs no component. One rig poses all of a kind, one after another, so a sculpt
can't remember anything between frames; what each creature remembers is in `body.ts`. A sculpt that makes several
bodies says how many in `bodies`. Only what is on screen is posed, and less often from 14 m on. Small pieces shrink
away with distance and round ones get plainer, by their size on screen (`rig.ts`). Anything else needs its own look:
`CreatureDef` with the same kind: a component inside a group that is already at the enemy's feet and facing
its way (-z). Animate from `enemy.state`, `stateTime`, `action`, `actionTime`, `hurtAt`. Never write to it.
`createMonumentMaterial(texture)` is lit like the world, including flashes, and has a `flash` uniform for hits.
`buildPixelModel` paints pixel-art boxes at the world's density. Hit capsules come from `EnemyDef`
(`radius`, `height`): match them.

A sculpt (`rig.ts`) only poses its joints. `body.ts` then adds the weight: joints lag and swing back, the trunk leans,
feet stay where they step, and `rig.strike` throws the part a shot hit. Feet are found by themselves: joints that reach
the ground and swing when `run` is 1. `t` restarts with each state; use `life` for what never stops. `skin.ts` rounds
each box along its longest side; pale warm colours are bone, and small loose bones get a point.

### Places and the survival run: `arenas/places.ts`, `encounters/`
The map is open and keeps Copán's original layout: no building or wall is added, moved or removed, and
`src/world/siteData.ts` does not change. `arenas/places.ts` has every place of it (`PLACES`: objectives,
spawns, pickups), the routes between them (`LINKS`) and `placeAt`; `showTrail` in `ArenaVisuals.tsx` draws
a route. After changing any of it run `node scripts/check-arenas.mjs` and `node scripts/check-objectives.mjs`
(no browser). `node scripts/export-layout.mjs` writes the layout as data.

The run is endless (`encounters/encounters.ts`): waves keep coming until the player falls, and the time
survived (`clock.time`) is the score. Two clocks push the player on. The night closes (`eclipse`) from the
moment an objective (a sun) is taken until the next one is: more creatures, more of them attacking, fewer
supplies. Staying in one spot (`camping`) brings mortars and stalkers and dries up what the dead leave.
Objectives come from `encounters/objectives.ts`; the wave roster and themes are in `encounters/roster.ts`,
and the boss is the Coloso (from wave 4, every five waves). The run's state is `useSurvival` in
`encounters/survival.ts`, which the HUD, music and sky read; the best run is kept in `localStorage`. XP and
kill chains are in `encounters/score.ts`.

**Missions** (`encounters/missions.ts`): from wave 2 on, most waves bring one short optional mission near the player:
hunt a marked beast, hold a brazier, break three totems, break a ritual. `mission` is the live one (changed in place),
`useMission` what the HUD line (`hud/MissionLine.tsx`) draws, `mission:*` the events; `encounters/MissionVisuals.tsx` and
`missionModels.ts` draw it. With `?debug`, `window.missions.start("hunt" | "brazier" | "totems" | "ritual")` starts one.
A mission gives a creature its own behaviour by swapping its `def`, keeping the kind, so looks and sounds stay. After
changing any of it run `node scripts/check-missions.mjs` (no browser).

### Pickups: `pickups/pickups.ts`, `pickups/powers.ts`
`dropPickup(kind, amount, pos, life?)`. Places list theirs in `PLACES`; enemies can drop them. An objective
can pay with a power (`powers.ts`): it lasts until `ActivePower.until` and is listed in `useSurvival`.

### Being hurt: `player/shake.ts`, `lighting/hurt.ts`
`shake.ts` is the only thing that shakes the view: `jolt` (a blow, away from its side), `rumble` (explosions, the
Coloso's `enemy:step`) and `shakeView` (weapons), all under `VIEW_CAP` and the "Camera shake" setting. It turns the
picture, never `player.yaw`, `pitch` or `forward`; `aimAt` is where the aim lands on the turned picture, and the HUD's
`Pinned` puts the crosshair there. The gun reads `gunJolt`. `hurt.ts` paints the blood, the burning and the low-health
edges over the finished frame. `bearing(pos)` in `player.ts` gives the side of anything. After changing any of it, or a
way of hurting the player, run `node scripts/check-hurt.mjs`.

### Lighting: `lighting/`
- `mood.ts`: time of day and haze. `LightingRig.tsx` applies it to the shared uniforms every frame.
- `lights.ts`: `flashLight` (fades out) and `addLight` (stays) put point lights on the voxel world. The
  best 8 near the camera are used. The world's shaders ignore three.js lights.
- `Fires.tsx`: the braziers and torches and the light they give; `flames.ts` draws their flames, smoke and embers.
- `RenderPipeline.tsx`: draws background, world, then viewmodel. Nothing else renders. Post-processing goes here.

### Effects: `vfx/`
Listens to hits, deaths, tracers and explosions. `specks.ts` draws small burning crumbs, soft and in one draw call.

`vfx/gore/` is what a death leaves. Creatures stop being drawn when they die; `creatures/remains.ts` keeps their last
pose and `bodies.ts` cuts it into parts with real physics bodies, whose joints hold or tear by `Damage.cause`: the shotgun
up close, the launcher, the finisher and the machine gun each break a body their own way. Kinds in `DRY` (`bodies.ts`) are
only bones: a new skeleton needs its line there. `scraps.ts` is loose meat and bone, `spray.ts` blood in the air, `stains.ts`
blood on surfaces. All of them are rings with a fixed size: when one is full, the oldest piece goes.

Projectiles look as `PROJECTILE_LOOKS[kind]` says.

### HUD: `hud/`
Reads `useView` and `useSession`, and events for hit markers. Text is in `hud/text.ts`; the
game's name is in `hud/brand.ts`. React draws a piece only when its number changes: anything that moves every
frame (sway, the sight, the boss bar, the objective marker, the clock) is written straight to its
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
  have neither are silent, so optional ones can be left out. Guns, explosions and bullet hits are real recordings
  with no synthesized version.
- Files are downloaded on page load and decoded on the first click. Any sample rate and format the browser decodes.
  Mono for anything with a position (the engine pans it and adds distance).
- Level: the engine doesn't normalize. `LEVELS` in `sfx/studio/guns.py` and the `db` column in `sounds.ts` (loudest 50 ms) are the
  balance to match: weapons -5 to -12, explosions -8, enemy tells and deaths -14 to -16, hits -18, footsteps -31. Leave peaks under -0.5 dB.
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
| `hit.ricochet` | now and then, when a bullet skims stone (`rounds.ts`) |
| `bullet.whiz` | an enemy's fast shot goes past the player's head without hitting; the file passes 70 ms in |
| `shell.hull.<floor>`, `shell.brass.<floor>` | the shotgun's and the machine gun's empty shells land; stone or earth |
| `melee.swing`, `finisher.start`, `finisher.hit`, `tool.use`, `tool.ready` | |
| `player.step`, `.jump`, `.airjump`, `.land`, `.mantle`, `.hurt`, `.armor`, `.blow`, `.death`, `.heart` | `.armor` = a hit the armor took; `.blow` = under either, for the heavy ones; `.heart` = one beat at low health |
| `pickup.health`, `.armor`, `.ammo`, `.weapon` | |
| `arena.lock`, `arena.wave`, `arena.clear`, `victory`, `ui.move`, `ui.press` | |
| `player.step.<surface>`, `hit.<surface>` | stone, earth, grass, wood (`surface.ts`); without a file, `player.step` and `hit.world` |
| `ambient.thunder` | 1 to 4 s after a flash of lightning |
| `ambient.night` | `loop: true`, all the time while playing (optional) |

Anything else from code: `playSound(name, { distance, pan, volume, duck })` in `live.ts` returns a voice that can
`move` and `stop`. A place that sounds all the time: `addEmitter({ sound, pos })`; the nearest three are heard.

Events other lanes emit for the HUD and the sound are declared in `hud/events.ts`.

**Music** is four recorded songs in `audio/record/stems/`, played with recordings of real instruments: three turn
by wave and Coloso has its own. Each is three stems in step with each other (pulse: drums and bass, amp: guitars,
ritual: brass, strings and voices), plus one quiet bed for the whole game. `score.ts` has the gain of each stem at
four levels, `music.ts` fades them with the fight and keeps one decoded song in memory. There is no generated
music, not even as a fallback. How to change or print a song: `audio/record/README.md`.

## Collision groups: `core/physics.ts`
Use `SHOT_FILTER`, `WORLD_FILTER` and `MOVE_FILTER` for queries. CopánQuest's colliders belong to every
group, so "only enemies" can't be a filter: look the collider up instead, as `hitscan` does.

## Testing
`npm run dev` or `?debug` gives `window.fps`: `teleport(x, y, z, yaw)`, `spawnEnemy(kind, x, y, z)`,
`spawnProjectile`, `hurt`, `giveWeapon`, `switchWeapon`, `giveAmmo`, `mood`, `player`, `enemies`, `view()`,
`phase()`. F3 opens the performance panel and the collider view. `?demo` lets the game play itself
(Enter takes over), and `?hud` opens the HUD lab.

- `npm run playtest` (after `npm run build`, with Chrome) plays the built game through `window.fps`.
- `node scripts/check-arenas.mjs`: places reachable, spawns, objectives and pickups usable.
- `node scripts/check-hurt.mjs`: every kind of hit comes from the right side, and the view shakes without moving the aim.
- `node scripts/check-objectives.mjs`: every objective reachable from the start.
- `node scripts/survival-sim.mjs routes|runs|check`: scripted bots play the run on the real colliders;
  everything random comes from the seed, so a run repeats.
- `node scripts/profile-enemies.mjs` (after `npm run build`, with Chrome): draw calls, triangles and main-thread
  milliseconds with 0 to 40 enemies. Same seed and clock every time, so two builds can be compared, pictures too (`--shots`).
- `node scripts/export-layout.mjs`: writes Copán's layout and the game's places as data.

## Not built yet
Checkpoints (dying restarts the run), climbable ladders (drawn by CopánQuest), a minimap, and touch
controls.
