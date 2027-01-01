// Dynamic point lights on the voxel world. The world's shaders don't see three.js lights: they read
// this pool (shared.dyn* in src/voxel/material.ts). The strongest MAX_LIGHTS near the camera win.
import { Color, Vector3, type Camera } from "three";
import { MAX_LIGHTS, shared } from "../../voxel/material";
import type { System } from "../core/system";
import { getPhase } from "../core/session";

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
const blank = (): Light => ({ pos: new Vector3(), color: new Color(), intensity: 0, radius: 1, age: 0 });
const flashes = Array.from({ length: MAX_LIGHTS }, blank);
const moving = Array.from({ length: MAX_LIGHTS }, blank);
const ranked = Array.from({ length: MAX_LIGHTS }, () => ({ score: 0, light: blank(), power: 0 }));
let delta = 0;

function write(l: Light, s: LightSpec) {
  l.pos.copy(s.pos);
  l.color.set(s.color);
  l.intensity = s.intensity;
  l.radius = s.radius;
  l.age = 0;
  return l;
}

/** A light that fades out by itself. */
export function flashLight(s: LightSpec & { life: number }) {
  let slot = flashes[0];
  for (const flash of flashes) {
    if (!flash.life || flash.age >= flash.life) {
      slot = flash;
      break;
    }
    if (flash.age / flash.life > slot.age / (slot.life || 1)) slot = flash;
  }
  write(slot, s).life = s.life;
}
/** A light that stays: move or dim the returned object freely, and remove it when done. */
export function addLight(s: LightSpec): Light {
  const l = write(blank(), s);
  lights.add(l);
  return l;
}
export const removeLight = (l: Light) => void lights.delete(l);

export function trackProjectile(camera: Camera, s: LightSpec) {
  let slot = moving[0];
  for (const candidate of moving) {
    if (!candidate.intensity) {
      slot = candidate;
      break;
    }
    if (candidate.pos.distanceToSquared(camera.position) > slot.pos.distanceToSquared(camera.position))
      slot = candidate;
  }
  if (!slot.intensity || s.pos.distanceToSquared(camera.position) < slot.pos.distanceToSquared(camera.position))
    write(slot, s);
}

export const lightSystem: System = {
  frame(dt) {
    delta = getPhase() === "playing" ? dt : 0;
  },
  reset() {
    lights.clear();
    for (const flash of flashes) flash.life = 0;
    for (const light of moving) light.intensity = 0;
    shared.dynCount.value = 0;
  },
};

export function uploadLights(camera: Camera, low: boolean) {
  const limit = low ? 3 : MAX_LIGHTS;
  let count = 0;
  function rank(light: Light, power: number) {
    if (power <= 0 || light.radius <= 0) return;
    const score = power / (1 + light.pos.distanceTo(camera.position) / light.radius);
    let i = count;
    while (i > 0 && score > ranked[i - 1].score) i--;
    if (i >= limit) return;
    const entry = ranked[Math.min(count, limit - 1)];
    for (let j = Math.min(count, limit - 1); j > i; j--) ranked[j] = ranked[j - 1];
    entry.score = score;
    entry.light = light;
    entry.power = power;
    ranked[i] = entry;
    count = Math.min(count + 1, limit);
  }
  for (const light of lights) rank(light, light.intensity);
  for (const light of moving) {
    rank(light, light.intensity);
    light.intensity = 0;
  }
  for (const light of flashes) {
    if (!light.life || light.age >= light.life) continue;
    rank(light, light.intensity * (1 - light.age / light.life));
    light.age += delta;
  }
  for (let i = 0; i < count; i++) {
    const { light: l, power } = ranked[i];
    shared.dynPos.value[i].set(l.pos.x, l.pos.y, l.pos.z, l.radius);
    shared.dynColor.value[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(power);
  }
  shared.dynCount.value = count;
}
