import * as T from "three";
import { buildGreybox, rosalilaHoles } from "../../../world/buildGreybox";
import { BLOCKS, PATHS } from "../../../world/siteData";
import { MASS, rosalilaToWorld } from "../../../world/rosalilaShape";
import { boxBlocks, erodedTop, REGION } from "../../../voxel/voxelWorld";
import { fieldBounds } from "../../lighting/probe";
import { random } from "./textures";
import type { FireSite } from "../../lighting/Fires";

const alley = BLOCKS.find((b) => b.id === "ballcourt-alley")!;
export const axis = alley.position[0];
export const fires: FireSite[] = [
  [26, 3, 159, "torch"],
  [47.5, 3, 159, "torch"],
  [26, 3, 171, "jade"],
  [47.5, 3, 171, "jade"],
  [39.3, 0, 181.5],
  [57, 0, 197],
  [57, 0, 211],
  [-10, 0, 48],
  [0, 0, 48],
  [-4, 0, 1, "jade"],
  [4, 0, 1, "jade"],
  [95, 12, 276, "jade"],
  [95, 12, 294, "jade"],
  [99, 12, 250],
  [113, 12, 250],
  [-42, 0, 71],
  [-34, 0, 71],
  [13, 0, 89, "torch"],
  [23, 0, 89, "torch"],
  [67, 12, 342, "jade"],
  [78, 12, 342, "jade"],
  [67, 12, 318],
  [78, 12, 318],
  [67.7, 12, 326.5],
  [67.7, 12, 333.5],
  [85, 12, 315.05, "torch"],
  [92, 12, 314, "jade"],
  [92, 12, 318, "jade"],
];
for (const z of [197.85, 210.15])
  for (const tier of [1, 3, 5, 6]) {
    fires.push([65.95 + (tier - 1) * 3.3, tier * 3.5, z]);
  }
fires.push(
  [26, 0, 201.65],
  [59.5, 0, 199.9, "jade"],
  [59.5, 0, 208.1, "jade"],
  [34.4, 0, 181.5],
  [33.35, 0, 151.8],
  [40.25, 0, 151.8],
);
export const sources = fires.map(
  ([x, y, z, type]) =>
    new T.Vector4(x, y + (type === "torch" ? 1.97 : 1.52), z, type === "torch" ? 14 : type === "jade" ? -36 : 21),
);

export type Slab = [number, number, number, number, number, number, number?];

function carve(slab: Slab, hole: number[]): Slab[] {
  const [x, y, z, w, h, d, tint] = slab;
  const min = [x - w / 2, y - h / 2, z - d / 2],
    max = [x + w / 2, y + h / 2, z + d / 2];
  if (min.some((v, i) => v >= hole[i + 3] || max[i] <= hole[i])) return [slab];
  const pieces: Slab[] = [];
  function emit(lo: number[], hi: number[]) {
    pieces.push([
      (lo[0] + hi[0]) / 2,
      (lo[1] + hi[1]) / 2,
      (lo[2] + hi[2]) / 2,
      hi[0] - lo[0],
      hi[1] - lo[1],
      hi[2] - lo[2],
      tint,
    ]);
  }
  for (let i = 0; i < 3; i++) {
    if (min[i] < hole[i]) {
      const end = max.slice();
      end[i] = hole[i];
      emit(min, end);
      min[i] = end[i];
    }
    if (max[i] > hole[i + 3]) {
      const start = min.slice();
      start[i] = hole[i + 3];
      emit(start, max);
      max[i] = start[i];
    }
  }
  return pieces;
}

export function masonry() {
  const { shapes, monuments } = buildGreybox();
  let blocks: Slab[] = [];
  const coping: Slab[] = [];
  for (const s of shapes) {
    const [x, y, z] = s.position,
      [w, h, d] = s.size;
    if (!h || s.carve) continue;
    if (s.rotation) {
      const angle = s.rotation[2],
        sign = Math.sign(angle),
        width = (w * Math.cos(angle) + h * Math.abs(Math.sin(angle))) / 10;
      for (let i = 0; i < 10; i++) {
        const cx = x + sign * (i - 4.5) * width;
        const top = y + (i / 9 - 0.5) * w * Math.abs(Math.sin(angle)) + (h / 2) * Math.cos(angle);
        blocks.push([cx, top / 2, z, width, top, d]);
      }
      continue;
    }
    if (s.erode) {
      const { x0, x1, y0, y1, z0, z1 } = boxBlocks(s.position, s.size);
      for (let j = z0; j <= z1; j++) {
        for (let i = x0; i <= x1;) {
          const top = erodedTop(i, j, y0, y1, s.erode);
          let k = i + 1;
          while (k <= x1 && erodedTop(k, j, y0, y1, s.erode) === top) k++;
          const height = REGION.minY + (top + 1) * 0.5 - (y - h / 2);
          blocks.push([
            REGION.minX + (i + k) * 0.25,
            y - h / 2 + height / 2,
            REGION.minZ + j * 0.5 + 0.25,
            (k - i) * 0.5,
            height,
            0.5,
          ]);
          i = k;
        }
      }
      continue;
    }
    const glyph = s.material === "glyph";
    blocks.push([x, y, z, w, h, d, glyph ? 1.48 : w > 4 && d > 4 ? 1.23 : 1]);
  }
  for (const hole of rosalilaHoles()) blocks = blocks.flatMap((slab) => carve(slab, hole));
  for (const [id, { c, s }] of Object.entries(MASS)) {
    const color = id === "frieze" ? 4.1 : id === "level1" ? 4.2 : id.startsWith("mold") ? 4.3 : 4.4;
    blocks.push([...rosalilaToWorld(...c), s[2], s[1], s[0], color]);
  }
  for (const {
    position: [x, y, z],
    size: [w, h, d],
    rotY,
  } of monuments) {
    const quarter = Math.round(rotY / (Math.PI / 2)) % 2 !== 0;
    blocks.push([x, y + h / 2, z, quarter ? d : w, h, quarter ? w : d, 1.48]);
  }
  for (const [x, y, z, type] of fires) {
    if (type === "torch") {
      coping.push(
        [x, y + 0.81, z, 0.13, 1.62, 0.13, 0.24],
        [x, y + 1.55, z, 0.23, 0.24, 0.23, 0.55],
        [x, y + 1.68, z, 0.32, 0.095, 0.32, 0.37],
      );
    } else {
      coping.push(
        [x, y + 0.118, z, 0.9, 0.236, 0.9, 0.51],
        [x, y + 0.3, z, 0.65, 0.13, 0.65, 0.36],
        [x, y + 0.55, z, 0.51, 0.4, 0.51, 0.41],
        [x, y + 0.77, z, 0.72, 0.14, 0.72, 0.35],
        [x, y + 0.895, z, 0.85, 0.15, 0.85, 0.44],
        [x, y + 1.012, z, 1.04, 0.12, 1.04, 0.53],
      );
    }
  }
  return { blocks, coping };
}

export function instances(slabs: Slab[], material: T.Material) {
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), material, slabs.length);
  const mat = new T.Matrix4(),
    color = new T.Color();
  slabs.forEach(([x, y, z, w, h, d, tint = 1], i) => {
    mesh.setMatrixAt(i, mat.makeScale(w, h, d).setPosition(x, y, z));
    mesh.setColorAt(i, color.setScalar(tint));
  });
  return mesh;
}

export function visibility(blocks: Slab[], crowns: Slab[]) {
  const b = fieldBounds,
    density = b.scale,
    n = b.width * density,
    m = b.depth * density;
  const data = new Uint8Array(n * m * 4);
  function stamp([x, y, z, w, h, d]: Slab, tree: boolean) {
    const cx = (x - b.x) * density,
      cz = (z - b.z) * density;
    const u = (w * density) / 2,
      v = (d * density) / 2;
    const height = Math.min(255, (y + h / 2) * 8);
    for (let j = Math.max(0, Math.round(cz - v)); j < Math.min(m, cz + v); j++)
      for (let i = Math.max(0, Math.round(cx - u)); i < Math.min(n, cx + u); i++) {
        const k = 4 * (j * n + i);
        if (tree && ((i - cx) / u) ** 2 + ((j - cz) / v) ** 2 > 1) continue;
        if (!tree) data[k] = Math.max(data[k], height);
        data[k + 1] = Math.max(data[k + 1], height);
      }
  }
  blocks.forEach((b) => stamp(b, false));
  crowns.forEach((b) => stamp(b, true));
  const horizon = new Float32Array(n * m);
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--) {
      const p = j * n + i;
      const above = i === n - 1 || j === m - 1 ? 0 : horizon[p + 1] * 0.81 + horizon[p + n + 1] * 0.19 - 0.86;
      horizon[p] = Math.max(above, data[p * 4 + 1]);
      data[p * 4 + 1] = Math.max(0, above);
    }
  const trails = PATHS.map(({ points, width }) => ({ points, width }));
  trails.push(
    {
      points: [
        [17, 204],
        [29, 204],
        [41, 202.5],
        [59, 204],
      ],
      width: 4.9,
    },
    {
      points: [
        [36.8, 137],
        [36.8, 185],
      ],
      width: 5,
    },
  );
  for (const { points, width } of trails) {
    for (let k = 1; k < points.length; k++) {
      const [x, z] = points[k - 1],
        [x1, z1] = points[k],
        l = Math.ceil(Math.hypot(x - x1, z - z1) * 1.8);
      for (let i = 0; i <= l; i++) {
        const cx = (x + ((x1 - x) * i) / l - b.x) * density,
          cz = (z + ((z1 - z) * i) / l - b.z) * density;
        const r = width * density * 0.94;
        for (let j = Math.max(0, Math.floor(cz - r)); j < Math.min(m, cz + r); j++)
          for (let h = Math.max(0, Math.floor(cx - r)); h < Math.min(n, cx + r); h++) {
            const v = 4 * (j * n + h) + 2;
            data[v] = Math.max(data[v], 255 * Math.min(1, 1.39 - Math.hypot(h - cx, j - cz) / r));
          }
      }
    }
  }
  const map = new T.DataTexture(data, n, m);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function rubble(low: boolean) {
  const stones: Slab[] = [];
  const r = random(8723);
  for (const [cx, cz, reach] of [
    [35, 204, 23],
    [29, 208, 11],
    [25, 200, 12],
    [36, 148, 8],
  ]) {
    for (let i = 0; i < (low ? 145 : 345); i++) {
      const x = cx + (r() * 2 - 1) * reach,
        z = cz + (r() * 2 - 1) * 6;
      if (x < 12 || x > 58) continue;
      const size = 0.028 + Math.pow(r(), 5) * 0.49;
      const h = 0.014 + size * 0.105;
      stones.push([x, h * 0.2, z, size, h, size * (0.32 + r() * 0.69), 2.1 + r() * 0.85]);
    }
  }
  for (const [x, z] of [
    [25.4, 208.1],
    [30, 210.2],
    [35, 198],
    [48, 200],
    [44, 210],
    [21, 201.1],
    [55, 215],
    [42, 216],
  ]) {
    for (let i = 0; i < 12; i++) {
      const s = 0.12 + r() * 0.59,
        h = 0.079 + r() * 0.18;
      stones.push([x + r() * 1.8, h * 0.45, z + r() * 1.3, s, h, s * 0.92, 2.48 + r() * 0.49]);
    }
    stones.push([x + 0.68, 0.121, z, 1.08, 0.25, 0.66, 1.48]);
  }
  return stones;
}
