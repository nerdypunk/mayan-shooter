# Copán FPS (working name)

A browser first-person shooter in the voxel Copán of CopánQuest. Plays like a fast arena shooter,
looks retro-modern. Desktop first (keyboard and mouse). Player-facing text in Spanish first
(Honduran *vos*), English at the same time. Names, models, sounds and interface are original.

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing anything in `src/fps/`.

## Commands

- `npm run dev`: dev server. `npm run typecheck`. `npm run build`: typecheck + build in `dist/`.
- `npm run preview`: serve `dist/`.
- `npm run heightmap`: regenerate `public/terrain/`. `npm run icons`: regenerate the icons.

Node 24.

## Deploying

**There is no deployment.** CopánQuest's Worker, domain, R2 bucket and deploy scripts were removed
so nothing here can touch the live CopánQuest. Don't copy them back. If this game gets hosted, it
needs its own new Worker name, domain and storage, and the owner's go-ahead.

Never commit CopánQuest's MP3s (`public/audio/`, Ovani Sound: no redistribution). Sounds are
synthesized in `src/fps/audio/`.

## The world

- `src/world/siteData.ts` is the site layout: metres, x = east, z = south, y = 0 is the plaza floor,
  origin = Stela C. Positions come from OpenStreetMap. Keep Copán recognizable.
- Visuals are voxels (0.5 m), physics uses separate smooth colliders. A `BLOCKS` entry with
  `collider: true` gets both, which is the easy way to add cover. Each staircase has one invisible ramp.
- Ruins with an eroded top share one erosion function between voxels and collider
  (`src/world/ruinCollider.ts`, `voxelWorld.ts`): change it in one place only.
- Built voxels are cached in IndexedDB in production builds. Changes to `siteData.ts` invalidate the
  cache by themselves; changes to generation code (`decorate.ts`, `village.ts`, `mesher.ts`) need a
  bump of `VOXEL_CODE_VERSION` in `voxelStream.ts`.
- World materials are custom shaders that share the uniforms in `src/voxel/material.ts`. They ignore
  three.js lights: light the world through `src/fps/lighting/lights.ts`.
- Keep draw calls low; check F3 before and after anything that adds geometry. Trees are the costliest voxels.

## Left over from CopánQuest

Not mounted, kept only until someone decides to delete them: `src/npc/`, `src/vehicle/`, `src/room/`,
`src/poi/`, `src/dev/` except `directorCam.ts`, `src/audio/`, `src/player/` except `playerState.ts`, most of `src/ui/`, and
`src/game/` except `time.ts`, `layers.tsx`, `torches.ts` and `gameData.ts`. Don't build on them.
