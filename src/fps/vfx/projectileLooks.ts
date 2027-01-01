// What each projectile kind looks like (ProjectileSpec.kind).
export interface ProjectileLook {
  /** Radius of the burning lump, more or less (m). */
  size: number;
  color: string;
  /** Light it casts on the world. */
  light?: { intensity: number; radius: number };
}
export const PROJECTILE_LOOKS: Record<string, ProjectileLook> = {
  default: { size: 0.31, color: "#b3330c", light: { intensity: 1.7, radius: 6 } },
  astilla: { size: 0.26, color: "#9a2a0c", light: { intensity: 1.5, radius: 5 } },
  puas: { size: 0.24, color: "#7a160f", light: { intensity: 1.6, radius: 5 } },
  caldera: { size: 0.5, color: "#a33c0c", light: { intensity: 2.5, radius: 8 } },
  sacerdote: { size: 0.42, color: "#a8641a", light: { intensity: 2.4, radius: 7 } },
  eclipse: { size: 0.4, color: "#4f7466", light: { intensity: 2.8, radius: 8 } },
};
