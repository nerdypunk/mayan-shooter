import * as T from "three";

export function random(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

const sat = (x: number) => Math.max(0, Math.min(1, x));

function tile(data: Uint8Array, size: number) {
  const map = new T.DataTexture(data, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.NearestFilter;
  map.generateMipmaps = true;
  map.minFilter = T.NearestMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}

export function terrainTextures() {
  const n = 512,
    area = n * n,
    r = random(23456);
  const index = (x: number, y: number) => (x & (n - 1)) + (y & (n - 1)) * n;
  const seed = Float32Array.from({ length: area }, r);
  function noise(x: number, y: number, scale: number) {
    const u = (x / scale) | 0,
      v = (y / scale) | 0;
    const a = x / scale - u,
      b = y / scale - v,
      step = n / scale;
    const s = u * scale,
      t = v * scale;
    const i = index(s, t);
    return (
      (seed[i] * (1 - a) + seed[index(((u + 1) % step) * scale, t)] * a) * (1 - b) +
      (seed[index(s, t + scale)] * (1 - a) + seed[index(s + scale, t + scale)] * a) * b
    );
  }
  const raw = new Uint8Array(area * 4);
  for (let i = 0; i < area; i++) {
    const x = i % n,
      y = i >> 9;
    raw[i * 4] = 255 * r();
    raw[i * 4 + 1] = 255 * (0.5 * noise(x, y, 4) + 0.3 * noise(x, y, 8) + 0.2 * r());
    raw[i * 4 + 2] = 255 * (0.52 * noise(x, y, 64) + 0.28 * noise(x, y, 32) + 0.14 * noise(x, y, 16) + 0.06 * r());
    raw[i * 4 + 3] = 255 * noise(x, y, 2);
  }
  const grain = tile(raw, n);

  function relief(bricks: boolean) {
    const map = new Uint8Array(area * 4);
    const h = new Float32Array(area);
    for (let y = 0; y < n; y++) {
      let left = 0;
      while (left < n) {
        const row = Math.floor(y / 8);
        const id = index(left, 87 + row);
        const size = Math.min(n - left, 10 + Math.floor(seed[id] * 12));
        const width = left + size > n - 8 ? n - left : size;
        const shade = seed[id + 1],
          tilt = seed[id + 2];
        for (let j = 0; j < width; j++) {
          const x = j + left,
            i = index(x, y);
          const a = raw[i * 4] / 255,
            b = raw[i * 4 + 1] / 255,
            c = raw[i * 4 + 2] / 255;
          const grit = 0.47 * a + 0.53 * b;
          const edge = Math.min(j, width - j - 1),
            course = y % 8;
          const corner = edge + Math.min(course, 7 - course);
          const split = tilt < 0.16 && j === Math.round(width * 0.4 + course * 0.46 + b * 3);
          const mortar =
            bricks && (j === 0 || course === 0 || (corner < 2 && a < 0.67) || (corner < 4 && a < 0.085) || split);
          const rim = bricks && (j === 1 || course === 7);
          const pit = a < 0.06 || b < 0.23;
          const value = bricks
            ? 0.29 + 0.45 * grit + 0.25 * shade + 0.12 * (c - 0.5)
            : 0.27 + 0.58 * grit + 0.17 * c + 0.13 * (raw[4 * i + 3] / 255 - 0.5);
          map[4 * i] = 255 * sat(mortar ? 0.045 + grit * 0.24 : value + (rim ? 0.116 : 0) - (pit ? 0.14 : 0));
          map[4 * i + 3] = 255 * sat(bricks ? c + (b - 0.5) * 0.42 + (shade - 0.5) * 0.12 : 0.64 * c + 0.36 * b);
          h[i] = mortar ? -0.8 : (bricks ? 0.35 * shade + 0.36 * grit : 0.22 * grit) - (pit ? 0.12 : 0);
        }
        left += width;
      }
    }
    for (let i = 0; i < area; i++) {
      const x = i % n,
        y = i >> 9;
      map[i * 4 + 1] = 255 * sat(0.5 + 0.38 * (h[index(x - 1, y)] - h[index(x + 1, y)]));
      map[i * 4 + 2] = 255 * sat(0.5 + 0.38 * (h[index(x, y - 1)] - h[index(x, y + 1)]));
    }
    return tile(map, n);
  }
  return { grain, stone: relief(true), earth: relief(false) };
}

export function leaves() {
  const n = 256,
    data = new Uint8Array(n * n * 4),
    r = random(8057);
  for (let k = 0; k < 115; k++) {
    const angle = r() * 6.283,
      radius = Math.sqrt(r());
    const u = n * (0.5 + 0.392 * radius * Math.cos(angle)),
      v = n * (0.5 + 0.39 * radius * Math.sin(angle));
    const light = 0.28 + 0.56 * r(),
      hue = r();
    for (let j = 0; j < 50; j++) {
      const t = r() * 6.283,
        d = Math.sqrt(r()) * (9 + r() * 22);
      const x = Math.round(u + Math.cos(t) * d),
        y = Math.round(v + Math.sin(t) * d * 0.79);
      const shade = light * (0.53 + 0.45 * r() + (0.36 * (y - v)) / 26);
      const w = 2 + Math.floor(r() * 4),
        h = 2 + Math.floor(r() * 4),
        slope = r() - 0.5;
      for (let a = 0; a < w; a++)
        for (let b = 0; b < h; b++) {
          const px = x + a,
            py = y + b + Math.round(a * slope);
          if (px <= 0 || py <= 0 || px >= n - 1 || py >= n - 1) continue;
          const i = 4 * (px + py * n);
          data[i] = 255 * sat(shade * (b === h - 1 ? 1.45 : b === 0 ? 0.58 : 1));
          data[i + 1] = 255 * hue;
          data[i + 2] = 255 * light;
          data[i + 3] = 255;
        }
    }
  }
  return tile(data, n);
}
