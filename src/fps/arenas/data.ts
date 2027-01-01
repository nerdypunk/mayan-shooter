// The arenas, on the real Copán layout (src/world/siteData.ts: x = east, z = south, origin = Stela C).
// The ramparts, portals, platforms and cover that shape them are in siteData.ts too.
import { GATES } from "../../world/siteData";
import type { ArenaDef, Box } from "./types";

/** Fills a portal, and the air over it, so nobody jumps across. */
const closed = ({ at: [x0, z0, x1, z1], y }: { at: [number, number, number, number]; y: number }): Box => {
  const thin = 0.5;
  return x1 - x0 > z1 - z0 ? [x0, y, z0 + thin, x1, y + 50, z1 - thin] : [x0 + thin, y, z0, x1 - thin, y + 50, z1];
};

export const ARENAS: ArenaDef[] = [
  {
    // Stelae on the lawn, a raised walk over the stands on three sides, Structure 4 in the south.
    id: "great-plaza",
    name: { es: "Gran Plaza", en: "Great Plaza" },
    trigger: [-49, -2, -37, 50, 30, 84],
    barriers: [closed(GATES.plaza)],
    exits: [closed(GATES.middle)],
    approach: [[-88, 0, 78], [-74, 0, 75], [-53, 0, 72], [-40, 0, 69]],
    spawns: [
      { id: "nw", at: [-44, 3, -12], type: "ground" },
      { id: "n", at: [6, 3, -17], type: "ground" },
      { id: "ne", at: [37, 3, -16], type: "ground" },
      { id: "e", at: [39, 3, 24], type: "ground" },
      { id: "w", at: [-43, 3, 24], type: "ground" },
      { id: "c", at: [4, 3, 22], type: "ground" },
      { id: "se", at: [42, 3, 62], type: "ground" },
      { id: "sw", at: [-40, 3, 64], type: "ground" },
      { id: "s", at: [4, 3, 83], type: "ground" },
      { id: "high-n", at: [-6, 7, -32.5], type: "ground" },
      { id: "high-w", at: [-64, 8, 18], type: "ground" },
      { id: "high-e", at: [48.5, 6, 20], type: "ground" },
      { id: "air-n", at: [-6, 13, -22], type: "air" },
      { id: "air-w", at: [-46, 12, 8], type: "air" },
      { id: "air-e", at: [41, 12, 12], type: "air" },
      { id: "air-s", at: [-5, 16, 66], type: "air" },
      { id: "air-c", at: [10, 13, 24], type: "air" },
    ],
    pickups: [
      { kind: "ammo", amount: 0.25, at: [-60, 3, 68] },
      { kind: "health", amount: 25, at: [-34, 4, 8] },
      { kind: "health", amount: 25, at: [34, 4, 2] },
      { kind: "health", amount: 25, at: [30, 3, 77] },
      { kind: "armor", amount: 50, at: [-5, 9, 65.5] },
      { kind: "armor", amount: 25, at: [-57, 7, -29] },
      { kind: "ammo", amount: 0.25, at: [-63, 8, 40] },
      { kind: "ammo", amount: 0.25, at: [20, 7, -32.5] },
      { kind: "ammo", amount: 0.25, at: [48.5, 6, 40] },
      { kind: "ammo", amount: 0.25, at: [-34, 3, 47] },
      { kind: "ammo", amount: 0.25, at: [6, 3, 12] },
    ],
  },
  {
    // The alley in the middle, its two buildings as high ground with rooms to run through,
    // lanes outside, and the platform of Stela 2 to the north.
    id: "ballcourt",
    name: { es: "Juego de Pelota", en: "Ball Court" },
    trigger: [-8, -2, 120.5, 77.5, 30, 187],
    barriers: [closed(GATES.ballcourt)],
    exits: [closed(GATES.stairway)],
    approach: [[10, 0, 56], [14, 0, 66], [19, 0, 78], [19, 0, 88], [24, 0, 98], [34, 0, 107], [36.5, 0, 118], [36.5, 2.5, 124]],
    spawns: [
      { id: "n", at: [20, 3, 124], type: "ground" },
      { id: "nw", at: [-4, 3, 124], type: "ground" },
      { id: "ne", at: [73, 3, 121], type: "ground" },
      { id: "w", at: [3, 3, 163], type: "ground" },
      { id: "e", at: [73, 3, 163], type: "ground" },
      { id: "sw", at: [4, 3, 185], type: "ground" },
      { id: "se", at: [62, 3, 186.5], type: "ground" },
      { id: "s", at: [36.8, 3, 185], type: "ground" },
      { id: "alley", at: [36.8, 2, 161], type: "ground" },
      { id: "high-w", at: [8, 6, 174], type: "ground" },
      { id: "high-e", at: [45.8, 6, 164], type: "ground" },
      { id: "high-ne", at: [58, 6, 132], type: "ground" },
      { id: "air-n", at: [36.8, 11, 144], type: "air" },
      { id: "air-s", at: [36.8, 11, 184], type: "air" },
      { id: "air-w", at: [2, 11, 152], type: "air" },
      { id: "air-e", at: [66, 12, 178], type: "air" },
    ],
    pickups: [
      { kind: "ammo", amount: 0.25, at: [28, 3, 100] },
      { kind: "health", amount: 25, at: [6, 3, 96] },
      { kind: "health", amount: 25, at: [17.5, 5, 166.8] },
      { kind: "health", amount: 25, at: [55, 5, 163.8] },
      { kind: "health", amount: 25, at: [36.8, 2, 176.4] },
      { kind: "armor", amount: 50, at: [36.8, 2, 166.4] },
      { kind: "armor", amount: 25, at: [8, 4, 134] },
      { kind: "ammo", amount: 0.25, at: [1, 3, 176] },
      { kind: "ammo", amount: 0.25, at: [74, 3, 176] },
      { kind: "ammo", amount: 0.25, at: [58, 6, 142] },
      { kind: "ammo", amount: 0.25, at: [22, 3, 148] },
      { kind: "ammo", amount: 0.25, at: [36.8, 2, 186] },
    ],
  },
  {
    // The East Court: two loops, around its center and around the Jaguar Stairway and Platform 25,
    // with Temple 22's stair to the north and a terrace along the cliff.
    id: "acropolis",
    name: { es: "Acrópolis", en: "Acropolis" },
    trigger: [49.5, 10, 247.5, 138, 45, 312],
    barriers: [closed(GATES.acropolis)],
    exits: [],
    approach: [
      [36.5, 0, 180], [32, 0, 186], [17, 0, 187], [17, 0, 193], [26, 0, 201], [50, 0, 202.3], [56, 0, 203], [61, 2, 204], [82, 21, 204],
      [83.5, 21, 208], [83, 17.5, 211], [76.5, 14, 214.5], [69, 12, 218.5], [68, 12, 229], [75, 12, 238], [75, 12, 250],
    ],
    spawns: [
      { id: "n", at: [94, 15, 249], type: "ground" },
      { id: "ne", at: [133, 15, 250], type: "ground" },
      { id: "e", at: [126, 15, 284], type: "ground" },
      { id: "se", at: [132, 15, 306], type: "ground" },
      { id: "s", at: [108, 15, 308], type: "ground" },
      { id: "sw", at: [56, 15, 298], type: "ground" },
      { id: "w", at: [53, 15, 270], type: "ground" },
      { id: "c", at: [99, 15, 276], type: "ground" },
      { id: "lane", at: [78.5, 15, 268], type: "ground" },
      { id: "high-n", at: [112, 24, 238.5], type: "ground" },
      { id: "high-e", at: [134, 18, 288], type: "ground" },
      { id: "high-w", at: [69.5, 17, 288], type: "ground" },
      { id: "air-n", at: [106, 27, 252], type: "air" },
      { id: "air-e", at: [130, 24, 270], type: "air" },
      { id: "air-s", at: [112, 23, 302], type: "air" },
      { id: "air-w", at: [60, 23, 276], type: "air" },
    ],
    pickups: [
      { kind: "ammo", amount: 0.25, at: [40, 3, 212] },
      { kind: "health", amount: 25, at: [24, 3, 200] },
      { kind: "armor", amount: 25, at: [83.5, 23, 201] },
      { kind: "health", amount: 25, at: [64, 15, 226] },
      { kind: "health", amount: 25, at: [69.5, 17, 274] },
      { kind: "health", amount: 25, at: [134, 18, 270] },
      { kind: "health", amount: 25, at: [96, 15, 308] },
      { kind: "armor", amount: 50, at: [112, 17, 272] },
      { kind: "armor", amount: 50, at: [100, 24, 239] },
      { kind: "ammo", amount: 0.25, at: [52, 15, 262] },
      { kind: "ammo", amount: 0.25, at: [78.5, 15, 290] },
      { kind: "ammo", amount: 0.25, at: [94, 15, 268] },
      { kind: "ammo", amount: 0.25, at: [127, 15, 256] },
      { kind: "ammo", amount: 0.25, at: [120, 15, 308] },
    ],
  },
];

/** Practice targets near the start: they fall, and stand up again. */
export const PRACTICE_TARGETS: [number, number, number][] = [
  [-76, 3, 68],
  [-70, 3, 83],
  [-62, 3, 82],
];
