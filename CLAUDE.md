# Mayan Shooter (working title)

Browser first-person survival shooter set in the Maya city of Copán, Honduras, on the night of the
eclipse. Waves of Xibalba creatures never end; the time survived is the score. Desktop first
(keyboard and mouse). Player-facing text in Spanish first (Honduran *vos*), English at the same
time. Names, models, sounds and interface are original; creatures and combat structures are fiction,
not history.

The owner's taste: dark, violent, realistic — no toy look, no bright candy colours, no cubes, no
bells, no decoration-heavy UI. Fewer but smarter enemies. Nothing copied from Doom.

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing anything in `src/fps/`.

## Commands

Node 24. `npm install` first.

- `npm run dev`: dev server. `npm run typecheck`: type check. `npm run build`: typecheck + production
  build in `dist/`. `npm run preview`: serves `dist/`.
- `?demo` makes the game play itself. `?debug` (or dev) turns on `window.fps`; `?hud` the HUD lab.
- `npm run playtest`: needs `npm run build` and Chrome; plays through `window.fps`.
- No browser: `node scripts/survival-sim.mjs routes|runs|check`, `node scripts/check-arenas.mjs`,
  `node scripts/check-objectives.mjs`, `node scripts/check-missions.mjs`, `node scripts/check-hurt.mjs`,
  `node scripts/check-rocket-jump.mjs`, `node scripts/export-layout.mjs`.
- `npm run heightmap` regenerates `public/terrain/`. `npm run icons` regenerates `public/icons/`.

Run `npm run typecheck` and `npm run build` before handing back a change; after touching places,
routes or objectives run `node scripts/check-arenas.mjs` and `node scripts/check-objectives.mjs`.

## Git and publishing

- Work on your own branch. Never push or force-push `main`, `integration`, `gh-pages` or
  `tester-demo`, and never rewrite history.
- The published game is the `gh-pages` branch (a built copy of `dist/` with `.nojekyll`). Only the
  owner publishes it, by hand. Don't add deploy workflows.

## Never touch CopánQuest

- Nothing here may deploy to or configure CopánQuest's live site (its Worker, domain, R2 bucket or
  wrangler config). Don't bring them back, don't run `cf` or `wrangler` from this project, and don't
  copy configuration from the `copanquest` repository.
- Don't edit, push to or run commands in a CopánQuest checkout from this project.
- Never commit CopánQuest's music or sound effects (Ovani Sound: no redistribution). The game's
  sounds are its own, in `src/fps/audio/`; the guns and bullets are cut from CC0 recordings and the songs are
  played with CC0 and CC BY 4.0 ones (THIRD_PARTY_NOTICES.md). Any new recording must be allowed in a game that
  is sold, and be listed there.

## The world

- The map keeps Copán's original layout: don't add, move or remove a building or a wall.
  `src/world/siteData.ts` does not change. Places, routes, spawns and objectives live in
  `src/fps/arenas/places.ts`.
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
- Keep draw calls low; check the F3 panel before and after anything that adds geometry.
