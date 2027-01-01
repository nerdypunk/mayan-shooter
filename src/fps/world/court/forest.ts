import * as T from "three";
import type { Slab } from "./layout";
import { random } from "./textures";
import { OPEN_AREAS, MOUNDS } from "../../../world/siteData";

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

export function forest(low: boolean) {
  const bark = new Batch(),
    foliage = new Batch(),
    blades = new Batch(),
    crowns: Slab[] = [];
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
  function ceiba(x: number, z: number, height: number, radius: number, hero: boolean) {
    const a = pt(x, -0.2, z),
      b = pt(x + r() - 0.5, height * 0.34, z + r() - 0.5),
      c = pt(b.x + r() - 0.5, height * 0.59, b.z + r() - 0.5);
    const rad = height * 0.031;
    limb(a, b, rad * 1.58, rad, hero ? 10 : 5);
    limb(b, c, rad, rad * 0.85, hero ? 10 : 5);
    if (hero)
      for (let i = 0; i < 7; i++) {
        const dir = (i * tau) / 7;
        limb(pt(x + rad * 3 * Math.cos(dir), 0, z + rad * 3 * Math.sin(dir)), b, rad * 0.72, rad * 0.4, 4);
      }
    const shade = 0.48 + r() * 0.62;
    const count = hero ? 9 : low ? 4 : 6;
    const tips: V[] = [];
    for (let i = 0; i < count; i++) {
      const angle = (i * tau) / count + r() * 0.39;
      const reach = (i === 0 ? 0.1 : 0.45 + 0.46 * r()) * radius;
      const tip = pt(
        c.x + reach * Math.cos(angle),
        height * (0.9 + 0.11 * r()) - reach * 0.18,
        c.z + reach * Math.sin(angle),
      );
      const elbow = tip.clone().lerp(c, 0.57);
      elbow.y += height * 0.07 * r();
      limb(c, elbow, rad * 0.69, rad * 0.38, hero ? 6 : 4);
      limb(elbow, tip, rad * 0.39, rad * 0.09, 4);
      const w = radius * (0.24 + r() * 0.15);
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
  for (const [x, z, h, w] of trees) ceiba(x, z, h, w, true);
  const ring = random(453);
  for (let i = 0; i < (low ? 68 : 126); i++) {
    const angle = ring() * tau,
      dist = 34 + ring() * 61;
    const x = 37 + Math.cos(angle) * dist,
      z = 167 + Math.sin(angle) * dist * 1.24;
    if (OPEN_AREAS.some(([x0, z0, x1, z1]) => x > x0 - 2 && z > z0 - 2 && x < x1 + 2 && z < z1 + 2)) continue;
    if (
      MOUNDS.some(
        ({ center, size }) => Math.abs(center[0] - x) < size[0] / 2 + 3 && Math.abs(center[1] - z) < size[1] / 2 + 3,
      )
    )
      continue;
    ceiba(x, z, 10 + ring() * 19, 4 + ring() * 7, false);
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
  ])
    ceiba(x, z, h, w, false);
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
  return { bark: bark.geometry(), foliage: foliage.geometry(), blades: blades.geometry(), crowns };
}
