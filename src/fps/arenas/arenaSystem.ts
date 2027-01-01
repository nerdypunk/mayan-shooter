// Arena locks: builds the barrier colliders, opens the way on, and places the pickups.
import { create } from "zustand";
import { Vector3 } from "three";
import type { Collider } from "@dimforge/rapier3d-compat";
import { emit, on } from "../core/events";
import { BARRIER_GROUPS, groundY } from "../core/physics";
import { phys, type System } from "../core/system";
import { dropPickup } from "../pickups/pickups";
import { ARENAS } from "./data";
import type { Box } from "./types";

interface ArenaState {
  /** The locked arena, or null. */
  locked: string | null;
  cleared: string[];
}
export const useArenaLock = create<ArenaState>(() => ({ locked: null, cleared: [] }));

/** The arena to go to (or fight in) now; undefined once all are cleared. */
export const nextArena = (s: ArenaState) => ARENAS.find((a) => !s.cleared.includes(a.id));

/** Everything that is closed right now. */
export const closedBoxes = (s: ArenaState): Box[] =>
  ARENAS.flatMap((a) => [...(s.locked === a.id ? a.barriers : []), ...(s.cleared.includes(a.id) ? [] : a.exits)]);

const colliders = new Map<Box, Collider>();
function apply() {
  const now = closedBoxes(useArenaLock.getState());
  for (const [box, c] of colliders) c.setEnabled(now.includes(box));
}

export function lockArena(id: string) {
  useArenaLock.setState({ locked: id });
  apply();
  emit("arena:locked", { arena: id });
}
export function unlockArena() {
  useArenaLock.setState({ locked: null });
  apply();
}
on("arena:cleared", ({ arena }) => {
  useArenaLock.setState((s) => ({ cleared: [...s.cleared, arena] }));
  apply();
});

let placed = false;
export const arenaSystem: System = {
  attach() {
    const { world, rapier } = phys;
    for (const box of ARENAS.flatMap((a) => [...a.barriers, ...a.exits])) {
      const [x0, y0, z0, x1, y1, z1] = box;
      colliders.set(
        box,
        world.createCollider(
          rapier.ColliderDesc.cuboid((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2)
            .setTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
            .setCollisionGroups(BARRIER_GROUPS),
        ),
      );
    }
    apply();
  },
  detach() {
    for (const c of colliders.values()) phys.world.removeCollider(c, false);
    colliders.clear();
  },
  reset() {
    useArenaLock.setState({ cleared: [] });
    unlockArena();
    placed = false;
  },
  step() {
    // Not in reset: finding the ground needs the physics to have stepped once (GameLoop's warm-up).
    if (placed) return;
    placed = true;
    for (const a of ARENAS)
      for (const p of a.pickups) {
        const [x, y, z] = p.at;
        dropPickup(p.kind, p.amount, new Vector3(x, groundY(x, z, y) ?? y, z));
      }
  },
};
