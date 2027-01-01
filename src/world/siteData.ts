// Layout of Copán's Principal Group.
//
// Coordinates are local meters: origin = Stela C in the Great Plaza (OpenStreetMap node
// 3889488600, 14.8400755 N, 89.1420256 W), x = east, z = SOUTH (north is −z), y = up,
// 0 = Great Plaza floor.
//
// POSITIONS come from OpenStreetMap (© OpenStreetMap contributors, ODbL), converted with
//   x = (lon − lon0) × 107 696.6,  z = −(lat − lat0) × 110 574.
// Published figures used: Hieroglyphic Stairway ≈ 10 m wide, ≈ 21 m high, 62 steps, faces
// west (Penn Museum, Wikipedia); Temple 16 ≈ 20 m above the West Court; ball-court alley
// ≈ 28.4 × 7 m, oriented north–south.
// Everything marked "est." (most heights, platform sizes) is an ESTIMATE that should be
// checked against the UNAH 2016 survey. Change numbers here only.
//
// ART DIRECTION: Copán as it looks TODAY — restored grey-beige tuff masonry with moss and
// grass on top, temple tops in ruins, green lawns, big shade trees and the river cut at
// El Corte — interpreted as a game world, not a photo replica.
import type { L10n } from "../i18n";

export type Face = "n" | "s" | "e" | "w";

/** Voxel block materials (see src/voxel/blocks.ts). */
export type Material =
  | "stone" // restored tuff masonry
  | "grassStone" // masonry capped with grass
  | "stair"
  | "glyph" // carved hieroglyphic risers
  | "rubble" // collapsed temple tops
  | "grass"
  | "path"
  | "gravel"
  | "sand"
  | "wood"
  | "rosaRed"
  | "rosaGreen"
  | "rosaYellow"
  | "rosaMask"
  | "adobe"
  | "thatch"
  | "ladder"
  | "cloth"
  | "pottery"
  | "earth"
  | "maize";

export interface Stair {
  face: Face;
  width: number;
  /** Offset along the face from its center (m). */
  offset?: number;
  /** Horizontal length. Defaults to (tiers + 1) × setback, which clears the tier corners. */
  run?: number;
  /** Number of steps in the real monument (visual steps follow the 0.5 m block grid). */
  steps?: number;
  /** Carved hieroglyphic steps (Hieroglyphic Stairway). */
  glyphs?: boolean;
}

/** A stepped platform or pyramid: `tiers` boxes, each `setback` smaller per side. */
export interface Mound {
  id: string;
  name?: L10n;
  /** Footprint center [x, z]. */
  center: [number, number];
  /** Elevation of the base (m). */
  baseY?: number;
  /** Footprint [width (x), depth (z)]. */
  size: [number, number];
  tiers: number;
  tierHeight: number;
  setback: number;
  stairs?: Stair[];
  /** Superstructure (temple) on top: [width, height, depth]. */
  temple?: [number, number, number];
  /** Temple superstructure is ruined (eroded top), as it is today. Default true. */
  ruin?: boolean;
  material?: Material;
}

/** Free-form box (benches, sloped ball-court walls, floors). Center-positioned. */
export interface Block {
  id: string;
  position: [number, number, number];
  size: [number, number, number];
  /** Rotation in radians [x, y, z]. */
  rotation?: [number, number, number];
  material?: Material;
  collider?: boolean;
  /** Ruined top: remove up to this many blocks per column (axis-aligned boxes only). */
  erode?: number;
}

/**
 * Ruined room building on top of a ball-court structure: thick walls, a row of rooms along the
 * alley, each with a doorway on the alley side. x0..x1, z0..z1 = outer footprint; y = floor.
 * Walls 1 m thick, 2.5 m tall before erosion (est.).
 */
function ballcourtRooms(id: string, x0: number, x1: number, z0: number, z1: number, y: number, doorsEast: boolean, rooms = 3): Block[] {
  const h = 2.5;
  const t = 1;
  const cy = y + h / 2;
  const wall = (k: string, ax: number, bx: number, az: number, bz: number): Block => ({
    id: `${id}-${k}`,
    position: [(ax + bx) / 2, cy, (az + bz) / 2],
    size: [bx - ax, h, bz - az],
    material: "stone",
    collider: true,
    erode: 2,
  });
  const back = doorsEast ? [x0, x0 + t] : [x1 - t, x1];
  const front = doorsEast ? [x1 - t, x1] : [x0, x0 + t];
  const door = 2;
  // Breach in the back wall of each room (a game change): nobody gets cornered in there.
  const breach = 2.5;
  const out: Block[] = [];
  const step = (z1 - z0) / rooms;
  for (let k = 0; k <= rooms; k++) {
    const z = Math.min(z1 - t, Math.max(z0, z0 + k * step - t / 2));
    out.push(wall(`cross-${k}`, x0, x1, z, z + t));
  }
  for (let k = 0; k < rooms; k++) {
    const a = z0 + k * step + t / 2;
    const b = z0 + (k + 1) * step - t / 2;
    const m = (a + b) / 2;
    out.push(wall(`front-${k}a`, front[0], front[1], a, m - door / 2));
    out.push(wall(`front-${k}b`, front[0], front[1], m + door / 2, b));
    out.push(wall(`back-${k}a`, back[0], back[1], a, m - breach / 2));
    out.push(wall(`back-${k}b`, back[0], back[1], m + breach / 2, b));
  }
  return out;
}

/** Height of the Acropolis courts above the Great Plaza (est.). */
export const ACROPOLIS_TOP = 12;

// ---------- Game architecture: none of this is historical ----------

/** A stretch of the walls that close off the route. [minX, minZ, maxX, maxZ]. */
interface Rampart {
  id: string;
  rect: [number, number, number, number];
  /** Height of the ground it stands on, and its own height before erosion. */
  y?: number;
  h?: number;
}

/**
 * Walls around the route of the game: start → Great Plaza → Ball Court → Hieroglyphic Stairway →
 * Acropolis. Each one also gets an invisible wall above it, so the player can't leave by jumping;
 * bullets fly over. The openings are the GATES.
 */
const RAMPARTS: Rampart[] = [
  // Start
  { id: "start-w", rect: [-101, 63, -99.5, 87.5] },
  { id: "start-n", rect: [-101, 63, -52.5, 64.5] },
  { id: "plaza-w-n", rect: [-54, 63, -52.5, 67] },
  { id: "plaza-w-s", rect: [-54, 77, -52.5, 87.5] },
  // Great Plaza: parapets on top of the stands, walls on the south side
  { id: "plaza-stands-w", rect: [-74, -21, -73, 57], y: 4.5, h: 1.5 },
  { id: "plaza-stands-n", rect: [-74, -36, 52, -35], y: 4.5, h: 1.5 },
  { id: "plaza-stands-e", rect: [50, -23, 51, 51], y: 3, h: 1.5 },
  { id: "plaza-e", rect: [51.5, 55, 53, 87.5] },
  { id: "plaza-s-w", rect: [-99.5, 86, 14, 87.5] },
  { id: "plaza-s-e", rect: [24, 86, 66.5, 87.5] },
  // Middle plaza
  { id: "middle-w", rect: [-9.5, 87.5, -8, 232.5] },
  { id: "middle-e", rect: [65, 87.5, 66.5, 116] },
  // Ball Court
  { id: "court-n-w", rect: [-8, 116, 31.5, 117.5] },
  { id: "court-n-e", rect: [41.5, 116, 79, 117.5] },
  { id: "court-e", rect: [77.5, 117.5, 79, 182] },
  // Low, so the stairway and the sky over it stay in view from the alley.
  { id: "court-s-w", rect: [-8, 190, 12, 191.5], h: 3 },
  { id: "court-s-e", rect: [22, 190, 65.5, 191.5], h: 3 },
  // Court of the Hieroglyphic Stairway
  { id: "stairway-s", rect: [-8, 231, 19.5, 232.5] },
  { id: "stairway-sw", rect: [18, 232.5, 19.5, 238] },
  // Acropolis
  { id: "acropolis-n-rim", rect: [58, 235, 59.5, 243], y: ACROPOLIS_TOP },
  { id: "acropolis-n-w", rect: [48, 243, 70, 244.5], y: ACROPOLIS_TOP },
  { id: "acropolis-n-e", rect: [80, 243, 88.5, 244.5], y: ACROPOLIS_TOP },
  { id: "acropolis-w", rect: [48, 244.5, 49.5, 313.5], y: ACROPOLIS_TOP },
  { id: "acropolis-s-w", rect: [49.5, 312, 53, 313.5], y: ACROPOLIS_TOP },
  { id: "acropolis-s-e", rect: [91, 312, 138, 313.5], y: ACROPOLIS_TOP },
  { id: "acropolis-e", rect: [138, 243.5, 139, 313.5], y: ACROPOLIS_TOP, h: 2 },
  { id: "acropolis-ne", rect: [124, 242, 139, 243.5], y: ACROPOLIS_TOP },
  { id: "temple22-n-w", rect: [91, 231, 96, 232], y: 21, h: 1.5 },
  { id: "temple22-n-e", rect: [116, 231, 121, 232], y: 21, h: 1.5 },
];

/** Invisible walls with nothing built under them [minX, minZ, maxX, maxZ]: the sides of the climb. */
const LIMITS: [number, number, number, number][] = [
  [-74, -37, -73, 64.5],
  [50, -37, 51, 52],
  [50.8, 51, 53, 56],
  // Temple 26: up the stairway and down its south side, nowhere else
  [65, 190, 89, 191.5],
  [88.5, 190, 89.5, 244.5],
  [77.5, 181, 79, 191.5],
  [18, 237, 19.5, 242],
  // Acropolis
  [88, 231, 124, 232],
  [123.5, 231, 125, 243.5],
  [48, 312, 139, 313.5],
];

/**
 * The stone portals in the ramparts. `at` = the opening [minX, minZ, maxX, maxZ], `y` = its floor.
 * What closes them is in src/fps/arenas/.
 */
export const GATES = {
  plaza: { at: [-54, 67, -52.5, 77], y: 0 },
  middle: { at: [14, 86, 24, 87.5], y: 0 },
  ballcourt: { at: [31.5, 116, 41.5, 117.5], y: 0 },
  /** Off the alley's axis, whose view ends on a plain wall; only pillars, to keep the sky open. */
  stairway: { at: [12, 190, 22, 191.5], y: 0, open: true },
  acropolis: { at: [70, 243, 80, 244.5], y: ACROPOLIS_TOP },
} satisfies Record<string, { at: [number, number, number, number]; y: number; open?: boolean }>;

const box = (id: string, x0: number, z0: number, x1: number, z1: number, y: number, h: number, material: Material, erode?: number): Block => ({
  id,
  position: [(x0 + x1) / 2, y + h / 2, (z0 + z1) / 2],
  size: [x1 - x0, h, z1 - z0],
  material,
  collider: true,
  erode,
});

/** Two carved pillars, a lintel and a stepped crest. */
function gateBlocks(id: string, [x0, z0, x1, z1]: [number, number, number, number], y: number, open = false): Block[] {
  const alongX = x1 - x0 > z1 - z0;
  const [a0, a1] = alongX ? [x0, x1] : [z0, z1];
  const [c0, c1] = alongX ? [z0, z1] : [x0, x1];
  const mid = (a0 + a1) / 2;
  const part = (k: string, a: number, b: number, grow: number, py: number, h: number, material: Material) =>
    alongX
      ? box(`gate-${id}-${k}`, a, c0 - grow, b, c1 + grow, y + py, h, material)
      : box(`gate-${id}-${k}`, c0 - grow, a, c1 + grow, b, y + py, h, material);
  return [
    part("foot-a", a0 - 3, a0, 1, 0, 1, "stone"),
    part("foot-b", a1, a1 + 3, 1, 0, 1, "stone"),
    part("pillar-a", a0 - 2.5, a0, 0.5, 1, 4.5, "glyph"),
    part("pillar-b", a1, a1 + 2.5, 0.5, 1, 4.5, "glyph"),
    ...(open ? [] : [
    part("lintel", a0 - 3, a1 + 3, 0.5, 5.5, 1, "stone"),
    part("crest-1", mid - 4.5, mid + 4.5, 0, 6.5, 1, "glyph"),
    part("crest-2", mid - 2.5, mid + 2.5, 0, 7.5, 1, "stone"),
    ]),
  ];
}

/** Broken wall to hide behind: [center x, center z, length along x, length along z, height]. */
const COVER: Record<string, { y: number; walls: [number, number, number, number, number][] }> = {
  plaza: {
    y: 0,
    walls: [
      [-24, -13, 6, 1.5, 2.5], [-27.5, -10, 1.5, 4, 2.5],
      [15, -13, 1.5, 7, 3],
      [9, 29, 6, 1.5, 2.5], [12.5, 26, 1.5, 4, 2.5],
      [-36, 32, 1.5, 7, 3],
      [38, 32, 5, 1.5, 2.5],
      [-5, 44, 6, 1.5, 2],
      [-34, 55, 6, 1.5, 2.5], [-30.5, 58, 1.5, 4, 2.5],
      [22, 66, 1.5, 7, 3],
      [-30, 75, 6, 1.5, 2.5],
    ],
  },
  ballcourt: {
    y: 0,
    walls: [
      [-2, 150, 5, 1.5, 2.5],
      [-3, 180, 1.5, 5, 2.5],
      [18, 143.5, 6, 1.5, 3],
      [71, 170, 5, 1.5, 2.5],
      [72, 127, 1.5, 5, 2.5],
    ],
  },
  acropolis: {
    y: ACROPOLIS_TOP,
    walls: [
      [56, 258, 1.5, 6, 3],
      [57, 287, 6, 1.5, 2.5],
      [98, 257, 6, 1.5, 3], [101.5, 260, 1.5, 4, 3],
      [123, 255, 1.5, 6, 2.5],
      [102, 303, 1.5, 6, 3],
      [113, 290, 7, 1.5, 2.5],
      [124, 304, 6, 1.5, 2.5],
    ],
  },
};

/**
 * Fires that belong to the layout. `at` = the bottom of the flame. Lighting draws them; the
 * pedestals of the "brazier" ones are solid (1.5 m square, 1.5 m high).
 */
export const FIRES: { at: [number, number, number]; kind: "brazier" | "bowl" | "torch"; color: "ember" | "jade" }[] = [
  // Ball Court, as in the concept, looking south down the alley
  { at: [30.5, 1.5, 149], kind: "brazier", color: "ember" },
  { at: [43, 1.5, 149], kind: "brazier", color: "ember" },
  { at: [26.5, 4.5, 156.5], kind: "torch", color: "ember" },
  { at: [47, 4.5, 156.5], kind: "torch", color: "ember" },
  { at: [26.5, 3.7, 172], kind: "bowl", color: "jade" },
  { at: [47, 3.7, 172], kind: "bowl", color: "jade" },
  { at: [39.3, 0.6, 181.5], kind: "bowl", color: "ember" },
  // Hieroglyphic Stairway
  { at: [57, 1.5, 197], kind: "brazier", color: "jade" },
  { at: [57, 1.5, 211], kind: "brazier", color: "jade" },
  // Great Plaza: both sides of Structure 4's north stair
  { at: [-10, 1.5, 48], kind: "brazier", color: "ember" },
  { at: [0, 1.5, 48], kind: "brazier", color: "ember" },
  // Acropolis: the Jaguar Stairway and Temple 22's stair
  { at: [95, 13.5, 276], kind: "brazier", color: "jade" },
  { at: [95, 13.5, 294], kind: "brazier", color: "jade" },
  { at: [99, 13.5, 250], kind: "brazier", color: "ember" },
  { at: [113, 13.5, 250], kind: "brazier", color: "ember" },
  // Both sides of every portal
  ...Object.values(GATES).flatMap(({ at: [x0, z0, x1, z1], y }) => {
    const side = x1 - x0 > z1 - z0 ? [[x0 - 1.2, z0 - 0.9], [x1 + 1.2, z0 - 0.9]] : [[x0 - 0.9, z0 - 1.2], [x0 - 0.9, z1 + 1.2]];
    return side.map(([x, z]) => ({ at: [x, y + 3, z] as [number, number, number], kind: "torch" as const, color: "ember" as const }));
  }),
];

const GAME_BLOCKS: Block[] = [
  ...RAMPARTS.map(({ id, rect: [x0, z0, x1, z1], y = 0, h = 5 }) => box(`rampart-${id}`, x0, z0, x1, z1, y, h, "stone", h > 3 ? 3 : h > 2 ? 2 : 1)),
  ...Object.entries(COVER).flatMap(([id, c]) =>
    c.walls.map(([x, z, w, d, h], i) => {
      // On the half-metre grid, so the erosion cuts whole blocks.
      const [x0, z0] = [Math.round(x * 2 - w) / 2, Math.round(z * 2 - d) / 2];
      return box(`cover-${id}-${i}`, x0, z0, x0 + w, z0 + d, c.y, h, "stone", 2);
    }),
  ),
  ...Object.entries(GATES).flatMap(([id, g]) => gateBlocks(id, g.at as [number, number, number, number], g.y, "open" in g)),
  ...FIRES.filter((f) => f.kind === "brazier").map(({ at: [x, y, z] }, i) => box(`brazier-${i}`, x - 0.75, z - 0.75, x + 0.75, z + 0.75, y - 1.5, 1.5, "stone")),
  // Level steps from Temple 26's south terraces to the platform behind it
  box("climb-step-high", 72, 215.5, 88.5, 217.5, 6, 8, "stone"),
  box("climb-step-low", 62, 215.5, 72, 220.5, 6, 6, "stone"),
];

/** Nothing solid grows here by chance (trees, bushes, fallen stones, benches): only what this file places. */
export const CLEAR_AREAS: [number, number, number, number][] = [
  [-100, -38, 53, 87],
  [-9, 87, 66, 117],
  [-9, 117, 79, 191],
  [-9, 190, 90, 245],
  [48, 231, 139, 314],
];

/** Dirt paths (present-day visitor trails, laid out for the game). y = approximate surface. */
export interface PathLine {
  points: [number, number][];
  width: number;
  y: number;
}

export interface Monument {
  id: string;
  kind: "stela" | "altar";
  position: [number, number];
  baseY?: number;
  height: number;
  width: number;
  /** Facing (radians around y). 0 = faces south (+z), +π/2 = faces east. */
  rotY?: number;
}

/** Walkable area (outside it there are invisible walls). */
export const BOUNDS = { minX: -150, maxX: 200, minZ: -70, maxZ: 390 };

/** Terrain is flattened to y = 0 inside this rectangle (smooth falloff outside). */
export const FLAT_CORE = { minX: -165, maxX: 210, minZ: -85, maxZ: 400, falloff: 120 };

/** Hand-sculpted terrain: rectangles forced to a height (applied after flattening). */
export const TERRAIN_SCULPT = [
  // Copán River channel below El Corte, the eroded east face of the Acropolis
  { minX: 150, maxX: 240, minZ: 215, maxZ: 420, y: -9, falloff: 25 },
];

/** Extra invisible walls [centerX, centerZ, width(x), depth(z)]: the El Corte cliff edge and the route. */
export const EXTRA_WALLS: [number, number, number, number][] = [
  [143.5, 299, 1, 164],
  ...[...RAMPARTS.map((r) => r.rect), ...LIMITS].map(
    ([x0, z0, x1, z1]): [number, number, number, number] => [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0],
  ),
];

/**
 * Arrival area outside the entrance gate (west of the park): the visit starts here, beside the
 * jeep, looking east at the gate. Invisible walls (Boundary.tsx) close it on three sides, so the
 * only way to go is through the gate; the park's west wall is open between the gate posts.
 * Stays inside the detailed voxel world (REGION.minX = −240), in a clearing of the small forest
 * planted west of the park (plantEntranceForest in decorate.ts).
 */
export const ARRIVAL = { minX: -178, minZ: 72, maxZ: 89.5, gateZ0: 77.75, gateZ1: 83.75 };
/** The tour jeep, parked beside the start (yaw π/2: its front points east, toward the gate). */
export const JEEP = { at: [-160.5, 76.4] as [number, number], yaw: Math.PI / 2 };

/**
 * The archaeologist's buggy, parked on the grass between the entrance trail and the terraced
 * west mound (west-mound-s), nose east: a clear run along the foot of the mound. Tomás stands on
 * the trail side (npcData); you get in and out on the mound side. Fictional, like the jeep.
 * Driving it: src/vehicle/Buggy.tsx.
 */
export const BUGGY = { at: [-127, 75.5] as [number, number], yaw: Math.PI / 2 };

/** Start on the entrance trail, looking east through the first gate at Structure 4. */
export const PLAYER_SPAWN: [number, number, number] = [-92, 1.5, 79];
/** 0 = looking north, −π/2 = looking east. */
export const SPAWN_YAW = -1.43;

export const MOUNDS: Mound[] = [
  // ---------- Great Plaza (north) ----------
  {
    id: "str2-north",
    name: { es: "Estructura 2", en: "Structure 2" },
    center: [-5, -33],
    size: [100, 10],
    tiers: 3,
    tierHeight: 1.5,
    setback: 1,
    stairs: [{ face: "s", width: 60 }],
    material: "stone",
  },
  {
    id: "str1-west",
    name: { es: "Graderías del oeste", en: "West stands" },
    center: [-70, 18],
    size: [32, 90],
    tiers: 4,
    tierHeight: 1.2,
    setback: 2,
    stairs: [{ face: "e", width: 70 }],
    material: "stone",
  },
  {
    id: "str3-east",
    name: { es: "Graderías del este", en: "East stands" },
    center: [49, 15],
    size: [8, 80],
    tiers: 3,
    tierHeight: 1,
    setback: 1,
    stairs: [{ face: "w", width: 60 }],
    material: "stone",
  },
  {
    id: "str4",
    name: { es: "Estructura 4", en: "Structure 4" },
    center: [-5, 65.5],
    size: [22, 23],
    tiers: 4,
    tierHeight: 1.5,
    setback: 2,
    stairs: [
      { face: "n", width: 6 },
      { face: "s", width: 6 },
      { face: "e", width: 6 },
      { face: "w", width: 6 },
    ],
    material: "stone",
  },

  // ---------- Ball Court A-III (alley 28.4 × 7 m, north–south, axis x = 36.8) ----------
  // Measured on clear dry-season satellite imagery (Esri World Imagery, Wayback 2024-03-28):
  // alley x 33.6–40, z 152–181; Structure 9 x 6–34 (sloped playing wall x 26–34, rooms
  // x 10–25); Structure 10 x 40–63 (slope x 40–47.5, rooms x 47.5–62.5). Stela 1 stands at
  // Structure 9's west face; Stela 2's platform is on the alley's axis. Heights est.
  {
    id: "str9",
    name: { es: "Estructura 9 (Juego de Pelota)", en: "Structure 9 (Ball Court)" },
    center: [16.15, 166.4],
    size: [20.3, 28],
    tiers: 1,
    tierHeight: 3,
    setback: 1,
    // Stairs up the south end from the Court of the Hieroglyphic Stairway (seen in photos from
    // Temple 11), and up the outer (west) side north of Stela 1. Room ruins on top (BLOCKS).
    stairs: [{ face: "s", width: 6, run: 3 }, { face: "w", width: 10, offset: 8, run: 3 }, { face: "n", width: 6, run: 3 }],
    material: "stone",
  },
  {
    id: "str10",
    name: { es: "Estructura 10 (Juego de Pelota)", en: "Structure 10 (Ball Court)" },
    center: [55.25, 166.4],
    size: [15.5, 28],
    tiers: 1,
    tierHeight: 3,
    setback: 1,
    // Stairs up the south end and up the outer (east) side. Room ruins on top (BLOCKS).
    stairs: [{ face: "s", width: 6, run: 3 }, { face: "e", width: 10, offset: -8, run: 3 }],
    material: "stone",
  },

  // Stepped platform closing the north end of the ball court, on the alley's axis, crowned by
  // Stela 2 with Altar L (Mesoweb Copán tour; FLAAR; photos from the south). Footprint from the
  // OSM outlines (ways 384158423, 384552931: x 24–50, z 121–139) and the imagery. Height est.
  {
    id: "ballcourt-north",
    name: { es: "Plataforma norte del Juego de Pelota", en: "Ball Court north platform" },
    center: [36.8, 130],
    size: [26, 18],
    tiers: 2,
    tierHeight: 1.25,
    setback: 2.5,
    stairs: [{ face: "s", width: 18, run: 3 }, { face: "n", width: 12, run: 3 }],
    material: "stone",
  },
  // Raised area northeast of the ball court, part of the platform complex that runs south to
  // Temple 26 (OSM way 384158423: x 50–66, z 121–154). Heights est.
  {
    id: "ballcourt-ne",
    center: [58, 137.5],
    size: [16, 33],
    tiers: 2,
    tierHeight: 1.5,
    setback: 1.5,
    stairs: [{ face: "w", width: 8, offset: -8.5 }, { face: "e", width: 8 }],
    material: "stone",
  },

  // ---------- Other ruins mapped in OpenStreetMap (wall outlines; heights est.) ----------
  // Western complex: a large platform with a stepped mound at each end (ways 384324704,
  // 384324739, 384324726…; also on the park's scale model).
  { id: "west-platform", center: [-117.3, 30.45], size: [43.2, 60.5], tiers: 1, tierHeight: 1.5, setback: 1, material: "stone" },
  { id: "west-mound-n", center: [-117.4, -14.2], size: [20.6, 22.5], tiers: 3, tierHeight: 1.5, setback: 2.5, stairs: [{ face: "s", width: 6, run: 3 }], material: "stone" },
  { id: "west-mound-s", center: [-116.4, 58.4], size: [18.7, 26], tiers: 3, tierHeight: 1.5, setback: 2.5, stairs: [{ face: "n", width: 6, run: 3 }], material: "stone" },
  // Long platform west of the middle plaza (way 384552932).
  { id: "west-long-platform", center: [-59.25, 133.45], size: [13.5, 56.7], tiers: 2, tierHeight: 1, setback: 2, material: "stone" },
  // Patio group by the entrance: house platforms around a patio (ways 384552846, 384552882,
  // 384552885, 384552867, 384552850). The village's houses stand on them (villageData.ts).
  { id: "patio-w1", center: [-126.4, 144.8], size: [7.2, 11.8], tiers: 1, tierHeight: 0.5, setback: 1, material: "stone" },
  { id: "patio-w2", center: [-114, 144.35], size: [13.2, 25.1], tiers: 2, tierHeight: 0.5, setback: 2, material: "stone" },
  { id: "patio-n", center: [-94.7, 129.25], size: [18.8, 7.9], tiers: 1, tierHeight: 0.5, setback: 1, material: "stone" },
  { id: "patio-s", center: [-96.3, 156.4], size: [27, 17.4], tiers: 1, tierHeight: 0.5, setback: 1, material: "stone" },
  { id: "patio-e", center: [-77.25, 140.3], size: [12.1, 18.2], tiers: 1, tierHeight: 0.5, setback: 1, material: "stone" },
  // Small mound west of the Court of the Hieroglyphic Stairway (way 384552875).
  { id: "west-small-mound", center: [-96.65, 209.3], size: [12.7, 15], tiers: 2, tierHeight: 1, setback: 2, material: "stone" },
  // Mound 7 with Altar O, and Mound 8 (OSM names; ways 384552920/384552924, 384324740…).
  { id: "mound7", center: [-44.55, 212.6], size: [13.7, 21.6], tiers: 2, tierHeight: 0.75, setback: 2.5, stairs: [{ face: "e", width: 9, run: 6 }], material: "stone" },
  { id: "mound8", center: [-51.45, 261.55], size: [19.1, 23.3], tiers: 2, tierHeight: 1.25, setback: 3, material: "stone" },
  // Platforms west of the Acropolis (ways 384552922/384552903, 384552916/384552852).
  { id: "west-acropolis-a", center: [-73.25, 291.85], size: [23.9, 31.3], tiers: 2, tierHeight: 1, setback: 5, material: "stone" },
  { id: "west-acropolis-b", center: [-57.85, 313.8], size: [12.5, 12.6], tiers: 2, tierHeight: 1, setback: 2.5, material: "stone" },
  // Northeast of the Great Plaza: a long gallery platform and Mound 3 by Stela J
  // (ways 384324723, 386256673, 384324761; 384324735, 389063808…).
  { id: "ne-gallery", center: [90.8, -5.35], size: [69.6, 25.7], tiers: 1, tierHeight: 1.5, setback: 1, material: "stone" },
  { id: "ne-gallery-s1", center: [87, 9.5], size: [23.8, 10.4], tiers: 1, tierHeight: 1, setback: 1, material: "stone" },
  { id: "ne-gallery-s2", center: [114.6, 7.4], size: [29.2, 14], tiers: 1, tierHeight: 1, setback: 1, material: "stone" },
  { id: "mound3", center: [134.2, 35.1], size: [20.6, 27], tiers: 3, tierHeight: 1.5, setback: 2.5, material: "stone" },
  // Small house platforms near the east edge (ways 389063820, 389063835, 389063830, 389063834).
  { id: "east-house-a", center: [180.85, 131.65], size: [12.1, 19.1], tiers: 1, tierHeight: 0.75, setback: 1, material: "stone" },
  { id: "east-house-b", center: [178.75, 150.1], size: [14.7, 12.8], tiers: 1, tierHeight: 0.75, setback: 1, material: "stone" },
  { id: "east-house-c", center: [192, 116.1], size: [8, 4.8], tiers: 1, tierHeight: 0.5, setback: 1, material: "stone" },
  { id: "east-house-d", center: [182.1, 106.9], size: [5.8, 21.4], tiers: 1, tierHeight: 0.5, setback: 1, material: "stone" },

  // ---------- Temple 26 and the Hieroglyphic Stairway (west face, x 59 → 82) ----------
  {
    id: "temple26",
    name: { es: "Templo 26", en: "Temple 26" },
    center: [90, 204],
    size: [49, 44],
    tiers: 6,
    tierHeight: 3.5,
    setback: 3.3,
    stairs: [{ face: "w", width: 10, steps: 62, glyphs: true }],
    temple: [10, 5, 8],
    material: "stone",
  },

  // ---------- Acropolis (south) ----------
  {
    id: "acropolis",
    name: { es: "Acrópolis", en: "Acropolis" },
    center: [53, 308],
    size: [178, 140],
    tiers: 2,
    tierHeight: ACROPOLIS_TOP / 2,
    setback: 3,
    material: "stone",
    stairs: [
      // Steep stair up from the Court of the Hieroglyphic Stairway toward Temple 11 (est.)
      { face: "n", width: 30, offset: -53, run: 9 },
      // West access (est.)
      { face: "w", width: 16, offset: 20, run: 16 },
    ],
  },
  {
    id: "acropolis-ne",
    center: [98.5, 228],
    size: [87, 22],
    tiers: 2,
    tierHeight: ACROPOLIS_TOP / 2,
    setback: 3,
    material: "stone",
  },
  {
    id: "temple11",
    name: { es: "Templo 11", en: "Temple 11" },
    center: [-2, 262],
    baseY: ACROPOLIS_TOP,
    size: [60, 34],
    tiers: 2,
    tierHeight: 3,
    setback: 2,
    stairs: [
      { face: "n", width: 20 },
      { face: "s", width: 20 },
    ],
    temple: [30, 6, 12],
    material: "stone",
  },
  {
    id: "platform13",
    name: { es: "Plataforma 13", en: "Platform 13" },
    center: [-6, 331.5],
    baseY: ACROPOLIS_TOP,
    size: [30, 21],
    tiers: 1,
    tierHeight: 1.5,
    setback: 1.5,
    stairs: [{ face: "e", width: 12 }],
    material: "stone",
  },
  {
    id: "temple16",
    name: { es: "Templo 16", en: "Temple 16" },
    center: [72, 330],
    baseY: ACROPOLIS_TOP,
    size: [38, 56],
    tiers: 5,
    tierHeight: 4,
    setback: 2.5,
    stairs: [{ face: "w", width: 8 }],
    temple: [12, 5, 12],
    material: "stone",
  },
  {
    id: "platform25",
    name: { es: "Plataforma 25", en: "Platform 25" },
    center: [69.5, 274.5],
    baseY: ACROPOLIS_TOP,
    size: [11, 37],
    tiers: 1,
    tierHeight: 2,
    setback: 1,
    stairs: [{ face: "w", width: 10 }, { face: "e", width: 10 }, { face: "n", width: 6 }],
    material: "stone",
  },
  {
    id: "temple22a",
    name: { es: "Templo 22A", en: "Temple 22A" },
    center: [82, 222],
    baseY: ACROPOLIS_TOP,
    size: [16, 10],
    tiers: 2,
    tierHeight: 2,
    setback: 1,
    temple: [8, 4, 6],
    material: "stone",
  },
  {
    id: "temple22",
    name: { es: "Templo 22", en: "Temple 22" },
    center: [106, 232],
    baseY: ACROPOLIS_TOP,
    size: [36, 22],
    tiers: 3,
    tierHeight: 3,
    setback: 1.5,
    stairs: [{ face: "s", width: 10, run: 9 }],
    temple: [20, 5, 8],
    material: "stone",
  },
  {
    id: "jaguar-stairs",
    name: { es: "Escalinata de los Jaguares", en: "Jaguar Stairway" },
    center: [86, 285],
    baseY: ACROPOLIS_TOP,
    size: [6, 24],
    tiers: 2,
    tierHeight: 0.9,
    setback: 1.2,
    stairs: [{ face: "e", width: 14 }, { face: "w", width: 10 }],
    material: "stone",
  },
  {
    id: "temple18",
    name: { es: "Templo 18", en: "Temple 18" },
    center: [118, 362],
    baseY: ACROPOLIS_TOP,
    size: [20, 16],
    tiers: 2,
    tierHeight: 3,
    setback: 1.5,
    stairs: [{ face: "n", width: 6 }],
    temple: [10, 4, 8],
    material: "stone",
  },

  // ---------- Game architecture (not historical): platforms for the arenas ----------
  // Great Plaza: the corners join the stands into one raised walk around three sides.
  { id: "arena-plaza-nw", center: [-63, -28.5], size: [22, 17], tiers: 1, tierHeight: 4.5, setback: 1, material: "stone" },
  { id: "arena-plaza-ne", center: [47, -30], size: [10, 14], tiers: 1, tierHeight: 4.5, setback: 1, stairs: [{ face: "s", width: 4, offset: -2, run: 4.5 }], material: "stone" },
  { id: "arena-plaza-w", center: [-34, 8], size: [14, 12], tiers: 2, tierHeight: 1, setback: 1, stairs: [{ face: "e", width: 6 }, { face: "w", width: 6 }], material: "stone" },
  { id: "arena-plaza-e", center: [34, 2], size: [10, 16], tiers: 2, tierHeight: 1, setback: 1, stairs: [{ face: "n", width: 5 }, { face: "s", width: 5 }], material: "stone" },
  // Ball Court: the lawn northwest of it
  { id: "arena-court-nw", center: [8, 134], size: [12, 12], tiers: 2, tierHeight: 1, setback: 1, stairs: [{ face: "e", width: 5 }, { face: "w", width: 5 }], material: "stone" },
  // Acropolis: fills the trench behind Temple 26; then the East Court's center and cliff-side terrace
  { id: "arena-acropolis-infill", center: [73, 238.5], baseY: 6, size: [30, 7], tiers: 1, tierHeight: 6, setback: 0, material: "stone" },
  { id: "arena-acropolis-dais", center: [112, 272], baseY: ACROPOLIS_TOP, size: [12, 12], tiers: 2, tierHeight: 1, setback: 1, stairs: [{ face: "n", width: 4 }, { face: "s", width: 4 }, { face: "e", width: 4 }, { face: "w", width: 4 }], material: "stone" },
  { id: "arena-acropolis-e", center: [134, 278], baseY: ACROPOLIS_TOP, size: [10, 34], tiers: 2, tierHeight: 1.5, setback: 1.5, stairs: [{ face: "n", width: 5 }, { face: "s", width: 5 }, { face: "w", width: 8 }], material: "stone" },
];

export const BLOCKS: Block[] = [
  ...GAME_BLOCKS,
  // Ball court: ruined room buildings on Structures 9 and 10 (rows of rooms in the imagery).
  ...ballcourtRooms("str9-rooms", 10, 25, 157.5, 176, 3, true),
  ...ballcourtRooms("str10-rooms", 47.5, 62.5, 153.5, 174, 3, false),
  // Ball court: stepped sides from the alley (x 33.5 / 40) up to the structures, as in the approved
  // concept (specs/copan-fps-look/concept-ballcourt.jpg). The real ones slope.
  ...[0, 1, 2, 3, 4, 5].flatMap((i) => [
    box(`ballcourt-step-w${i}`, 26, 152.5, 33.5 - 1.25 * i, 180.5, 0, 0.5 * (i + 1), "stone"),
    box(`ballcourt-step-e${i}`, 40 + 1.25 * i, 152.5, 47.5, 180.5, 0, 0.5 * (i + 1), "stone"),
  ]),
  { id: "ballcourt-alley", position: [36.8, 0, 166.4], size: [6.4, 0, 28.4], material: "sand" },
  { id: "ballcourt-marker-n", position: [36.8, 0, 156.4], size: [1.5, 0, 1.5], material: "stone" },
  { id: "ballcourt-marker-c", position: [36.8, 0, 166.4], size: [1.5, 0, 1.5], material: "stone" },
  { id: "ballcourt-marker-s", position: [36.8, 0, 176.4], size: [1.5, 0, 1.5], material: "stone" },

  // Sacbe (causeway) toward Las Sepulturas, ~800 m east (OSM) — leads off the playable area
  { id: "sacbe", position: [176, 0, 15], size: [50, 0, 8], rotation: [0, 0.187, 0], material: "gravel" },
];

/** Game trails (dirt) connecting the main areas. */
export const PATHS: PathLine[] = [
  // From the visitor entrance (west) into the Great Plaza and up to Stela D
  { y: 0, width: 3, points: [[-150, 82], [-100, 80], [-62, 74], [-32, 66], [-22, 50], [-20, 30], [-8, 10], [-4, -12], [-2, -20]] },
  // Plaza loop past Stelae F and H
  { y: 0, width: 2.5, points: [[-8, 10], [14, 12], [26, 30], [24, 44], [14, 56]] },
  // 2: From the entrance trail down the west side of the middle plaza, west of the ball court
  // (the court itself stays off the trails), on to the Acropolis west stair.
  // Passes between Mound 7, the big ceiba and the Acropolis' northwest corner, then between
  // Mound 8 and the Acropolis, ending at the foot of the Acropolis' west stair (z 280–296).
  { y: 0, width: 3, points: [[-32, 66], [-42, 84], [-39, 101], [-30, 118], [-24, 136], [-20, 158], [-22, 182], [-22, 206], [-24, 221], [-34, 224.5], [-38, 236], [-39, 248], [-39, 276], [-54, 277], [-55, 288]] },
  // 3: South past Structure 4, then across the middle plaza to join trail 2
  { y: 0, width: 3, points: [[14, 56], [13, 90], [12, 102], [-4, 118], [-24, 136]] },
  // 4: Spur east across the Court of the Hieroglyphic Stairway, south of the ball court
  { y: 0, width: 2.5, points: [[-4, 210], [20, 208], [38, 205], [50, 204]] },
  // Across the West Court to Altar Q, then around Temple 16 to the East Court. Starts at the top
  // of the Acropolis' west stair (x −33, z 288) and curves north of Platform 13 (x −21…12 with
  // its east stair, z 321…342) and south of Temple 11's south stair (z ≤ 285): no stonework.
  { y: 12, width: 2.5, points: [[-33, 288], [-24, 296], [-8, 306], [12, 314], [30, 324], [43, 330]] },
  // 6: Along the foot of Temple 16 through the gap between it (base z 302) and Platform 25 /
  // the back of the Jaguar Stairway (z ≤ 297), both 2 m walls with no steps; then into the East
  // Court well clear of the two stone jaguars, and up to Temple 22.
  { y: 12, width: 2.5, points: [[30, 324], [44, 300], [60, 299.5], [91, 299.5], [98, 296], [106, 288], [112, 270], [106, 250]] },
  // 7: East ward: from the Great Plaza around the south end of the east stands to the sacbe,
  // passing between the northeast gallery and Mound 3
  { y: 0, width: 2.5, points: [[57, 62], [80, 52], [100, 40], [114, 19], [146, 17], [151, 20]] },
  // 8: East ward, south lane between the houses
  { y: 0, width: 2, points: [[100, 40], [104, 70], [100, 100], [90, 118]] },
  // 9: West ward lane, off trail 2 (between Mound 7 and Mound 8, west of the real platforms)
  { y: 0, width: 2, points: [[-38, 236], [-60, 231], [-82, 231], [-102, 236], [-108, 262], [-110, 290], [-106, 312]] },
  // Last (appended so walker path indices stay the same): the dirt road from the arrival area,
  // where the jeep is parked, to the entrance gate.
  { y: 0, width: 3.5, points: [[-177, 80.7], [-160, 80.7], [-150, 81.5]] },
];

/** Lawns kept open (no trees, short grass only). [minX, minZ, maxX, maxZ] */
export const OPEN_AREAS: [number, number, number, number][] = [
  [-50, -24, 44, 62], // Great Plaza
  [-40, 78, 44, 148], // Middle plaza
  [4, 148, 66, 186], // Ball court
  [-28, 186, 58, 232], // Court of the Hieroglyphic Stairway
  [-24, 286, 50, 350], // West Court
  [90, 250, 140, 320], // East Court
];

/** Trees placed by hand. kind: "ceiba" (huge, flat crown) | "fig" | "tree". */
export const FIXED_TREES: { position: [number, number]; kind: "ceiba" | "fig" | "tree"; note?: string }[] = [
  { position: [-28.2, 228.5], kind: "ceiba", note: "OSM node 3878873479 'Guanacaste tree'" },
  { position: [-62, -40], kind: "ceiba" },
  { position: [60, 70], kind: "ceiba" },
  { position: [-48, 176], kind: "fig" },
  { position: [72, 152], kind: "fig" },
  { position: [128, 330], kind: "ceiba" },
];

export const MONUMENTS: Monument[] = [
  // Great Plaza (OSM positions). Heights and widths are est.
  { id: "stela-d", kind: "stela", position: [-0.9, -25.1], height: 4, width: 1 },
  { id: "altar-d", kind: "altar", position: [-0.9, -21.8], height: 1, width: 2 },
  { id: "stela-c", kind: "stela", position: [0, 0], height: 3.5, width: 1 },
  { id: "altar-c", kind: "altar", position: [0, 3.5], height: 1, width: 2 },
  { id: "stela-b", kind: "stela", position: [-9.4, 16.4], height: 3.5, width: 1 },
  { id: "stela-f", kind: "stela", position: [24, 18.4], height: 3.5, width: 1 },
  { id: "altar-g", kind: "altar", position: [24.5, 28.1], height: 1, width: 2 },
  { id: "stela-4", kind: "stela", position: [-16.5, 32.2], height: 3.5, width: 1, rotY: Math.PI / 2 },
  { id: "altar-4", kind: "altar", position: [-13.4, 32.2], height: 1, width: 1.5 },
  { id: "stela-h", kind: "stela", position: [29.7, 45.7], height: 3.5, width: 1, rotY: -Math.PI / 2 },
  { id: "stela-a", kind: "stela", position: [-16.6, 48.4], height: 3.5, width: 1, rotY: Math.PI / 2 },
  { id: "stela-i", kind: "stela", position: [50.2, 53.4], height: 3, width: 1 },
  { id: "stela-e", kind: "stela", position: [-68.6, 22.4], baseY: 4.8, height: 3, width: 1, rotY: Math.PI / 2 },
  { id: "stela-j", kind: "stela", position: [153.9, 56.9], height: 3, width: 1 },
  { id: "stela-3", kind: "stela", position: [-0.5, 94.5], height: 3, width: 1 },
  { id: "altar-k", kind: "altar", position: [-47.6, 116], height: 1, width: 1.5 },
  { id: "stela-2", kind: "stela", position: [36.8, 130.6], baseY: 2.5, height: 3, width: 1 },
  { id: "altar-l", kind: "altar", position: [36.8, 127.5], baseY: 2.5, height: 1, width: 1.5 },
  { id: "stela-1", kind: "stela", position: [4.1, 170.3], height: 3, width: 1 },

  // Court of the Hieroglyphic Stairway
  { id: "stela-m", kind: "stela", position: [55.1, 204.9], height: 3.5, width: 1, rotY: -Math.PI / 2 },
  { id: "altar-m", kind: "altar", position: [52.3, 204.9], height: 1, width: 1.5 },
  { id: "stela-n", kind: "stela", position: [15.4, 229.6], height: 3.5, width: 1, rotY: Math.PI },
  { id: "altar-o", kind: "altar", position: [-41.7, 212.4], baseY: 1.5, height: 1, width: 1.5 },

  // Acropolis
  { id: "stela-p", kind: "stela", position: [42.6, 307.2], baseY: ACROPOLIS_TOP, height: 3, width: 1 },
  // Altar Q: in front of Temple 16's west stair (position est.). ≈ 1.2 × 1.2 × 0.76 m.
  { id: "altar-q", kind: "altar", position: [45, 330], baseY: ACROPOLIS_TOP, height: 1, width: 1.5 },
];

/**
 * Rosalila (late 6th century, Asociación Copán), buried intact inside Temple 16. Three levels,
 * ~12.9 m tall, base 18.5 × 12.5 m, main façade to the west. The model follows the full-size
 * replica in the Copán Sculpture Museum (photos on Wikimedia Commons): see `rosalilaArt.ts`.
 * In the game it stands in a chamber inside Temple 16 (the real tunnels are much narrower),
 * with room in front of the west façade to see it whole, reached by a tunnel from the East
 * Court near the tunnel entrances mapped in OpenStreetMap. The chamber stays inside the 4th
 * terrace of the mound (x 60.5–83.5 at that height) so the outside isn't darkened.
 */
export const ROSALILA = {
  /** Center of the building's base [x, z]; the west façade faces −x. */
  center: [75.75, 330] as [number, number],
  baseY: ACROPOLIS_TOP,
  /** Chamber as [minX, maxX, minZ, maxZ] and its height. */
  chamber: { x0: 61.5, x1: 82.5, z0: 312, z1: 348, height: 15 },
  /** Tunnel along x at this z, from Temple 16's east face to the chamber. */
  tunnel: { z: 316, width: 2.5, height: 3.5, fromX: 92, toX: 82.5 },
  /** Façade width (north–south) and depth (east–west) of the first level. */
  width: 18.5,
  depth: 12.5,
};

/** Labels for the minimap. */
export const MAP_LABELS: { position: [number, number]; text: L10n }[] = [
  { position: [-5, 5], text: { es: "Gran Plaza", en: "Great Plaza" } },
  { position: [-140, 74], text: { es: "Entrada", en: "Entrance" } },
  { position: [36.8, 146], text: { es: "Juego de Pelota", en: "Ball Court" } },
  { position: [12, 196], text: { es: "Escalinata", en: "Stairway" } },
  { position: [13, 305], text: { es: "Patio Occ.", en: "West Court" } },
  { position: [116, 300], text: { es: "Patio Or.", en: "East Court" } },
  { position: [170, -5], text: { es: "→ Las Sepulturas", en: "→ Las Sepulturas" } },
  { position: [100, -6], text: { es: "Barrio este", en: "East ward" } },
  { position: [-100, 228], text: { es: "Barrio oeste", en: "West ward" } },
];
