// Dynamic point lights on the voxel world. The world's shaders don't see three.js lights: they read
// this pool (shared.dyn* in src/voxel/material.ts). The strongest MAX_LIGHTS near the camera win.
import { Color, Vector3 } from "three";
import { MAX_LIGHTS, shared } from "../../voxel/material";
import type { System } from "../core/system";

export interface LightSpec {
  pos: Vector3;
  color: string;
  /** About 1 for a torch, 2 for a muzzle flash, 4 for an explosion. */
  intensity: number;
  /** Reaches zero here (m). */
  radius: number;
}
export interface Light {
  pos: Vector3;
  color: Color;
  intensity: number;
  radius: number;
  /** Seconds to fade out; undefined = until removed. */
  life?: number;
  age: number;
}

const lights = new Set<Light>();
const make = (s: LightSpec, life?: number): Light => ({ pos: s.pos.clone(), color: new Color(s.color), intensity: s.intensity, radius: s.radius, life, age: 0 });

/** A light that fades out by itself. */
export function flashLight(s: LightSpec & { life: number }) {
  lights.add(make(s, s.life));
}
/** A light that stays: move or dim the returned object freely, and remove it when done. */
export function addLight(s: LightSpec): Light {
  const l = make(s);
  lights.add(l);
  return l;
}
export const removeLight = (l: Light) => void lights.delete(l);

export const lightSystem: System = {
  frame(dt, _alpha, camera) {
    const ranked: { l: Light; power: number; score: number }[] = [];
    for (const l of lights) {
      l.age += dt;
      if (l.life !== undefined && l.age >= l.life) {
        lights.delete(l);
        continue;
      }
      const power = l.intensity * (l.life === undefined ? 1 : 1 - l.age / l.life);
      ranked.push({ l, power, score: power / (1 + l.pos.distanceTo(camera.position) / l.radius) });
    }
    ranked.sort((a, b) => b.score - a.score);
    const n = Math.min(MAX_LIGHTS, ranked.length);
    for (let i = 0; i < n; i++) {
      const { l, power } = ranked[i];
      shared.dynPos.value[i].set(l.pos.x, l.pos.y, l.pos.z, l.radius);
      shared.dynColor.value[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(power);
    }
    shared.dynCount.value = n;
  },
};
