// What each projectile kind looks like (ProjectileSpec.kind).
export interface ProjectileLook {
  /** Cube size (m). */
  size: number;
  color: string;
  /** Light it casts on the world. */
  light?: { intensity: number; radius: number };
}
export const PROJECTILE_LOOKS: Record<string, ProjectileLook> = {
  default: { size: 0.3, color: "#ff7a3c", light: { intensity: 1, radius: 6 } },
};
