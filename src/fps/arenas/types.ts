import type { L10n } from "../../i18n";
import type { PickupKind } from "../pickups/pickups";

/** Axis-aligned box: [minX, minY, minZ, maxX, maxY, maxZ] in world metres. */
export type Box = [number, number, number, number, number, number];

export interface SpawnPoint {
  /** By compass: "n", "sw"…; "high-…" = on top of something; "air-…" = flyers. */
  id: string;
  /** y = where to look down for the ground from (flyers appear right there). */
  at: [number, number, number];
  /** Flyers only use "air" points; everything else uses "ground". */
  type: "ground" | "air";
}

/** A place where a fight happens. What spawns in it is in encounters/waves.ts, under the same id. */
export interface ArenaDef {
  id: string;
  name: L10n;
  /** Walking into this starts the fight. Keep it at least 2 m inside the barriers. */
  trigger: Box;
  /** Closed while the fight lasts. They stop bodies, not bullets. */
  barriers: Box[];
  /** Closed from the start of the run until this arena is cleared: the way on. */
  exits: Box[];
  /** The way here from the previous arena (or the start), on the ground [x, y, z]: drawn as a trail. */
  approach: [number, number, number][];
  spawns: SpawnPoint[];
  pickups: { kind: PickupKind; amount: number; at: [number, number, number] }[];
}
