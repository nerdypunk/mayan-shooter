// What each projectile kind looks like (ProjectileSpec.kind).
export interface ProjectileLook {
  /** Cube size (m). */
  size: number;
  color: string;
  /** Light it casts on the world. */
  light?: { intensity: number; radius: number };
}
export const PROJECTILE_LOOKS: Record<string, ProjectileLook> = {
  default: { size: 0.31, color: "#ff5025", light: { intensity: 1.7, radius: 6 } },
  astilla: { size: 0.26, color: "#ff3a25", light: { intensity: 1.5, radius: 5 } },
  puas: { size: 0.24, color: "#ff298a", light: { intensity: 1.6, radius: 5 } },
  caldera: { size: 0.5, color: "#ff831e", light: { intensity: 2.5, radius: 8 } },
  eclipse: { size: 0.4, color: "#36ffcf", light: { intensity: 2.8, radius: 8 } },
};
