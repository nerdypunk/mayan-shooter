// Every place of the open map: where to send the player, what can appear there, and the ways between them.
// Metres: x = east, z = south; a y is where to look down for the ground from (flyers appear right there).
// The stone is Copán's original layout in src/world/siteData.ts: these only point at it. After changing anything here: node scripts/check-arenas.mjs
import type { Vector3 } from "three";
import type { L10n } from "../../i18n";
import type { ArenaDef, Box, SpawnPoint } from "./types";

export type Point = [number, number, number];

export interface Place {
  id: string;
  name: L10n;
  /** A summit: small, and every side is a way down. */
  top?: boolean;
  box: Box;
  /** Good spots for something the player has to go and get. */
  objectives: Point[];
  spawns: SpawnPoint[];
  pickups: ArenaDef["pickups"];
}

export const PLACES: Place[] = [
  {
    id: "start",
    name: { es: "Camino de entrada", en: "Entrance Trail" },
    box: [-62, -1, 64, -20, 30, 100],
    objectives: [[-50, 3, 92], [-28, 3, 74]],
    spawns: [
      { id: "w", at: [-60, 3, 84], type: "ground" },
      { id: "s", at: [-30, 3, 98], type: "ground" },
      { id: "air", at: [-44, 11, 88], type: "air" },
    ],
    pickups: [
      { kind: "ammo", amount: 0.25, at: [-52, 3, 76] },
      { kind: "health", amount: 25, at: [-30, 3, 88] },
    ],
  },
  {
    id: "structure4",
    name: { es: "Estructura 4", en: "Structure 4" },
    top: true,
    box: [-10, 5.5, 60, 0, 30, 71],
    objectives: [[-5, 9, 62.5], [-5, 9, 68.5]],
    spawns: [
      { id: "top", at: [-5, 9, 65.5], type: "ground" },
      { id: "air", at: [-5, 16, 66], type: "air" },
    ],
    pickups: [
      { kind: "armor", amount: 50, at: [-5, 9, 65.5] },
    ],
  },
  {
    id: "great-plaza",
    name: { es: "Gran Plaza", en: "Great Plaza" },
    box: [-74, -1, -38, 54, 30, 86],
    objectives: [[-34, 3, 8], [34, 3, 2], [-63, 8, 20], [6, 7, -32.5], [48.5, 6, 20], [40, 3, 76]],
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
      { kind: "health", amount: 25, at: [-34, 4, 8] },
      { kind: "health", amount: 25, at: [34, 4, 2] },
      { kind: "health", amount: 25, at: [30, 3, 77] },
      { kind: "armor", amount: 25, at: [-57, 7, -29] },
      { kind: "ammo", amount: 0.25, at: [-63, 8, 40] },
      { kind: "ammo", amount: 0.25, at: [20, 7, -32.5] },
      { kind: "ammo", amount: 0.25, at: [48.5, 6, 40] },
      { kind: "ammo", amount: 0.25, at: [-34, 3, 47] },
      { kind: "ammo", amount: 0.25, at: [6, 3, 12] },
    ],
  },
  {
    id: "ballcourt",
    name: { es: "Juego de Pelota", en: "Ball Court" },
    box: [-8, -1, 87.5, 77.5, 30, 190],
    objectives: [[36.8, 2, 166.4], [17.5, 5, 166.8], [55, 5, 163.8], [58, 6, 142], [36.8, 5, 134], [8, 3, 134]],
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
    id: "west-lane",
    name: { es: "Camino del oeste", en: "West Lane" },
    box: [-63, -1, 100, -8, 30, 299],
    objectives: [[-44, 3, 130], [-45, 5, 216], [-51, 6, 262]],
    spawns: [
      { id: "nw", at: [-47, 3, 112], type: "ground" },
      { id: "mid", at: [-44, 3, 163], type: "ground" },
      { id: "e", at: [-10, 3, 158], type: "ground" },
      { id: "w", at: [-62, 3, 200], type: "ground" },
      { id: "sw", at: [-50, 3, 300], type: "ground" },
      { id: "s", at: [-39, 3, 262], type: "ground" },
      { id: "air-n", at: [-30, 11, 110], type: "air" },
      { id: "air-mid", at: [-30, 11, 160], type: "air" },
      { id: "air-s", at: [-52, 13, 240], type: "air" },
    ],
    pickups: [
      { kind: "health", amount: 25, at: [-46, 3, 104] },
      { kind: "ammo", amount: 0.25, at: [-14, 3, 146] },
      { kind: "health", amount: 25, at: [-56, 3, 206] },
      { kind: "ammo", amount: 0.25, at: [-36, 3, 190] },
      { kind: "ammo", amount: 0.25, at: [-56, 3, 284] },
      { kind: "armor", amount: 25, at: [-51, 6, 258] },
    ],
  },
  {
    id: "stairway",
    name: { es: "Patio de la Escalinata", en: "Court of the Stairway" },
    box: [-36, -1, 186, 62, 30, 240],
    objectives: [[50, 3, 212], [-4, 3, 200], [34, 3, 230]],
    spawns: [
      { id: "n", at: [4, 3, 194], type: "ground" },
      { id: "ne", at: [52, 3, 195], type: "ground" },
      { id: "se", at: [52, 3, 232], type: "ground" },
      { id: "w", at: [-18, 3, 200], type: "ground" },
      { id: "sw", at: [-19, 3, 234], type: "ground" },
      { id: "air-e", at: [48, 12, 212], type: "air" },
      { id: "air-w", at: [-8, 12, 208], type: "air" },
    ],
    pickups: [
      { kind: "ammo", amount: 0.25, at: [40, 3, 210] },
      { kind: "health", amount: 25, at: [24, 3, 198] },
      { kind: "health", amount: 25, at: [-16, 3, 212] },
      { kind: "ammo", amount: 0.25, at: [22, 3, 234] },
    ],
  },
  {
    id: "temple26",
    name: { es: "Templo 26", en: "Temple 26" },
    top: true,
    box: [60, 12.5, 185, 115, 50, 220],
    objectives: [[84, 26, 195], [96, 26, 212]],
    spawns: [
      { id: "n", at: [90, 26, 194.5], type: "ground" },
      { id: "s", at: [90, 26, 213], type: "ground" },
      { id: "air", at: [72, 27, 204], type: "air" },
    ],
    pickups: [
      { kind: "armor", amount: 50, at: [96, 26, 195] },
      { kind: "ammo", amount: 0.25, at: [96, 26, 213] },
      { kind: "health", amount: 25, at: [82.3, 26, 213] },
    ],
  },
  {
    id: "temple11",
    name: { es: "Templo 11", en: "Temple 11" },
    top: true,
    box: [-32, 14, 245, 28, 50, 279],
    objectives: [[20, 20, 262], [-24, 20, 262]],
    spawns: [
      { id: "nw", at: [-24, 20, 251], type: "ground" },
      { id: "se", at: [20, 20, 273], type: "ground" },
      { id: "air-n", at: [-2, 29, 245], type: "air" },
      { id: "air-s", at: [-2, 29, 280], type: "air" },
    ],
    pickups: [
      { kind: "armor", amount: 50, at: [20, 20, 258] },
      { kind: "ammo", amount: 0.25, at: [-24, 20, 266] },
    ],
  },
  {
    id: "west-court",
    name: { es: "Patio Occidental", en: "West Court" },
    box: [-33, 11, 279, 53, 45, 375],
    objectives: [[-6, 16, 331.5], [30, 15, 362], [-24, 15, 362], [40, 15, 290]],
    spawns: [
      { id: "n", at: [32, 15, 285], type: "ground" },
      { id: "nw", at: [-26, 15, 304], type: "ground" },
      { id: "w", at: [-26, 15, 338], type: "ground" },
      { id: "sw", at: [-20, 15, 368], type: "ground" },
      { id: "s", at: [12, 15, 368], type: "ground" },
      { id: "se", at: [46, 15, 368], type: "ground" },
      { id: "e", at: [44, 15, 318], type: "ground" },
      { id: "high-13", at: [-10, 16, 331.5], type: "ground" },
      { id: "air-n", at: [14, 23, 300], type: "air" },
      { id: "air-s", at: [10, 23, 352], type: "air" },
      { id: "air-w", at: [-24, 23, 322], type: "air" },
    ],
    pickups: [
      { kind: "health", amount: 25, at: [-6, 16, 327] },
      { kind: "health", amount: 25, at: [36, 15, 362] },
      { kind: "ammo", amount: 0.25, at: [26, 15, 318] },
      { kind: "ammo", amount: 0.25, at: [-26, 15, 350] },
      { kind: "ammo", amount: 0.25, at: [44, 15, 284] },
      { kind: "armor", amount: 25, at: [2, 15, 364] },
    ],
  },
  {
    id: "temple16",
    name: { es: "Templo 16", en: "Temple 16" },
    top: true,
    box: [61, 29, 310, 83, 60, 350],
    objectives: [[72, 34, 316], [72, 34, 345]],
    spawns: [
      { id: "n", at: [72, 34, 318], type: "ground" },
      { id: "s", at: [72, 34, 342], type: "ground" },
      { id: "air-w", at: [50, 36, 330], type: "air" },
      { id: "air-e", at: [96, 36, 330], type: "air" },
    ],
    pickups: [
      { kind: "armor", amount: 50, at: [72, 34, 314.5] },
      { kind: "health", amount: 25, at: [72, 34, 346] },
      { kind: "ammo", amount: 0.25, at: [79, 34, 340] },
    ],
  },
  {
    id: "rosalila",
    name: { es: "Rosalila", en: "Rosalila" },
    box: [61.5, 11, 312, 92, 27.5, 348],
    objectives: [[66.5, 14, 330], [78, 14, 344], [66, 14, 344]],
    spawns: [
      { id: "n", at: [66, 14, 316], type: "ground" },
      { id: "s", at: [66, 14, 344], type: "ground" },
      { id: "se", at: [79, 14, 344], type: "ground" },
      { id: "air", at: [65, 23, 322], type: "air" },
    ],
    pickups: [
      { kind: "armor", amount: 50, at: [66.5, 14, 330] },
      { kind: "health", amount: 25, at: [80, 14, 346] },
      { kind: "ammo", amount: 0.25, at: [72, 14, 314] },
      { kind: "ammo", amount: 0.25, at: [70, 14, 346] },
    ],
  },
  {
    id: "acropolis",
    name: { es: "Patio Oriental", en: "East Court" },
    box: [50, 11, 220, 139, 45, 375],
    objectives: [[112, 15, 272], [130, 15, 278], [69.5, 17, 274], [78, 15, 364], [130, 15, 348]],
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
      { id: "high-w", at: [69.5, 17, 288], type: "ground" },
      { id: "air-n", at: [106, 27, 252], type: "air" },
      { id: "air-e", at: [130, 24, 270], type: "air" },
      { id: "air-s", at: [112, 23, 302], type: "air" },
      { id: "air-w", at: [60, 23, 276], type: "air" },
      { id: "se-far", at: [132, 15, 350], type: "ground" },
      { id: "s-far", at: [98, 15, 366], type: "ground" },
      { id: "sw-far", at: [60, 15, 368], type: "ground" },
      { id: "air-far", at: [108, 24, 346], type: "air" },
    ],
    pickups: [
      { kind: "health", amount: 25, at: [64, 15, 226] },
      { kind: "health", amount: 25, at: [69.5, 17, 274] },
      { kind: "health", amount: 25, at: [96, 15, 308] },
      { kind: "armor", amount: 50, at: [112, 17, 272] },
      { kind: "ammo", amount: 0.25, at: [52, 15, 262] },
      { kind: "ammo", amount: 0.25, at: [78.5, 15, 290] },
      { kind: "ammo", amount: 0.25, at: [94, 15, 268] },
      { kind: "ammo", amount: 0.25, at: [127, 15, 256] },
      { kind: "ammo", amount: 0.25, at: [120, 15, 308] },
      { kind: "ammo", amount: 0.25, at: [84, 15, 366] },
      { kind: "health", amount: 25, at: [132, 15, 338] },
      { kind: "health", amount: 25, at: [132, 15, 270] },
    ],
  },
  {
    id: "temple22",
    name: { es: "Templo 22", en: "Temple 22" },
    top: true,
    box: [88, 19, 221, 124, 50, 243],
    objectives: [[100, 24, 238.5], [112, 24, 238.5]],
    spawns: [
      { id: "top", at: [112, 24, 238.5], type: "ground" },
      { id: "air", at: [106, 30, 250], type: "air" },
    ],
    pickups: [
      { kind: "armor", amount: 50, at: [100, 24, 238.5] },
    ],
  },
  {
    id: "temple18",
    name: { es: "Templo 18", en: "Temple 18" },
    top: true,
    box: [109, 17, 354, 127, 45, 370],
    objectives: [[111.5, 20, 362], [124.5, 20, 362]],
    spawns: [
      { id: "top", at: [124.5, 20, 360], type: "ground" },
      { id: "air", at: [118, 27, 350], type: "air" },
    ],
    pickups: [
      { kind: "armor", amount: 25, at: [111.5, 20, 364] },
      { kind: "ammo", amount: 0.25, at: [124.5, 20, 365] },
    ],
  },
];

/** A way on foot between two places, without a single jump. `y` here is the ground itself. */
interface Link {
  from: string;
  to: string;
  points: Point[];
}
/** The links of a place all meet at one point of it. */
export const LINKS: Link[] = [
  { from: "start", to: "great-plaza", points: [[-38, 0, 79], [-32, 0, 68], [-24, 0, 54], [-20, 0, 42]] },
  { from: "start", to: "west-lane", points: [[-38, 0, 79], [-42, 0, 86], [-39, 0, 101], [-32, 0, 116]] },
  { from: "great-plaza", to: "structure4", points: [[-20, 0, 42], [-22, 0, 58], [-21, 0, 65.5], [-10, 6, 65.5], [-7, 6, 65.5]] },
  { from: "great-plaza", to: "ballcourt", points: [[-20, 0, 42], [-8, 0, 46], [11, 0, 52], [15, 0, 62], [14, 0, 84], [13, 0, 100], [17, 0, 120], [18, 0, 146], [30, 0, 147], [36.7, 0, 149]] },
  { from: "start", to: "ballcourt", points: [[-38, 0, 79], [-24, 0, 82], [-8, 0, 86], [12, 0, 88], [13, 0, 100], [17, 0, 120], [18, 0, 146], [30, 0, 147], [36.7, 0, 149]] },
  { from: "ballcourt", to: "west-lane", points: [[36.7, 0, 149], [30, 0, 147], [4, 0, 146], [-12, 0, 132], [-24, 0, 128], [-32, 0, 116]] },
  { from: "ballcourt", to: "stairway", points: [[36.7, 0, 149], [36.7, 0, 182], [32, 0, 194], [24, 0, 205]] },
  { from: "west-lane", to: "stairway", points: [[-32, 0, 116], [-24, 0, 136], [-20, 0, 158], [-22, 0, 182], [-18, 0, 200], [0, 0, 206], [24, 0, 205]] },
  { from: "west-lane", to: "west-court", points: [[-32, 0, 116], [-24, 0, 136], [-20, 0, 158], [-22, 0, 182], [-22, 0, 206], [-24, 0, 221], [-34, 0, 224.5], [-38, 0, 236], [-39, 0, 248], [-39, 0, 276], [-51, 0, 278], [-53, 0, 288], [-33, 12, 288], [-24, 12, 296], [6, 12, 304]] },
  { from: "stairway", to: "temple11", points: [[24, 0, 205], [4, 0, 222], [-2, 0, 230], [-2, 18, 247], [-2, 18, 251]] },
  { from: "temple11", to: "west-court", points: [[-2, 18, 251], [18, 18, 252], [18, 18, 273], [-2, 18, 274], [-2, 12, 286], [6, 12, 304]] },
  { from: "stairway", to: "temple26", points: [[24, 0, 205], [38, 0, 201], [52, 0, 202], [56, 0, 203], [61, 2, 204], [82, 21, 204]] },
  { from: "west-court", to: "temple16", points: [[6, 12, 304], [12, 12, 314], [30, 12, 324], [42, 12, 327.5], [48, 12, 328.5], [63, 32, 330], [64.5, 32, 330]] },
  { from: "west-court", to: "acropolis", points: [[6, 12, 304], [26, 12, 310], [38, 12, 312], [44, 12, 300], [60, 12, 299.5], [91, 12, 299.5], [98, 12, 296], [100, 12, 285]] },
  { from: "west-court", to: "acropolis", points: [[6, 12, 304], [12, 12, 314], [30, 12, 324], [38, 12, 345], [50, 12, 362], [92, 12, 362], [98, 12, 346], [98, 12, 300], [100, 12, 285]] },
  { from: "acropolis", to: "rosalila", points: [[100, 12, 285], [98, 12, 300], [97, 12, 316], [82, 12, 316], [66, 12, 316], [66.5, 12, 330]] },
  { from: "acropolis", to: "temple22", points: [[100, 12, 285], [104, 12, 270], [106, 12, 250], [106, 21, 240], [106, 21, 238.5]] },
  { from: "acropolis", to: "temple18", points: [[100, 12, 285], [98, 12, 300], [98, 12, 346], [108, 12, 348], [118, 12, 349], [118, 18, 355.5], [118, 18, 356.5]] },
];

/** The place a position is in: summits win over what they stand on. */
export function placeAt(p: Vector3): Place | null {
  const inside = PLACES.filter(({ box: b }) => p.x > b[0] && p.y > b[1] && p.z > b[2] && p.x < b[3] && p.y < b[4] && p.z < b[5]);
  const size = ({ box: b }: Place) => (b[3] - b[0]) * (b[5] - b[2]);
  return inside.sort((a, b) => size(a) - size(b))[0] ?? null;
}

interface Node {
  at: Point;
  next: { node: Node; cost: number }[];
}
const nodes = new Map<string, Node>();
const nodeAt = (at: Point) => {
  const key = at.join();
  if (!nodes.has(key)) nodes.set(key, { at, next: [] });
  return nodes.get(key)!;
};
for (const { points } of LINKS)
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [nodeAt(points[i - 1]), nodeAt(points[i])];
    const cost = Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1], a.at[2] - b.at[2]);
    a.next.push({ node: b, cost });
    b.next.push({ node: a, cost });
  }

/** Where the links of a place meet. */
export function hubOf(id: string): Point {
  const link = LINKS.find((l) => l.from === id || l.to === id);
  if (!link) throw new Error(`No way to "${id}"`);
  return link.from === id ? link.points[0] : link.points[link.points.length - 1];
}

/** The shortest way on foot to a place, as points on the ground, from the one nearest to `from`. */
export function routeTo(from: Vector3, id: string): Point[] {
  const goal = nodeAt(hubOf(id));
  // Height counts more: the nearest point must not be the one on the roof overhead.
  const far = ({ at: [x, y, z] }: Node) => Math.hypot(x - from.x, (y - from.y) * 3, z - from.z);
  const start = [...nodes.values()].reduce((a, b) => (far(b) < far(a) ? b : a));
  const cost = new Map([[start, 0]]);
  const before = new Map<Node, Node>();
  const open = new Set([start]);
  while (open.size) {
    const n = [...open].reduce((a, b) => (cost.get(b)! < cost.get(a)! ? b : a));
    if (n === goal) break;
    open.delete(n);
    for (const e of n.next) {
      const c = cost.get(n)! + e.cost;
      if (c >= (cost.get(e.node) ?? Infinity)) continue;
      cost.set(e.node, c);
      before.set(e.node, n);
      open.add(e.node);
    }
  }
  const out: Point[] = [];
  for (let n: Node | undefined = goal; n; n = before.get(n)) out.unshift(n.at);
  return out;
}
