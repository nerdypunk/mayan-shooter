# Mayan Shooter (working title)

Browser first-person shooter in the spirit of 2016-era arena shooters, set on the layout of the Maya
city of Copán, Honduras. Desktop first (keyboard and mouse). Player-facing text in Spanish first
(Honduran *vos*), English at the same time. Names, models, sounds and interface are original;
creatures and combat structures are fiction, not history.

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing anything in `src/fps/`.

## Commands

Node 24. `npm install` first.

- `npm run dev`: dev server. `npm run typecheck`: type check. `npm run build`: typecheck + production
  build in `dist/`.
- `npm run preview`: serves `dist/`.
- `npm run heightmap`: regenerates `public/terrain/`. `npm run icons`: regenerates `public/icons/`.
- `window.fps` (the console/playtest tools) is on in `npm run dev` or with `?debug` in the URL.

Run `npm run typecheck` before handing back a change.

## Never touch CopánQuest

- **There is no deployment.** CopánQuest's Worker, domain, R2 bucket, wrangler config and deploy
  scripts were left out on purpose, so nothing here can touch the live CopánQuest. Don't add them
  back, don't run `cf` or `wrangler` from this project, and don't copy configuration from the
  `copanquest` repository. If this game gets hosted it needs its own new Worker name, domain and
  storage, with the owner's go-ahead.
- Don't edit, push to or run commands in a CopánQuest checkout from this project.
- Never commit CopánQuest's MP3s or sound effects (Ovani Sound: no redistribution). Sounds here are
  synthesized in `src/fps/audio/`.

## The world

- `src/world/siteData.ts` is the site layout: metres, x = east, z = south, y = 0 is the plaza floor,
  origin = Stela C. Positions come from OpenStreetMap. Keep Copán recognizable.
- Visuals are voxels (0.5 m), physics uses separate smooth colliders. A `BLOCKS` entry with
  `collider: true` gets both, which is the easy way to add cover. Each staircase has one invisible
  ramp.
- Ruins with an eroded top share one erosion function between voxels and collider
  (`src/world/ruinCollider.ts`, `src/voxel/voxelWorld.ts`): change it in one place only.
- Built voxels are cached in IndexedDB in production builds. Changes to `siteData.ts` invalidate the
  cache by themselves; changes to generation code (`decorate.ts`, `village.ts`, `mesher.ts`) need a
  bump of `VOXEL_CODE_VERSION` in `src/voxel/voxelStream.ts`.
- World materials share the uniforms in `src/voxel/material.ts` and ignore three.js lights: light
  the world through `src/fps/lighting/lights.ts`.
- Keep draw calls low; check the F3 panel before and after anything that adds geometry. Trees are
  the costliest voxels.

## Left over from CopánQuest

Not mounted and not to build on: `src/npc/`, `src/vehicle/`, `src/room/`, `src/poi/`, `src/audio/`,
`src/dev/` except `directorCam.ts`, `src/player/` except `playerState.ts`, most of `src/ui/`, and
`src/game/` except `time.ts`, `layers.tsx`, `torches.ts` and `gameData.ts`.
