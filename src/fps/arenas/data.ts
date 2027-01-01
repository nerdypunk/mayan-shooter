// The arenas, on the real Copán layout (src/world/siteData.ts: x = east, z = south, origin = Stela C).
import type { ArenaDef } from "./types";

export const ARENAS: ArenaDef[] = [
  {
    id: "great-plaza",
    name: { es: "Gran Plaza", en: "Great Plaza" },
    trigger: [-51, -2, -27, 43, 12, 47],
    barriers: [
      [-55, -2, -31, 47, 26, -30],
      [-55, -2, 58, 47, 26, 59],
      [-55, -2, -30, -54, 26, 58],
      [46, -2, -30, 47, 26, 58],
    ],
    spawns: [
      { id: "nw", at: [-34, 6, -12], type: "ground" },
      { id: "n", at: [8, 6, -14], type: "ground" },
      { id: "ne", at: [34, 6, -8], type: "ground" },
      { id: "e", at: [36, 6, 30], type: "ground" },
      { id: "w", at: [-38, 6, 18], type: "ground" },
      { id: "c", at: [6, 6, 24], type: "ground" },
    ],
    pickups: [
      { kind: "health", amount: 25, at: [-30, 6, 4] },
      { kind: "health", amount: 25, at: [30, 6, 14] },
      { kind: "armor", amount: 25, at: [0, 6, -12] },
      { kind: "ammo", amount: 0.25, at: [14, 6, 38] },
      { kind: "ammo", amount: 0.25, at: [-26, 6, 30] },
    ],
  },
];

/** Practice targets near the start: they fall, and stand up again. */
export const PRACTICE_TARGETS: [number, number, number][] = [
  [-43, 6, 68],
  [-34, 6, 64.5],
  [-27, 6, 68],
];
