// What the player steps on or a bullet hits, worked out from the site's layout.
import type { Vector3 } from "three";
import { FIXED_TREES, PATHS } from "../../world/siteData";
import { loadTerrain, sampleHeight, type TerrainGrid } from "../../world/terrainData";
import { PLAYER_FEET } from "../player/player";

export type Surface = "stone" | "earth" | "grass" | "wood";

let terrain: TerrainGrid | null = null;
void loadTerrain().then((t) => void (terrain = t));

function onPath(x: number, z: number) {
  return PATHS.some(({ points, width }) =>
    points.some(([x1, z1], i) => {
      if (!i) return false;
      const [x0, z0] = points[i - 1];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const k = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(x - x0 - dx * k, z - z0 - dz * k) < width / 2;
    }),
  );
}

/** With a normal: where a shot landed. Without: the player's capsule centre, so what is underfoot. */
export function surfaceAt(p: Vector3, normal?: Vector3): Surface {
  const wall = normal && normal.y < 0.6;
  if (wall) return FIXED_TREES.some(({ position: [x, z] }) => Math.hypot(p.x - x, p.z - z) < 2.5) ? "wood" : "stone";
  const y = normal ? p.y : p.y - PLAYER_FEET;
  // Anything built stands above the natural ground.
  if (!terrain || y - sampleHeight(terrain, p.x, p.z) > 0.35) return "stone";
  return onPath(p.x, p.z) ? "earth" : "grass";
}
