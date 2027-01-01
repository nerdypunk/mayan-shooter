import * as T from "three";
import { buildGreybox } from "../../../world/buildGreybox";
import { BLOCKS } from "../../../world/siteData";
import type { FireSite } from "../../lighting/Fires";

const alley = BLOCKS.find((b) => b.id === "ballcourt-alley")!;
export const axis = alley.position[0];
export const slopes = BLOCKS.filter((b) => b.id.startsWith("ballcourt-slope"));
export const fires: FireSite[] = [
  [axis - 3.5, 0, 151.85],
  [axis + 3.5, 0, 151.85],
  [axis - 3.15, 0, 181.1],
  [axis + 3.15, 0, 181.1],
  [46.88, 3, 159.25, "torch"],
  [25.89, 3, 159.25, "torch"],
  [46.45, 3, 171, "jade"],
  [26.04, 3, 171, "jade"],
  [66.3, 3.5, 187],
  [69.9, 7, 188],
  [73, 10.5, 197],
  [73, 10.5, 211],
  [0, 12, 242],
  [18, 0, 230],
  [46, 2.5, 135],
  [27.5, 2.5, 135],
];

export type Slab = [number, number, number, number, number, number, number?];
export function masonry() {
  const { shapes, ruins, monuments } = buildGreybox();
  const blocks: Slab[] = [];
  const coping: Slab[] = [];
  for (const s of shapes) {
    const [x, y, z] = s.position,
      [w, h, d] = s.size;
    if (!h || z + d / 2 < 80 || x - w / 2 > 125 || x + w / 2 < -65 || z - d / 2 > 275 || s.erode || s.rotation)
      continue;
    blocks.push([x, y, z, w, h, d]);
    if (h >= 1.2 && w > 4 && d > 4) {
      blocks.push([x, y + h / 2 - 0.29, z, w + 0.2, 0.16, d + 0.2, 0.73]);
      blocks.push([x, y + h / 2 - 0.1, z, w + 0.42, 0.2, d + 0.42, 1.12]);
      blocks.push([x, y - h / 2 + 0.16, z, w + 0.13, 0.32, d + 0.13, 0.75]);
      if (h >= 3)
        for (let j = -w / 2 + 1; j < w / 2; j += 5.25) {
          blocks.push([x + j, y, z - d / 2, 0.52, h - 0.59, 0.31, 0.84]);
        }
    }
  }
  for (const {
    position: [x, y, z],
    size: [w, h, d],
  } of monuments) {
    if (z > 80 && z < 244 && x > -40 && x < 100) blocks.push([x, y + h / 2, z, w, h, d]);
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
  for (const b of slopes) {
    const [x, , z] = b.position,
      [len, , d] = b.size;
    const side = Math.sign(x - axis),
      width = (len * Math.cos(b.rotation![2])) / 8;
    for (let j = 0; j < 8; j++) {
      const extension = j === 7 ? 0.28 : 0;
      const cx = x + side * ((j - 3.5) * width - 0.11 + extension / 2);
      const h = 0.375 * (j + 1);
      blocks.push([cx, h / 2, z, width + extension, h, d]);
      blocks.push([cx, h - 0.071, z, width + extension + 0.028, 0.128, d + 0.045, 0.91]);
      coping.push([cx - side * (width + extension) * 0.49, h - 0.032, z, 0.069, 0.064, d + 0.025, 1.1]);
    }
  }
  for (const b of BLOCKS) {
    if (!b.id.includes("-rooms")) continue;
    const [x, y, z] = b.position,
      [w, h, d] = b.size;
    const ruin = ruins.find((o) => o.id === b.id)!;
    for (let i = 0; i < w; i += 0.5)
      for (let j = 0; j < d; j += 0.5) {
        const cx = x - w / 2 + i + 0.25,
          cz = z - d / 2 + j + 0.25;
        const base = y - h / 2,
          top = ruin.heightAt(cx, cz) ?? base + h;
        blocks.push([cx, (base + top) / 2, cz, 0.5, top - base, 0.5]);
        if ((i + j) % 2 === 0) coping.push([cx, top + 0.0625, cz, 0.49, 0.125, 0.49, 0.82]);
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
  const n = 1024,
    density = 10;
  const data = new Uint8Array(n * n * 4);
  function stamp([x, y, z, w, h, d]: Slab, tree: boolean) {
    const cx = (x + 14) * density,
      cz = (z - 115) * density;
    const u = (w * density) / 2,
      v = (d * density) / 2;
    const height = Math.min(255, (y + h / 2) * 8);
    for (let j = Math.max(0, Math.round(cz - v)); j < Math.min(n, cz + v); j++)
      for (let i = Math.max(0, Math.round(cx - u)); i < Math.min(n, cx + u); i++) {
        const k = 4 * (j * n + i);
        if (tree && ((i - cx) / u) ** 2 + ((j - cz) / v) ** 2 > 1) continue;
        if (!tree) data[k] = Math.max(data[k], height);
        data[k + 1] = Math.max(data[k + 1], height);
      }
  }
  blocks.forEach((b) => stamp(b, false));
  crowns.forEach((b) => stamp(b, true));
  const horizon = new Float32Array(n * n);
  for (let i = n - 1; i >= 0; i--)
    for (let j = n - 1; j >= 0; j--) {
      const p = j * n + i;
      const above = i === n - 1 || j === n - 1 ? 0 : horizon[p + 1] * 0.56 + horizon[p + n + 1] * 0.44 - 0.419;
      horizon[p] = Math.max(above, data[p * 4 + 1]);
      data[p * 4 + 1] = Math.max(0, above);
    }
  const map = new T.DataTexture(data, n, n);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}
