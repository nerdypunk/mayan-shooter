// Arena locks: builds the barrier colliders and places the pickups.
import { create } from "zustand";
import { Vector3 } from "three";
import type { Collider } from "@dimforge/rapier3d-compat";
import { emit } from "../core/events";
import { BARRIER_GROUPS, groundY } from "../core/physics";
import { phys, type System } from "../core/system";
import { dropPickup } from "../pickups/pickups";
import { ARENAS } from "./data";
import { PLACES } from "./places";

/** The locked arena, or null. */
export const useArenaLock = create<{ locked: string | null }>(() => ({ locked: null }));

const colliders = new Map<string, Collider[]>();

export function lockArena(id: string) {
  useArenaLock.setState({ locked: id });
  colliders.get(id)?.forEach((c) => c.setEnabled(true));
  emit("arena:locked", { arena: id });
}
export function unlockArena() {
  useArenaLock.setState({ locked: null });
  for (const list of colliders.values()) list.forEach((c) => c.setEnabled(false));
}

let placed = false;
export const arenaSystem: System = {
  attach() {
    const { world, rapier } = phys;
    for (const a of ARENAS)
      colliders.set(
        a.id,
        a.barriers.map(([x0, y0, z0, x1, y1, z1]) =>
          world.createCollider(
            rapier.ColliderDesc.cuboid((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2)
              .setTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
              .setCollisionGroups(BARRIER_GROUPS)
              .setEnabled(false),
          ),
        ),
      );
  },
  detach() {
    for (const list of colliders.values()) list.forEach((c) => phys.world.removeCollider(c, false));
    colliders.clear();
  },
  reset() {
    unlockArena();
    placed = false;
  },
  step() {
    // Not in reset: finding the ground needs the physics to have stepped once (GameLoop's warm-up).
    if (placed) return;
    placed = true;
    for (const place of PLACES)
      for (const p of place.pickups) {
        const [x, y, z] = p.at;
        dropPickup(p.kind, p.amount, new Vector3(x, groundY(x, z, y) ?? y, z));
      }
  },
};
