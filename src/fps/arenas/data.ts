// The places where a fight can be staged (encounters/waves.ts). The map is open: nothing closes.
// `barriers` still works, for a fight that should lock the player in.
import { PLACES } from "./places";
import type { ArenaDef, Box } from "./types";

const arena = (id: string, trigger: Box): ArenaDef => {
  const { name, spawns, pickups } = PLACES.find((p) => p.id === id)!;
  return { id, name, trigger, barriers: [], spawns, pickups };
};

export const ARENAS: ArenaDef[] = [
  arena("great-plaza", [-49, -2, -37, 50, 30, 84]),
  arena("ballcourt", [-8, -2, 120.5, 77.5, 30, 187]),
  arena("acropolis", [50, 10, 247.5, 138, 45, 312]),
];

/** Practice targets near the start: they fall, and stand up again. */
export const PRACTICE_TARGETS: [number, number, number][] = [
  [-43, 6, 68],
  [-34, 6, 64.5],
  [-27, 6, 68],
];
