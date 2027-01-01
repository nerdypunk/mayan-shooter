import { Color, MathUtils, Vector3, type Vector4 } from "three";
import { shared } from "../../voxel/material";

export const fieldBounds = { x: -180, z: -72, width: 384, depth: 464, scale: 5 };

let horizon: Uint8Array | null = null;
let fires: Vector4[] = [];

export function registerLighting(data: Uint8Array, sources: Vector4[]) {
  horizon = data;
  fires = sources;
  return () => {
    if (data !== horizon) return;
    horizon = null;
    fires = [];
  };
}

export function createLightProbe() {
  return {
    sky: new Color(),
    ground: new Color(),
    sun: new Color(),
    visibility: 1,
    sunDirection: new Vector3(),
    flashDirection: new Vector3(),
    amber: new Color(),
    jade: new Color(),
    amberDirection: new Vector3(),
    jadeDirection: new Vector3(),
    fire: new Color(),
    flash: new Color(),
    direction: new Vector3(),
  };
}

export function sampleLight(p: Vector3, out: ReturnType<typeof createLightProbe>) {
  let exposure = 1;
  out.visibility = 1;
  if (horizon) {
    const b = fieldBounds;
    const width = b.width * b.scale;
    const x = Math.floor((p.x - b.x) * b.scale);
    const z = Math.floor((p.z - b.z) * b.scale);
    if (x > 5 && x < width - 5 && z > 5 && z < b.depth * b.scale - 5) {
      const k = 4 * (x + z * width);
      let sun = 0;
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const off = (j * width + i) * 4;
          sun += MathUtils.smoothstep(p.y - horizon[k + off + 1] / 8, -0.32, 0.23);
          if (horizon[k + off * 5] / 8 > p.y) exposure -= 0.069;
        }
      out.visibility = sun / 9;
    }
  }
  out.sky.setRGB(0.249, 0.207, 0.22).multiplyScalar(exposure);
  out.ground.setRGB(0.136, 0.096, 0.107).multiplyScalar(exposure);
  out.sun.setRGB(0.45, 0.224, 0.099).multiplyScalar(out.visibility);
  out.sunDirection.copy(shared.sunDirection.value);
  out.amber.setRGB(0, 0, 0);
  out.jade.setRGB(0, 0, 0);
  out.amberDirection.copy(out.sunDirection);
  out.jadeDirection.copy(out.sunDirection);
  out.flashDirection.copy(out.sunDirection);
  out.fire.setRGB(0, 0, 0);
  out.flash.setRGB(0, 0, 0);
  out.direction.copy(shared.sunDirection.value);
  let amber = 0,
    jade = 0,
    flash = 0;
  for (let i = 0; i < fires.length; i++) {
    const l = fires[i];
    const x = l.x - p.x,
      y = l.y - p.y,
      z = l.z - p.z;
    const d2 = x * x + y * y + z * z;
    if (d2 >= 196) continue;
    const f = 0.97 + 0.056 * Math.sin(11 * shared.time.value + i * 4) + 0.042 * Math.sin(17 * shared.time.value + i);
    const intensity = (Math.abs(l.w) * (1 - d2 / 196) ** 2 * f) / (1.6 + d2);
    const c = l.w < 0 ? out.jade : out.amber;
    c.r += intensity * (l.w < 0 ? 0.067 : 1);
    c.g += intensity * (l.w < 0 ? 1 : 0.391);
    c.b += intensity * (l.w < 0 ? 0.83 : 0.102);
    if (l.w < 0 && intensity > jade) {
      out.jadeDirection.set(x, y, z).normalize();
      jade = intensity;
    } else if (l.w >= 0 && intensity > amber) {
      out.amberDirection.set(x, y, z).normalize();
      amber = intensity;
    }
  }
  out.fire.addColors(out.amber, out.jade);
  out.direction.copy(amber > jade ? out.amberDirection : out.jadeDirection);
  for (let i = 0; i < shared.dynCount.value; i++) {
    const l = shared.dynPos.value[i],
      color = shared.dynColor.value[i];
    const f = Math.max(0, 1 - Math.hypot(l.x - p.x, l.y - p.y, l.z - p.z) / l.w) ** 2;
    out.flash.r += color.x * f;
    out.flash.g += color.y * f;
    out.flash.b += color.z * f;
    const power = f * (color.x + color.y + color.z);
    if (power > flash) {
      out.flashDirection.set(l.x - p.x, l.y - p.y, l.z - p.z).normalize();
      flash = power;
    }
  }
  return out;
}
