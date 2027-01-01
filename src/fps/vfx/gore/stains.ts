// Blood on the ground and the walls. Every stain is one quad of a single draw call. Its shape is a smooth
// field baked once: raising the level of the blood in it makes pools spread and drips run down.
import {
  BufferGeometry, CustomBlending, DataTexture, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry,
  LinearFilter, LinearMipmapLinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, RedFormat, ShaderMaterial, Vector3,
} from "three";
import { clock } from "../../core/system";
import { raycast } from "../../core/physics";
import { light, lightGlsl, lightRows, STAINS } from "./light";

const TILE = 256, SIDE = 4;
const ROW = { pool: 0, splat: 1, spray: 2, drip: 3 } as const;
export type StainShape = keyof typeof ROW;

/** Level at which a stain has reached its full size. */
const FULL = 0.3;

function shapes() {
  const n = TILE * SIDE;
  const field = new Float32Array(n * n);
  let s = 9173;
  const rnd = () => (s = Math.imul(s ^ (s >>> 15), 2246822519) + 374761393 >>> 0) / 4294967296;
  /** A drop, optionally stretched along `angle`, in tile units (-1..1). Drops melt into each other. */
  const drop = (tile: number, row: number, x: number, y: number, r: number, peak = 1, angle = 0, long = 1) => {
    const cx = (tile + (x + 1) / 2) * TILE, cy = (row + (y + 1) / 2) * TILE, R = (r * TILE) / 2;
    const reach = Math.ceil(R * long), c = Math.cos(angle), q = Math.sin(angle);
    for (let j = Math.max(row * TILE + 3, Math.floor(cy - reach)); j <= Math.min((row + 1) * TILE - 4, cy + reach); j++)
      for (let i = Math.max(tile * TILE + 3, Math.floor(cx - reach)); i <= Math.min((tile + 1) * TILE - 4, cx + reach); i++) {
        const u = ((i - cx) * c + (j - cy) * q) / long, v = (j - cy) * c - (i - cx) * q;
        const d = Math.hypot(u, v) / R;
        if (d < 1) field[i + j * n] += peak * (1 - d * d) ** 2;
      }
  };
  /** A puddle: falls off slowly from the middle so it can spread, with a lobed border. */
  const puddle = (tile: number, row: number, x: number, y: number, size: number, rough: number) => {
    const waves = Array.from({ length: 7 }, (_, k) => [k + 2, rnd() * 6.28, (rough * (0.5 + rnd())) / (1 + k * 0.45)]);
    const cx = (tile + (x + 1) / 2) * TILE, cy = (row + (y + 1) / 2) * TILE;
    for (let j = row * TILE + 3; j < (row + 1) * TILE - 3; j++)
      for (let i = tile * TILE + 3; i < (tile + 1) * TILE - 3; i++) {
        const dx = ((i - cx) * 2) / TILE, dy = ((j - cy) * 2) / TILE, a = Math.atan2(dy, dx);
        let r = size;
        for (const [k, phase, amount] of waves) r += size * amount * Math.sin(a * k + phase);
        const d = Math.hypot(dx, dy) / r;
        if (d < 1.4) field[i + j * n] += Math.max(0, 1 - d * (1 - FULL));
      }
  };
  for (let t = 0; t < SIDE; t++) {
    puddle(t, 0, 0, 0, 0.66, 0.13);
    for (let i = 0; i < 9; i++) {
      const a = rnd() * 6.28, d = 0.35 + rnd() * 0.2;
      drop(t, 0, Math.cos(a) * d, Math.sin(a) * d, 0.16 + rnd() * 0.2, 0.3);
    }
    for (let i = 0; i < 16; i++) {
      const a = rnd() * 6.28, d = 0.72 + rnd() * 0.2;
      drop(t, 0, Math.cos(a) * d, Math.sin(a) * d, 0.015 + rnd() * 0.035, 0.8);
    }
    // Something burst right here: a torn middle and threads flung out of it.
    puddle(t, 1, 0, 0, 0.44, 0.24);
    for (let i = 0; i < 26; i++) {
      const a = rnd() * 6.28, d = 0.3 + rnd() * 0.3;
      drop(t, 1, Math.cos(a) * d, Math.sin(a) * d, 0.05 + rnd() * 0.12, 0.6, a, 1.2 + rnd() * 0.8);
    }
    for (let i = 0; i < 34; i++) {
      const a = rnd() * 6.28, reach = 0.35 + rnd() * 0.55;
      for (let d = 0.2; d < reach; d += 0.035 + rnd() * 0.04)
        drop(t, 1, Math.cos(a) * d, Math.sin(a) * d, 0.018 + 0.075 * (1 - d) * rnd(), 0.75, a, 1.5 + rnd());
      drop(t, 1, Math.cos(a) * reach, Math.sin(a) * reach, 0.022 + rnd() * 0.03, 0.95, a, 1.5);
    }
    // Came in at a low angle, along +y: dense at the start, long thin drops at the far end.
    for (let i = 0; i < 120; i++) {
      const k = rnd() ** 1.5, a = Math.PI / 2 + (rnd() + rnd() - 1) * 0.55, d = 0.1 + k * 1.65;
      const r = (0.07 * (1 - k) ** 1.4 + 0.013) * (0.6 + rnd() * 0.8);
      drop(t, 2, Math.cos(a) * d, -0.9 + Math.sin(a) * d, r, 0.85, a, 1.6 + k * 3.4);
    }
    // Against a wall: a splash in the upper half whose heavy drops run down.
    puddle(t, 3, 0, 0.42, 0.21, 0.24);
    for (let i = 0; i < 46; i++) {
      const a = rnd() * 6.28, d = 0.16 + rnd() * 0.4;
      drop(t, 3, Math.cos(a) * d * 1.3, 0.42 + Math.sin(a) * d * 0.9, 0.014 + rnd() * 0.035, 0.85, a, 1.2 + rnd() * 1.6);
    }
    for (let i = 0; i < 9; i++) {
      const x = (rnd() + rnd() - 1) * 0.55, top = 0.45 - Math.abs(x) * 0.3, long = 0.4 + rnd() * 0.85, w = 0.018 + rnd() * 0.014;
      let wobble = x;
      for (let y = 0; y < long; y += 0.012) {
        wobble += (rnd() - 0.5) * 0.004;
        // Each step down needs the blood to rise a little more: that is what makes it run.
        drop(t, 3, wobble, top - y, w * (y > long - 0.05 ? 1.45 : 1), 0.34 * (1 - (0.55 * y) / long));
      }
    }
  }
  const pixels = new Uint8Array(n * n);
  for (let i = 0; i < pixels.length; i++) pixels[i] = Math.min(1, field[i]) * 255;
  const map = new DataTexture(pixels, n, n, RedFormat);
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.anisotropy = 4;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

const material = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -6,
    uniforms: { probes: { value: lightRows }, field: { value: shapes() }, now: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 at, right, along;
      attribute vec4 clip, kind;
      attribute vec3 times;
      varying vec2 vUv, vPlace;
      flat varying vec3 vRight, vAlong;
      flat varying vec4 vKind;
      varying vec3 vWorld;
      flat varying vec3 vTimes;
      void main() {
        vec2 corner = mix(-clip.xy, clip.zw, position.xy);
        vUv = corner * .5 + .5;
        vRight = normalize(right);
        vAlong = normalize(along);
        vKind = kind;
        vTimes = times;
        vWorld = at + right * corner.x + along * corner.y;
        vPlace = corner * vec2(length(right), length(along));
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv, vPlace;
      flat varying vec3 vRight, vAlong;
      flat varying vec4 vKind; // tile, light row, seed, burnt
      varying vec3 vWorld;
      flat varying vec3 vTimes; // born, seconds to spread, leaves at
      uniform sampler2D field;
      uniform float now;
      ${lightGlsl}
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
      }
      float level(vec2 uv) {
        vec2 tile = vec2(mod(vKind.x, ${SIDE}.), floor(vKind.x / ${SIDE}.));
        return texture2D(field, (tile + clamp(uv, .012, .988)) / ${SIDE}.).r;
      }
      void main() {
        float age = now - vTimes.x;
        float grain = noise(vPlace * 9. + vKind.z * 40.), fine = noise(vPlace * 47. + vKind.z * 9.);
        float spread = 1. - pow(1. - clamp(age / vTimes.y, 0., 1.), 2.6);
        float need = mix(.8, ${FULL}, spread) + (grain - .5) * .05 + (fine - .5) * .03;
        float f = level(vUv);
        float soft = fwidth(f) + .012;
        float cover = smoothstep(need - soft, need + soft, f);
        if (cover < .01) discard;
        float deep = smoothstep(need, need + .2, f);
        // Slope of the blood's own surface, steep only near the border.
        vec2 e = vec2(.006, 0.);
        vec2 slope = vec2(smoothstep(need, need + .2, level(vUv + e.xy)) - smoothstep(need, need + .2, level(vUv - e.xy)),
                          smoothstep(need, need + .2, level(vUv + e.yx)) - smoothstep(need, need + .2, level(vUv - e.yx)));
        float dry = smoothstep(7., 38., age * (1.35 - .6 * deep));
        slope = slope * .9 + (vec2(noise(vPlace * 5. + 3.), noise(vPlace * 5. + 31.)) - .5) * .12 + (fine - .5) * .16 * dry;
        vec3 n = normalize(cross(vRight, vAlong) - vRight * slope.x - vAlong * slope.y);
        vec3 v = normalize(cameraPosition - vWorld);
        vec3 color = mix(vec3(.3, .011, .008), vec3(.1, .0035, .0035), deep);
        // Dries from the border in: brown, dull, and the ground starts to show through.
        color = mix(color, vec3(.06, .015, .009) * (.75 + .5 * grain), dry);
        color = mix(color, vec3(.009, .007, .006), vKind.w * (.5 + .5 * grain));
        vec3 shine;
        vec3 sum = lit(vKind.y, n, v, mix(70., 10., dry), shine);
        float alpha = cover * mix(.8 + .17 * deep, .62 + .24 * deep - .12 * fine, dry);
        alpha *= 1. - smoothstep(vTimes.z - 4., vTimes.z, now);
        float wet = (1. - dry) * (1. - .8 * vKind.w);
        gl_FragColor = vec4((color * sum + shine * mix(.015, .5, wet) * (.4 + .6 * deep)) * alpha, alpha);
        #include <colorspace_fragment>
      }`,
  });

const up = new Vector3(0, 1, 0), side = new Vector3(), ahead = new Vector3(), from = new Vector3(), back = new Vector3(), lift = new Vector3();

export class Stains {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private geometry = new InstancedBufferGeometry();
  private next = 0;
  private attributes: InstancedBufferAttribute[];

  constructor() {
    const g = this.geometry;
    g.setAttribute("position", new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.attributes = ([["at", 3], ["right", 3], ["along", 3], ["clip", 4], ["kind", 4], ["times", 3]] as const).map(([name, width]) => {
      const a = new InstancedBufferAttribute(new Float32Array(STAINS * width), width).setUsage(DynamicDrawUsage);
      g.setAttribute(name, a);
      return a as InstancedBufferAttribute;
    });
    g.instanceCount = 0;
    this.mesh = new Mesh(g, material());
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  /**
   * `toward` is where the blood was going: sprays point there. `size` is the half width in metres and
   * `spread` the seconds it takes to reach it. It never hangs over an edge: it is cut where the surface ends.
   */
  add(shape: StainShape, point: Vector3, normal: Vector3, size: number, o: { toward?: Vector3; spread?: number; long?: number; burnt?: number } = {}) {
    const flat = Math.abs(normal.y) > 0.7;
    if (shape === "drip") ahead.copy(up);
    else if (o.toward) ahead.copy(o.toward);
    else ahead.set(Math.random() - 0.5, flat ? 0 : Math.random() - 0.5, Math.random() - 0.5);
    ahead.addScaledVector(normal, -ahead.dot(normal));
    if (ahead.lengthSq() < 1e-4) ahead.set(1, 0, 0).addScaledVector(normal, -normal.x);
    if (ahead.lengthSq() < 1e-4) ahead.set(0, 0, 1);
    ahead.normalize();
    side.crossVectors(ahead, normal).normalize();
    const long = size * (o.long ?? 1);
    // A splash covers the loose flagstones, which stand a few centimetres proud of the ground; a pool flows around them.
    lift.copy(point).addScaledVector(normal, (flat && shape !== "pool" ? 0.06 : 0.014) + (this.next % 8) * 0.0015);
    // A spray starts where it landed and goes on from there; drips hang below the splash.
    if (shape === "spray") lift.addScaledVector(ahead, long * 0.8);
    if (shape === "drip") lift.addScaledVector(ahead, -long * 0.42);
    const clip = [1, 1, 1, 1];
    back.copy(normal).negate();
    const steps = size > 0.5 ? 4 : 2;
    [[side, -size], [ahead, -long], [side, size], [ahead, long]].forEach(([axis, reach], i) => {
      for (let k = 1; k <= steps; k++) {
        from.copy(lift).addScaledVector(axis as Vector3, ((reach as number) * (k - 0.25)) / steps).addScaledVector(normal, 0.25);
        const hit = raycast(from, back, 0.36);
        if (hit && hit.distance > 0.16) continue;
        clip[i] = (k - 1) / steps + 0.02;
        break;
      }
    });
    const i = this.next;
    this.next = (i + 1) % STAINS;
    light(i, lift.clone().addScaledVector(normal, 0.3), true);
    const [at, right, along, cut, kind, times] = this.attributes;
    at.setXYZ(i, lift.x, lift.y, lift.z);
    right.setXYZ(i, side.x * size, side.y * size, side.z * size);
    along.setXYZ(i, ahead.x * long, ahead.y * long, ahead.z * long);
    cut.setXYZW(i, clip[0], clip[1], clip[2], clip[3]);
    kind.setXYZW(i, ROW[shape] * SIDE + Math.floor(Math.random() * SIDE), i, Math.random(), o.burnt ?? 0);
    times.setXYZ(i, clock.time, o.spread ?? 0.12, clock.time + 90);
    for (const a of this.attributes) {
      a.addUpdateRange(i * a.itemSize, a.itemSize);
      a.needsUpdate = true;
    }
    this.geometry.instanceCount = Math.max(this.geometry.instanceCount, i + 1);
  }

  frame() {
    this.mesh.material.uniforms.now.value = clock.time;
  }
  clear() {
    this.geometry.instanceCount = this.next = 0;
  }
}
