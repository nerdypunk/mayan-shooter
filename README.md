# Copán FPS

Working name. A fast first-person shooter in the Maya city of Copán, Honduras, in the browser.
It started from the voxel world of [CopánQuest](https://github.com/SaintMikeNode/copanquest),
commit `a0b20ad5f2bebc30a3f3b165f67fcec90d288ab4`.

The game is a skeleton: one placeholder weapon, one placeholder enemy, one arena.

```bash
npm install
npm run dev        # add ?debug to a production build for the same dev tools
npm run build      # typecheck + production build in dist/
npm run preview    # serve dist/
```

Needs Node 24, and a desktop browser with keyboard and mouse.

| | |
| --- | --- |
| Move | W A S D / arrows |
| Look | Mouse |
| Fire | Left click |
| Jump, and again in the air | Space |
| Sprint | Shift (no stamina) |
| Weapons | 1–9 or mouse wheel |
| Pause | Esc |
| Debug panel | F3 |

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the code is split, the interfaces, and who owns which files.
- [CLAUDE.md](CLAUDE.md): rules for working here.
- [docs/copanquest-readme.md](docs/copanquest-readme.md): CopánQuest's README, kept for its sources and credits.

## Licence

MIT ([LICENSE](LICENSE)). Third-party material keeps its own licence: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
All sounds are synthesized in the browser; no CopánQuest audio is used.
