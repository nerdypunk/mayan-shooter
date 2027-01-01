import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Slab } from "./layout";
import { random } from "./textures";
import { ARRIVAL, BOUNDS, FIXED_TREES, OPEN_AREAS, PATHS } from "../../../world/siteData";
import { buildGreybox } from "../../../world/buildGreybox";
import { fieldBounds } from "../../lighting/probe";

type V = T.Vector3;
const pt = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const tau = 2 * Math.PI;
const trees = [
  [48, 173.5, 22, 8.4],
  [20, 175.5, 22, 8.6],
  [7, 190.7, 24, 10],
  [56, 190.7, 18, 9],
  [55, 154, 17, 8],
  [19, 158, 22, 9],
  [10.5, 165, 24, 11],
  [62, 174, 20, 10],
  [32, 190.75, 23, 8],
  [47, 190.75, 16, 7],
  [20, 247, 26, 9],
  [43, 251, 25, 11],
  [33, 243, 30, 12],
  [49, 240, 33, 14],
  [50, 248, 30, 10],
  [92, 174, 21, 9],
  [78, 165, 31, 11],
];

class Batch {
  positions: number[] = [];
  uv: number[] = [];
  colors: number[] = [];
  indices: number[] = [];
  quad(a: V, b: V, c: V, d: V, shade: number, kind = 0, tip = shade) {
    const i = this.positions.length / 3;
    for (const v of [a, b, c, d]) this.positions.push(v.x, v.y, v.z);
    this.uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    for (const v of [shade, shade, tip, tip]) this.colors.push(v, kind, 0);
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    g.setIndex(this.indices);
    return g;
  }
}

class Grove {
  tiles = new Map<number, Batch>();
  quad(...args: Parameters<Batch["quad"]>) {
    const a = args[0];
    const id = Math.floor(a.x / 64) + 32 * Math.floor(a.z / 64);
    let batch = this.tiles.get(id);
    if (!batch) this.tiles.set(id, (batch = new Batch()));
    batch.quad(...args);
  }
  meshes() {
    const geometries = Array.from(this.tiles.values(), (batch) => batch.geometry());
    this.tiles.clear();
    return geometries;
  }
}

function onTrail(x: number, z: number) {
  return PATHS.some(({ points }) =>
    points.some(([u, v], i) => {
      if (!i) return false;
      const dx = points[i - 1][0] - u,
        dz = points[i - 1][1] - v;
      const t = T.MathUtils.clamp(((x - u) * dx + (z - v) * dz) / (dx * dx + dz * dz), 0, 1);
      return (x - u - t * dx) ** 2 + (z - v - t * dz) ** 2 < 25;
    }),
  );
}

export function forest(low: boolean) {
  const bark = new Grove(),
    foliage = new Grove(),
    crowns: Slab[] = [];
  let blades: Grove | Batch = new Grove();
  const r = random(721);
  function limb(a: V, b: V, base: number, top: number, sides: number) {
    const axis = b.clone().sub(a).normalize();
    const u = axis
        .clone()
        .cross(pt(0.1, 0, 1))
        .normalize(),
      v = axis.clone().cross(u);
    const offset = (i: number) =>
      u
        .clone()
        .multiplyScalar(Math.cos((tau * i) / sides))
        .addScaledVector(v, Math.sin((tau * i) / sides));
    for (let i = 0; i < sides; i++) {
      const p = offset(i),
        q = offset(i + 1);
      const shade = 0.46 + 0.45 * Math.max(0, p.x * 0.7 + p.z * 0.4 + p.y * 0.5) + 0.23 * r();
      bark.quad(
        a.clone().addScaledVector(p, base),
        a.clone().addScaledVector(q, base),
        b.clone().addScaledVector(q, top),
        b.clone().addScaledVector(p, top),
        shade,
        0,
        shade * 1.12,
      );
    }
  }
  function spray(p: V, w: number, h: number, angle: number, light: number) {
    const u = pt(Math.cos(angle) * w, 0, Math.sin(angle) * w);
    const v = pt(-u.z * (r() - 0.5), h, u.x * (r() - 0.5));
    foliage.quad(
      p.clone().sub(u).sub(v),
      p.clone().add(u).sub(v),
      p.clone().add(u).add(v),
      p.clone().sub(u).add(v),
      light * 0.32,
      r(),
      light * 1.45,
    );
  }
  function vine(p: V, q: V, drop: number) {
    const count = Math.ceil((p.distanceTo(q) + 2 * drop) / 0.24);
    let last = p;
    for (let i = 1; i <= count; i++) {
      const t = i / count;
      const b = p.clone().lerp(q, t);
      b.y -= 4 * drop * t * (1 - t);
      b.x += 0.065 * Math.sin(t * 8);
      b.z += 0.07 * Math.cos(t * 7);
      const width = 0.018 + 0.015 * r();
      const w = pt(width, 0, width * 0.72);
      blades.quad(last.clone().sub(w), last.clone().add(w), b.clone().add(w), b.clone().sub(w), 0.38, 1);
      if (r() < 0.62) spray(b, 0.06 + r() * 0.084, 0.13 + r() * 0.12, r() * tau, 0.75);
      last = b;
    }
  }
  function ceiba(x: number, z: number, height: number, radius: number, hero: boolean, y = 0) {
    const a = pt(x, y - 0.2, z),
      b = pt(x + r() - 0.5, y + height * 0.34, z + r() - 0.5),
      c = pt(b.x + r() - 0.5, y + height * 0.59, b.z + r() - 0.5);
    const rad = height * 0.031;
    limb(a, b, rad * 1.58, rad, hero ? 10 : 5);
    limb(b, c, rad, rad * 0.85, hero ? 10 : 5);
    for (let k = 0; k < (hero ? 8 : 4); k++) {
      let base = a.clone();
      base.y = y + rad * 0.41;
      let angle = k * 2.4;
      for (let i = 1; i <= 4; i++) {
        angle += r() - 0.5;
        const end = base.clone().add(pt(Math.cos(angle) * rad * 1.3, 0, Math.sin(angle) * rad * 1.3));
        end.y = y + rad * (0.18 - i * 0.056);
        limb(base, end, rad * (5 - i) * 0.1, rad * (4.2 - i) * 0.1, 4);
        base = end;
      }
    }
    if (hero)
      for (let i = 0; i < 7; i++) {
        const dir = (i * tau) / 7;
        limb(pt(x + rad * 3 * Math.cos(dir), y, z + rad * 3 * Math.sin(dir)), b, rad * 0.72, rad * 0.4, 4);
      }
    const shade = 0.48 + r() * 0.62;
    const count = hero ? 9 : low ? 4 : 6;
    const tips: V[] = [];
    for (let i = 0; i < count; i++) {
      const angle = (i * tau) / count + r() * 0.39;
      const reach = (i === 0 ? 0.1 : 0.45 + 0.46 * r()) * radius;
      const tip = pt(
        c.x + reach * Math.cos(angle),
        y + height * (0.9 + 0.11 * r()) - reach * 0.18,
        c.z + reach * Math.sin(angle),
      );
      const elbow = tip.clone().lerp(c, 0.57);
      elbow.y += height * 0.07 * r();
      limb(c, elbow, rad * 0.69, rad * 0.38, hero ? 6 : 4);
      limb(elbow, tip, rad * 0.39, rad * 0.09, 4);
      const w = radius * ((hero ? 0.24 : 0.43) + r() * 0.15);
      crowns.push([tip.x, tip.y, tip.z, w * 2, w, w * 2]);
      for (let j = 0; j < (hero ? (low ? 6 : 12) : low ? 2 : 4); j++) {
        const p = pt(tip.x + (r() - 0.5) * w * 1.4, tip.y + (r() - 0.5) * w * 0.7, tip.z + (r() - 0.5) * w * 1.4);
        const extent = w * (0.65 + r() * 0.54);
        spray(p, extent, extent * (0.45 + r() * 0.32), tau * r(), shade * (0.57 + r() * 0.7));
        if (hero && !low && j % 3 === 0) limb(elbow, p, rad * 0.18, 0.025, 4);
      }
      if (hero && r() < 0.85) {
        const end = tip.clone().add(pt(r() - 0.5, -height * (0.22 + r() * 0.47), r() - 0.5));
        vine(tip, end, 0);
        if (i && r() < 0.58) vine(tip, tips[i - 1], height * (0.14 + r() * 0.19));
      }
      tips.push(tip);
    }
    if (hero) {
      for (let k = 0; k < 3; k++) {
        let last = a;
        for (let i = 1; i <= 35; i++) {
          const t = i / 35,
            angle = 6.9 * t + k * 2.1;
          const pos = a
            .clone()
            .lerp(b, t)
            .add(pt(Math.cos(angle) * rad * (1.52 - 0.5 * t), 0, Math.sin(angle) * rad * (1.52 - 0.5 * t)));
          vine(last, pos, 0);
          if (i % 2 === 0) spray(pos, 0.19, 0.39, k, 0.8);
          last = pos;
        }
      }
    }
  }
  const { shapes, monuments } = buildGreybox();
  const solids = shapes.filter((s) => !s.carve && s.size[1] > 0);
  function surface(x: number, z: number, pad = 0) {
    let y = 0;
    for (const s of solids) {
      if (Math.abs(s.position[0] - x) > s.size[0] * 0.5 + pad || Math.abs(s.position[2] - z) > s.size[2] * 0.5 + pad)
        continue;
      if (s.erode || s.rotation || s.material === "stair" || s.material === "glyph") return -1;
      y = Math.max(y, s.position[1] + s.size[1] * 0.5);
    }
    return y;
  }
  for (const [x, z, h, w] of trees) {
    const y = surface(x, z);
    if (y === 0 || y === 12) ceiba(x, z, h, w, true, y);
  }
  for (const {
    position: [x, z],
    kind,
  } of FIXED_TREES) {
    const y = surface(x, z);
    if (y >= 0) ceiba(x, z, kind === "ceiba" ? 31 : 23, 13, true, y);
  }
  const ring = random(453);
  const { minX, minZ, maxX, maxZ } = BOUNDS;
  const spacing = low ? 14 : 11;
  for (let j = minZ - 17; j < maxZ + 16; j += spacing)
    for (let i = minX - 42; i < maxX + 16; i += spacing) {
      const x = i + ring() * spacing * 0.9,
        z = j + ring() * spacing * 0.9;
      const edge = Math.max(minX - x, x - maxX, minZ - z, z - maxZ);
      const east = x > 146 && z > 219;
      if (x < minX && z > ARRIVAL.minZ - 3 && z < ARRIVAL.maxZ + 3 && x > ARRIVAL.minX - 4) continue;
      const height = 11 + ring() * 19 + 4 * Math.sin(x * 0.07 + z * 0.05);
      const radius = height * (0.33 + ring() * 0.18);
      if (edge < 0 && !east) {
        if (
          ring() > (edge > -34 ? 0.72 : 0.36) ||
          OPEN_AREAS.some(([x0, z0, x1, z1]) => x > x0 - 2 && z > z0 - 2 && x < x1 + 2 && z < z1 + 2)
        )
          continue;
        if (onTrail(x, z) || monuments.some((m) => Math.hypot(m.position[0] - x, m.position[2] - z) < 4)) continue;
      }
      if (surface(x, z, 2) !== 0) continue;
      ceiba(x, z, height, radius, false);
      const dense = east || edge > 0;
      for (let k = 0; k < (dense ? 9 : 3); k++) {
        const p = pt(x + (r() - 0.5) * 9, 0, z + (r() - 0.5) * 9);
        const w = (dense ? 1.6 : 0.52) + r() * (dense ? 3.6 : 1.2);
        p.y = w * 0.58;
        spray(p, w, w * 0.85, r() * tau, 0.72);
        spray(p, w, w * 0.82, r() * tau, 0.83);
      }
    }
  for (let j = minZ - 120; j < maxZ + 120; j += 10)
    for (let i = minX - 120; i < maxX + 120; i += 10) {
      const x = i + ring() * 10,
        z = j + ring() * 10;
      const edge = Math.max(minX - x, x - maxX, minZ - z, z - maxZ);
      if (edge < 16 || (x < minX && x > ARRIVAL.minX - 10 && z > ARRIVAL.minZ - 9 && z < ARRIVAL.maxZ + 9)) continue;
      const hill = 1.1 + 0.32 * Math.sin(0.051 * x + 0.016 * z) + 0.27 * Math.sin(0.047 * z - 0.024 * x);
      const h = 15 + ring() * 15 + hill * (edge - 16) * 0.27;
      const w = 7 + ring() * 7;
      const angle = ring() * tau;
      const tone = 0.27 + ring() * 0.53;
      for (let k = 0; k < 2; k++) {
        const a = angle + k * Math.PI * 0.5;
        spray(pt(x, h, z), w, 5 + ring() * 5, a, tone);
        spray(pt(x, h * 0.43, z), w, h * 0.68, a, 0.3);
      }
    }
  function tuft(x: number, y: number, z: number, s: number, flower: boolean) {
    const tone = 0.45 + r() * 0.55;
    for (let j = 0; j < (low ? 6 : 11); j++) {
      const ox = x + s * (r() - 0.5) * 1.35,
        oz = z + s * (r() - 0.5) * 1.35;
      const h = s * (0.55 + r() * 0.68),
        w = 0.013 + s * 0.038;
      const t = pt(ox + (r() - 0.5) * s * 0.76, y + h, oz + (r() - 0.5) * s * 0.76);
      const dx = w * Math.sin(j),
        dz = w * Math.cos(j);
      blades.quad(
        pt(ox - dx, y, oz - dz),
        pt(ox + dx, y, oz + dz),
        pt(t.x + dx * 0.62, t.y, t.z + dz * 0.62),
        pt(t.x - dx * 0.62, t.y, t.z - dz * 0.62),
        tone * 0.22,
        0,
        tone,
      );
      if (flower && j % 3 === 0)
        blades.quad(
          t.clone().add(pt(-0.04, 0, 0)),
          t.clone().add(pt(0.04, 0, 0)),
          t.clone().add(pt(0.04, 0.055, 0)),
          t.clone().add(pt(-0.04, 0.055, 0)),
          1,
          2,
        );
    }
  }
  for (const sign of [-1, 1]) {
    for (let i = 0; i < (low ? 110 : 235); i++) {
      const x = 36.8 + sign * (2.55 + r() * 8),
        z = 143 + r() * 9.34;
      tuft(x, 0, z, 0.09 + r() * 0.28, r() < 0.06);
    }
    for (let i = 0; i < 110; i++)
      tuft(36.8 + sign * (3.45 + r() * 13), 0, 180.5 + r() * 13, 0.12 + r() * 0.35, r() < 0.09);
    for (let i = 0; i < 100; i++)
      tuft(36.8 + sign * (10.05 + r() * 0.42), 3, 152.6 + r() * 27, 0.1 + r() * 0.27, false);
    for (let i = 0; i < 14; i++) {
      const x = 36.8 + sign * (10.8 + r() * 2),
        y = 3 + r() * 0.48,
        z = 154 + r() * 25;
      for (let j = 0; j < 11; j++) {
        const a = (j * tau) / 11;
        spray(pt(x + 0.45 * Math.cos(a), y + 0.46 + r() * 0.34, z + 0.45 * Math.sin(a)), 0.67, 0.54, a + 0.8, 0.7);
      }
    }
  }
  for (const [x, z] of [
    [41.6, 151.4],
    [41.94, 151.5],
    [32, 151.7],
    [41.3, 151.3],
  ])
    tuft(x, 0, z, 0.31, true);
  for (const [x, z, h, w] of [
    [27, 245, 26, 10],
    [39, 250, 34, 12],
    [46, 245, 28, 12],
    [49, 117, 21, 10],
    [26, 117, 21, 11],
    [76, 173, 17, 7],
  ]) {
    const y = surface(x, z);
    if (y === 0 || y === 12) ceiba(x, z, h, w, false, y);
  }
  function fronds(origin: V, span: number) {
    for (let j = 0; j < 10; j++) {
      const angle = j * 2.4;
      const dir = pt(Math.cos(angle), 0, Math.sin(angle)),
        across = pt(-dir.z, 0, dir.x);
      const height = span * (0.65 + r() * 0.64);
      const length = span * (0.65 + r() * 0.47);
      const points = low ? 6 : 10;
      let last = origin;
      const stem = across.clone().multiplyScalar(0.012 * span);
      for (let i = 1; i <= points; i++) {
        const t = i / points;
        const p = origin.clone().addScaledVector(dir, t * length);
        p.y += height * t * (1.65 - 1.39 * t);
        blades.quad(last.clone().sub(stem), last.clone().add(stem), p.clone().add(stem), p.clone().sub(stem), 0.55, 1);
        for (const s of [-1, 1]) {
          const tip = p
            .clone()
            .addScaledVector(across, s * span * 0.205 * Math.sin(t * 2.99))
            .addScaledVector(dir, 0.15 * length);
          tip.y -= t * span * 0.11;
          const width = dir.clone().multiplyScalar(0.052 * length);
          blades.quad(last, p, tip, tip.clone().sub(width), 0.52, 1, 0.63 + r() * 0.43);
        }
        last = p;
      }
    }
  }
  for (const x of [26, 47.3]) for (const z of [155, 161, 176, 179]) fronds(pt(x, 3, z), 0.75);
  for (const [x, z, h] of [
    [24, 190.7, 8],
    [62, 190.7, 9],
    [26, 116.8, 9],
    [52, 116.8, 8],
  ]) {
    const tip = pt(x + 0.76, h, z);
    limb(pt(x, 0, z), tip, 0.2, 0.116, 7);
    fronds(tip, 3.4);
  }
  for (let i = 0; i < (low ? 380 : 940); i++) {
    const x = 13 + r() * 52,
      z = 191.6 + r() * 28;
    if (Math.abs(z - 203.6) < 1.56 && r() < 0.92) continue;
    tuft(x, 0, z, 0.09 + r() * 0.29, r() < 0.024);
  }
  for (let i = 0; i < (low ? 10 : 30); i++) {
    const x = 17 + r() * 33,
      z = 204 + (i % 2 ? -1 : 1) * (3.4 + r() * 6);
    fronds(pt(x, 0, z), 0.45 + r() * 0.68);
  }
  for (let i = 0; i < 6; i++) {
    const x = 65.33 + i * 3.3,
      y = 3.5 * (i + 1);
    for (const side of [-1, 1]) {
      const edge = 22 - i * 3.3;
      for (let k = 0; k < edge - 5; k += 1.05) {
        const z = 204 + (5.2 + k) * side;
        tuft(x + 0.47, y, z, 0.19 + r() * 0.33, false);
        if (r() < 0.62) {
          const len = r() * 3.4;
          vine(pt(x, y, z), pt(x - 0.14, y - len, z + 0.26), 0.2);
          for (let q = 0; q < len; q += 0.25) spray(pt(x - 0.09, y - q, z), 0.32 + r() * 0.5, 0.47, 1.57, 0.81);
        }
      }
    }
  }
  ceiba(62, 232, 17, 10, true, surface(62, 232));
  ceiba(51, 234.6, 24, 11, true, surface(51, 234.6));
  const palm = pt(49.7, 10.5, 219);
  limb(pt(51, 0, 218.6), palm, 0.22, 0.12, 7);
  fronds(palm, 4.1);
  for (const [x, y] of [
    [55, 6],
    [58, 12],
  ]) {
    for (let z = 218 + y / 2; z < 237; z += 0.82) {
      tuft(x + 0.19, y, z, 0.29 + r() * 0.27, false);
      if (r() < 0.58) continue;
      const drop = 1.3 + r() * 4.4;
      vine(pt(x - 0.02, y, z), pt(x - 0.15, y - drop, z + 0.36), 0.12);
      for (let k = 0; k < drop; k += 0.46) spray(pt(x - 0.13, y - k, z + 0.18), 0.33 + r() * 0.54, 0.66, 1.57, 0.94);
    }
  }
  const detail = blades.meshes();
  blades = new Batch();
  tuft(0, 0, 0, 1, false);
  const grass = blades.geometry();
  blades = new Batch();
  fronds(pt(0, 0, 0), 1);
  return { bark: bark.meshes(), foliage: foliage.meshes(), blades: detail, crowns, grass, fern: blades.geometry() };
}

export function groundCover(
  field: T.DataTexture,
  grass: T.BufferGeometry,
  fern: T.BufferGeometry,
  low: boolean,
  blocks: Slab[],
) {
  const b = fieldBounds,
    width = b.width * b.scale,
    pixels = field.image.data as Uint8Array;
  const rock = new T.BoxGeometry(1, 0.18, 0.69);
  // Fallen masonry: a few broken blocks leaning on each other, half sunk in the soil.
  const heap = mergeGeometries(
    [
      [0, 0.17, 0, 0.9, 0.52, 0.66, 0.1, 0.05],
      [0.62, 0.1, 0.2, 0.5, 0.34, 0.55, -0.5, 0.16],
      [-0.56, 0.07, 0.3, 0.46, 0.27, 0.38, 0.7, -0.13],
      [0.14, 0.5, -0.04, 0.5, 0.24, 0.44, 0.42, 0.1],
      [-0.3, 0.06, -0.52, 0.56, 0.22, 0.34, -0.3, -0.09],
      [0.74, 0.03, -0.44, 0.27, 0.16, 0.24, 0.9, 0.2],
    ].map(([x, y, z, w, h, d, turn, tilt]) => new T.BoxGeometry(w, h, d).rotateZ(tilt).rotateY(turn).translate(x, y, z)),
  );
  const tiles: T.InstancedBufferGeometry[][] = [[], [], [], []];
  const summits = blocks.filter(([, y, , , h]) => y + h / 2 >= 255 / 8);
  const r = random(737);
  const stride = 24;
  for (let z = b.z; z < b.z + b.depth; z += stride)
    for (let x = b.x; x < b.x + b.width; x += stride) {
      const scatter: number[][] = [[], [], [], []];
      const count = low ? 620 : 1900;
      for (let i = 0; i < count; i++) {
        const u = x + stride * r(),
          v = z + stride * r();
        if (v > BOUNDS.maxZ || u > BOUNDS.maxX || (u < BOUNDS.minX && (v < ARRIVAL.minZ || v > ARRIVAL.maxZ))) continue;
        const k = 4 * (Math.floor((u - b.x) * b.scale) + width * Math.floor((v - b.z) * b.scale));
        let y = pixels[k] / 8;
        if (
          pixels[k - 4] !== pixels[k] ||
          pixels[k + 4] !== pixels[k] ||
          pixels[k + width * 4] !== pixels[k] ||
          pixels[k - width * 4] !== pixels[k]
        )
          continue;
        if (pixels[k] === 255) {
          y = 0;
          for (const [cx, cy, cz, w, h, d] of summits) {
            if (Math.abs(u - cx) <= w / 2 && Math.abs(v - cz) <= d / 2) y = Math.max(y, cy + h / 2);
          }
          if (!y) continue;
        }
        const path = pixels[k + 2] / 255;
        const patch =
          0.5 +
          0.23 * Math.sin(u * 1.5 + v * 0.66) +
          0.17 * Math.cos(v * 2.3 - u * 0.38) +
          0.1 * Math.sin(u * 0.91 + v * 0.25);
        const lush = patch - path * 0.45;
        const stone = r() > lush + 0.16;
        const kind = stone ? 0 : lush > 0.46 && r() < 0.075 ? 2 : 1;
        const scale = stone
          ? path > 0.35 && r() < 0.16
            ? 0.42 + r() * 0.5
            : 0.1 + Math.pow(r(), 2.4) * 0.66
          : kind === 1
            ? 0.2 + Math.max(0, lush) * 0.62 * r()
            : 0.5 + r() * 0.8;
        scatter[kind].push(u, y, v, scale);
        if (kind === 1 && scale > 0.14) {
          scatter[1].push(u + 0.13, y, v - 0.11, scale * 0.76);
          if (!low) scatter[1].push(u - 0.18, y, v + 0.05, scale * 0.9);
        }
        // Rubble lies off the paths, and never where it would look like cover.
        if (stone && path < 0.15 && r() < (low ? 0.024 : 0.032)) scatter[3].push(u, y, v, 0.45 + r() * 0.55);
        pixels[k + 3] = Math.max(pixels[k + 3], 255 * Math.min(1, scale * 3.5));
      }
      for (const [kind, model] of [rock, grass, fern, heap].entries()) {
        const data = scatter[kind];
        if (!data.length) continue;
        const geom = new T.InstancedBufferGeometry();
        geom.index = model.index;
        geom.attributes = { ...model.attributes };
        geom.instanceCount = data.length / 4;
        geom.setAttribute("placement", new T.InstancedBufferAttribute(new Float32Array(data), 4));
        let minY = Infinity,
          maxY = -Infinity;
        for (let j = 1; j < data.length; j += 4) {
          minY = Math.min(minY, data[j]);
          maxY = Math.max(maxY, data[j]);
        }
        geom.boundingSphere = new T.Sphere(
          new T.Vector3(x + stride / 2, (minY + maxY) / 2, z + stride / 2),
          Math.hypot(stride * 0.71, (maxY - minY) / 2) + 1.5,
        );
        tiles[kind].push(geom);
      }
    }
  return tiles;
}
