import { flyer } from "./flyer";
import { heavy } from "./heavy";
import { ranged } from "./ranged";
import type { Material } from "three";
import { createRig } from "./rig";
import { rusher } from "./rusher";

export const profiles = {
  ascua: { sculpt: rusher, scale: .1, windup: .45, radius: .62, height: 1.4, weakRadius: .38 },
  astilla: { sculpt: ranged, scale: .094, windup: .7, radius: .48, height: 2.12, weakRadius: .31 },
  puas: { sculpt: flyer, scale: .089, windup: .63, radius: .51, height: 1.26, weakRadius: .27 },
  caldera: { sculpt: heavy, scale: .109, windup: .92, radius: 1.12, height: 2.88, weakRadius: .45 },
} as const;

export type Kind = keyof typeof profiles;

export function createCreature(kind: Kind, skin: Material) {
  const profile = profiles[kind];
  return createRig(profile.sculpt, profile.scale, profile.windup, skin);
}
