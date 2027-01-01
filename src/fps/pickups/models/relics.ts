import { type Batch, blood, bone, bronze, fire, glass, gold, honey, jade, mint, pit, red, shade, sides, slate } from "./batch";

export function jaguar(m: Batch, t: number) {
  const snarl = Math.pow(Math.max(0, Math.sin(t * 4)), 5);
  m.box(glass, 0, 11, -1, 16, 12, 9);
  m.box(bronze, 0, 15, 0, 12, 7, 9);
  m.box(blood, 0, 7, 2, 10, 7, 6);
  m.box(pit, 0, 7, 5, 9, 6, 2);
  m.box(shade, 0, 3 - snarl, 3, 9, 2, 6);
  m.box(red, 0, 4 - snarl, 5, 6, 1, 3);
  for (const s of sides) {
    m.box(glass, s * 7, 17, 0, 5, 6, 4, s * -.47);
    m.box(gold, s * 7, 17, 2, 3, 4.2, 1.3, s * -.47);
    m.box(shade, s * 7, 9, 2, 4, 6, 5, -s * .41);
    m.box(bone, s * 8, 10, 4, 3, 4, 3, -s * .67);
    m.box(pit, s * 4.5, 12.5, 4, 5, 4, 3, s * .34);
    m.box(fire, s * 4.5, 12.3, 5.8, 4, 1.94, 1, s * .34, 0, 0, 3 + snarl);
    m.box(honey, s * 4.2, 12.3, 6.42, .65, 2, .63, 0, 0, 0, 5);
    m.box(gold, s * 4.64, 14, 5.1, 7, 1.75, 3, s * .4);
    m.box(bone, s * 2.63, 9.61, 6, 5, 3.61, 4, -s * .19);
    m.box(shade, s * 4, 7.5, 7, 2.23, 3.48, 2.6, -s * .25);
    m.box(bone, s * 4.31, 5.59, 7.41, 1.45, 4.5, 1.62, s * .19);
    m.box(red, s * 3.79, 3.43, 7.41, .7, 1.87, .97, s * .34);
    m.box(bone, s * 2.59, 4.46 - snarl, 6.6, 1, 2.38, 1.19, -s * .21);
    for (let j = 0; j < 3; j++)
      m.box(j === 1 ? bronze : pit, s * (6.4 + j), 11 - j * 1.39, 5.48, 1.84, .79, 1.11, s * .27);
  }
  m.box(glass, 0, 10.63, 7.16, 4, 2.76, 3.31);
  m.box(pit, 0, 9.44, 7.53, 2, 2, 2.74, .77);
  for (let i = -1; i <= 1; i++) {
    const h = (i ? 4 : 6) + snarl * 2;
    m.box(fire, i * 1.96, 16.8 + h * .19, 5, .94, h, .86, -.19, 0, 0, 2.3 + snarl);
  }
}

export function thorns(m: Batch, t: number) {
  const hit = Math.pow(.5 + .5 * Math.cos(t * 4), 9);
  m.ring(jade, 14, 0, 6, 5.6, 6, 10);
  m.ring(gold, 14, 3.38, 7, 1, 1, 10);
  m.ring(mint, 14, 3.56, 5.9, .86, 1, 10, t * .49, 1.5 + hit, .67);
  for (let i = 0; i < 10; i++) {
    const a = Math.PI * i / 5;
    const x = Math.sin(a), y = Math.cos(a);
    const r = 9 + hit * 1.47 + (i % 2 ? 0 : .9);
    m.box(glass, x * r, 14 + y * r, 0, 3.4, 5.1, 4.73, -a);
    m.box(jade, x * r, 14 + y * r, 2, 2.6, 5.17, 2.41, -a);
    m.box(mint, x * (r + 1.4), 14 + y * (r + 1.4), 3, .97, 4.7, 1.1, -a, 0, 0, 1.7 + hit);
    m.box(bone, x * (r + 3.1), 14 + y * (r + 3.1), 1, 1.31, 3.3, 2, -a);
  }
  m.box(glass, 0, 14, 3.17, 8.36, 8.36, 3, .785);
  m.box(gold, 0, 14, 5, 6.89, 6.89, 1, .785);
  m.box(jade, 0, 14, 6, 5.88, 5.88, 2, .785);
  for (const s of sides) {
    m.box(mint, 1.71 * s, 14.77, 7, 1.42, 4.2, 1, -.39 * s, 0, 0, 2.2);
    m.box(mint, 1.19 * s, 12.34, 7, 1.38, 3.91, 1, -.7 * s, 0, 0, 2.2);
  }
}

export function hourglass(m: Batch, t: number) {
  const violet = 0x7646ff;
  for (const s of sides) {
    const y = 12 + s * 10;
    m.box(glass, 0, y, 0, 15.8, 2.92, 8);
    m.box(gold, 0, y + s * 1.3, 0, 17.62, 1, 8.6);
    m.box(violet, 0, y, 4, 12, .62, 1, 0, 0, 0, 2);
    for (const n of sides) {
      m.box(bronze, n * 4.51, 12 + s * 4.6, 0, 1.47, 10.9, 5.9, -s * n * .62);
      m.box(0x9b6aff, n * 3.53, 12 + s * 4.6, 2.3, .72, 9.45, 1.68, -s * n * .62, 0, 0, 2.1);
      m.box(bone, n * 8, y, 0, 2, 4.2, 5.36, -s * n * .34);
    }
    for (let i = 0; i < 4; i++) {
      m.box(violet, 0, 12 + s * (7.67 - i), 0, 10 - i * 1.92, 1.12, 4.3, 0, 0, 0, 1.48);
    }
  }
  m.ring(0xbdbbff, 12, 3, 2.77, .73, 2.1, 12, t * .27, 2.55);
  m.box(pit, 0, 12, 3, 3.95, 3.95, 2.63, .785);
  m.box(pit, 0, 12, 3, 4.58, 4.58, 2.4);
  for (let i = 0; i < 11; i++) {
    const f = (i / 11 + t * .21) % 1;
    m.box(0xfff5fe, Math.sin(i * 4) * Math.abs(f - .5) * 5, 19 - f * 14, 2.52, .46, .52, .46, f * 8, 0, 0, 3);
  }
}

export function singularity(m: Batch, t: number) {
  for (let i = 0; i < 4; i++) m.box(0x030105, 0, 13, 0, 9.86, 9.86, 10, i * Math.PI / 8);
  m.ring(0xfb2114, 13, 0, 7.23, 1.2, 6, 20, -t * .56, 2.9);
  m.ring(0xffb268, 13, .4, 6.62, .76, 5.88, 18, t, 2.56, .86);
  for (let i = 0; i < 42; i++) {
    const a = t * 1.51 + Math.PI * i / 21;
    const x = Math.sin(a) * 14;
    const z = Math.cos(a) * 10;
    m.box(i % 7 ? 0xfb1823 : honey, x, 13 + x * .35 - z * .21, z, 2.26, .72, 2.1, .31, .16, a, 2);
    if (i % 2) {
      const r = 7 + 7 * (1 - (t * .61 + i * .38) % 1);
      m.box(i % 3 ? slate : fire, Math.sin(a) * r, 13 + Math.cos(a) * r, Math.sin(a * 3) * 4,
        1.31, 1.52, 2.8, a, a, 0, i % 3 ? 0 : 2.3);
    }
  }
}

export function sacrifice(m: Batch, t: number, color: number) {
  const pulse = (.5 + .5 * Math.cos(t * 4)) ** 7;
  const y = 34;
  m.ring(glass, y, 0, 16, 7, 8, 24);
  m.ring(bronze, y, 4, 17, 3.72, 2.61, 24);
  m.ring(gold, y, 5, 18.7, 1, 2, 24);
  m.ring(color, y, 5, 15, 1.7, 2.67, 24, -t * .24, 2.5, .68);
  for (let i = 0; i < 16; i++) {
    const a = Math.PI * i / 8 + t * .11;
    const x = Math.sin(a), v = Math.cos(a);
    const length = i % 2 ? 6 : 12;
    const r = 19 + length * .38 + pulse;
    m.box(glass, x * r, y + v * r, -.3, 4.13, length, 6.41, -a + .16);
    m.box(i % 2 ? bronze : gold, x * r, y + v * r, 3.14, 2.78, length, 1.49, -a + .16);
    m.box(color, x * (r + 1), y + v * (r + 1), 4, 1.27, length - 2, 1.36, -a + .16, 0, 0, 2.2);
    m.box(bone, x * (r + length * .56) - v, y + v * (r + length * .56) + x, 1, 1.45, 4, 3, -a + .43);
  }
  m.box(pit, 0, y, 0, 20, 20, 12, .785);
  m.box(pit, 0, y, 0, 22, 22, 12);
  m.box(shade, 0, y + 6, 5, 18, 9, 6);
  m.box(blood, 0, y - 7, 5.6, 15, 9, 5);
  m.box(pit, 0, y - 7, 8, 12, 8, 2);
  m.box(gold, 0, y - 13 - pulse, 6, 13, 3, 8);
  for (const s of sides) {
    m.box(bone, s * 8, y, 6, 6, 8, 5, -.42 * s);
    m.box(glass, s * 5, y + 1, 8, 8, 5, 4, .26 * s);
    m.box(gold, s * 6.31, y + 3.5, 10, 10, 2, 3, .34 * s);
    m.box(color, s * 5.2, y + 1, 10.1, 5.5, 1.72, 1, .29 * s, 0, 0, 3 + pulse);
    m.box(bone, s * 6, y - 4, 9, 3, 6, 4, -.26 * s);
    m.box(bone, s * 6.33, y - 8, 9, 1.65, 5, 2.59, .27 * s);
    m.box(gold, s * 9.6, y - 6.6, 6, 2.47, 9, 4.38, .27 * s);
    for (let i = 0; i < 3; i++) {
      m.box(bone, s * (1 + i * 1.89), y - 11 - pulse, 9, 1.31, 2 + i, 2, -.14 * s);
      m.box(bone, s * (.79 + i * 1.55), y - 3, 9, 1.18, 2, 1.67);
    }
  }
  m.box(bone, 0, y - .23, 9, 3, 4, 3, .785);
  m.box(glass, 0, y + 8, 8.42, 7.26, 7.26, 3, .785);
  m.box(gold, 0, y + 8, 10, 6, 6, 1.37, .785);
  m.box(color, 0, y + 8, 11, 4.3, 4.3, 1.72, .785, 0, 0, 3);
  m.box(pit, 0, y + 8, 12, .98, 4, 1);
  m.box(color, 0, y - 7, 9.22, 3.61 + pulse, 3.61 + pulse, 4, .785, 0, t, 3);
  for (let i = 0; i < 38; i++) {
    const f = (t * .39 + i * .618) % 1;
    const a = i * 2.4 + f * 2.5;
    const r = 31 + Math.sin(a * 6) * 3;
    m.box(color, Math.sin(a) * r, y + Math.cos(a) * r, 8 * Math.cos(i), .5, .61 + f * 3, .6, -a + 1.57, 0, 0, 3);
  }
}
