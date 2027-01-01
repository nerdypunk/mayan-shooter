import { type Batch, blood, bone, bronze, coal, fire, glass, gold, honey, jade, mint, pit, red, scar, shade, sides, slate } from "./batch";

export function heart(m: Batch, t: number, small: boolean) {
  const beat = Math.pow(Math.max(0, Math.sin(t * 7.8)), 10) + .56 * Math.pow(Math.max(0, Math.sin(t * 7.8 - 1.46)), 16);
  const u = 1 + .105 * beat;
  m.box(glass, 0, 1.1, 0, 8, 2.1, 7, 0, 0, .25);
  m.box(bronze, 0, 2, 0, 7.3, .83, 6.5);
  for (const s of sides) {
    m.box(pit, s * 3.4, 3.1, 0, 2.2, 7, 4, -s * .86);
    m.box(glass, s * 6.28, 6.34, 0, 2, 5.4, 3, -s * .42);
    m.box(scar, s * 6.06, 6.78, 1.59, .43, 4.21, .4, -s * .42, 0, 0, 2);
    m.box(shade, s * 7.37, 9.32, .05, 1.47, 3.35, 2, s * .18);
    m.box(bone, s * 6.9, 11.46, .21, .76, 2.29, 1.02, s * .48);
    m.box(blood, s * 2.57, 11.43, 0, 5.85 * u, 6.7 * u, 6.8 * u, s * .24);
    m.box(red, s * 2.17, 11.75, 1.02, 5.26 * u, 6.28 * u, 6.2 * u, s * .18);
    m.box(0xf40018, s * 2.78, 12.65, 4.37 * u, 2.64, .74, .57, -s * .37, 0, 0, 2.3 + beat);
  }
  m.box(red, .34, 8.67, .61, 7.58 * u, 7.51 * u, 6.91 * u, .78);
  m.box(blood, .8, 6.54, .8, 4.52 * u, 5.5, 5.73 * u, .46);
  m.box(0xeb001b, 0, 10.5, 4.36 * u, 4.7 * u, 5.2 * u, .84, .76, 0, 0, 2 + beat);
  m.box(red, -.69, 10.2, 4.83 * u, 2.72, 5.8, .65, -.43);
  m.box(0xff8c57, 1.19, 11.44, 4.85 * u, .52, 2.86, .38, -.54, 0, 0, 2.4);
  for (let i = 0; i < 3; i++) {
    const x = i * 2.26 - 2.77;
    const a = .53 - i * .46;
    m.box(blood, x, 15 + i * .48, 0, 1.94, 5.21, 2.4, a);
    m.box(scar, x - Math.sin(a) * 2.33, 17.1 + i * .48, 0, 2.39, .8, 2.7, a);
    m.box(coal, x - Math.sin(a) * 2.63, 17.48 + i * .48, 0, 1.65, .45, 1.98, a);
    if (!small) {
      m.box(0x690c29, x - .22, 12.19 - i * 1.74, 4.69 * u, .57, 3.93, .51, .78);
      m.box(red, x - 1.4, 13.27 - i * 1.74, 4.99 * u, .42, 2.37, .46, -.12);
    }
    const p = (t * 1.27 + i * .32) % 1;
    m.box(red, x, 6.7 - p * p * 6.3, 4.26, .53, 1.25 - p * .86, .61, 0, 0, 0, 1.3);
  }
}

export function armor(m: Batch, t: number, small: boolean) {
  const gleam = 1.45 + .58 * Math.sin(t * 3);
  if (small) {
    m.box(glass, 0, 5, 0, 8, 9, 4, -.24);
    m.box(jade, 0, 6.51, 0, 7, 11.61, 4.53, -.24);
    m.box(mint, 1.45, 9, 1, 3.5, 11.8, 3.31, -.24, 0, 0, gleam);
    m.box(bone, -2.6, 7, 2.7, 2, 13, 1.7, .38);
    m.box(gold, .23, 3.51, 2.98, 8.11, 1.5, 1.31, -.24);
    return;
  }
  m.box(pit, 0, 8.5, 0, 12, 15, 5.62);
  m.box(bronze, 0, 1.64, 0, 11.63, 2.76, 6.2);
  for (const s of sides) {
    m.box(glass, s * 5, 14.5, 0, 6.58, 5.8, 6.2, -s * .19);
    m.box(jade, s * 6.27, 13.3, .64, 6.5, 5.6, 6.18, -s * .38);
    m.box(gold, s * 6.63, 15.3, .76, 7.4, 1.16, 6.58, -s * .38);
    m.box(shade, s * 5.43, 16.34, 1.5, 2.25, 5, 3.44, -s * .56);
    m.box(bone, s * 7, 18.49, 1.66, 1.19, 3, 1.72, -s * .71);
    for (let i = 0; i < 4; i++) {
      const y = 4.1 + i * 2.76;
      m.box(i % 2 ? 0x10695e : jade, s * (2.84 + i * .3), y, 2.7, 6 + .69 * i, 3, 3.21, s * .32);
      m.box(i === 3 ? bone : gold, s * 3.4, y + 1, 4.43, 6.22 + .45 * i, .72, .82, s * .32);
      m.box(mint, s * 4.2, y - .25, 4.41, 3.55, .47, .68, s * .32, 0, 0, gleam);
    }
    m.box(bone, s * 8.5, 11.78, 3.89, 1.21, 6.6, 1.62, -s * .23);
  }
  m.box(glass, 0, 10, 4.57, 6, 6, 2, .785);
  m.box(gold, 0, 10, 5.71, 5.04, 5.04, .58, .785);
  m.box(0x00deae, 0, 10, 6.21, 3.82, 3.82, .92, .785, 0, 0, gleam);
  m.box(pit, .55, 11.3, 6.8, .48, 3, .4, -.5);
  m.box(pit, .34, 9.41, 6.8, .41, 1.61, .4, .84);
  m.box(pit, .14, 8.06, 6.8, .35, 2.38, .4, -.43);
}

export function shells(m: Batch, t: number) {
  for (const s of [-1, 0, 1]) {
    const a = s * -.21;
    const part = (color: number, y: number, r: number, h: number, d: number, glow = 0) =>
      m.box(color, s * 4.1 - y * Math.sin(a), y * Math.cos(a) + (s ? .4 : 2), s ? -.45 : 1, r, h, d, a, 0, 0, glow);
    part(bronze, 2, 4.5, 4, 4.58);
    part(gold, .51, 5.05, 1, 5.14);
    part(glass, 4, 4.65, .61, 4.66);
    part(0xc52a13, 8.34, 4.4, 8.64, 4.38);
    part(fire, 10.92, 4.48, 1, 4.54, 1.84 + .6 * Math.sin(t * 5 + s));
    part(gold, 12.6, 4.64, 1, 4.68);
    part(glass, 13.81, 3.8, 1.77, 3.8);
    part(honey, 14.76, 2.8, .64, 2.83, 2);
  }
  m.box(coal, 0, 6, 0, 16.2, 3.34, 6.9);
  m.box(gold, 0, 6, 3.67, 4.35, 4.35, 1.03, .785);
  m.box(glass, 0, 6, 4.28, 3.32, 3.32, .8, .785);
  for (const s of [-1, 0, 1]) m.box(honey, s * .97, 6, 4.82, .56, 2.23, .61, -.24, 0, 0, 2);
}

export function belt(m: Batch, t: number, small: boolean) {
  if (small) {
    m.ring(bronze, 8, 0, 6, 3.53, 6, 10);
    m.ring(gold, 8, 3, 6, 2.8, 1, 10, 0, 0, .86);
    m.ring(mint, 8, 4, 6, 1.35, 1.4, 10, 0, 1.6 + .5 * Math.sin(t * 5), .48);
    m.box(jade, 8.5, 4.8, 0, 3.2, 8.88, 6, .56);
    return;
  }
  m.ring(jade, 8.1, .1, 6, 3.53, 4.8, 12);
  m.ring(glass, 8.1, .18, 4.34, 1.26, 4.9, 12);
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    const x = 6.26 * Math.sin(a), y = 8.1 + 6.26 * Math.cos(a);
    const pulse = Math.pow(Math.max(0, Math.cos(a - t * 2.9)), 6);
    m.box(bronze, x, y, 1.2, 2.13, 2.42, 8.51, -a);
    m.box(gold, x, y, 3.1, 2.34, 2.6, .81, -a);
    m.box(slate, x, y, 5.7, 1.62, 1.68, 1.61, -a);
    m.box(mint, x, y, 6.64, 1.1, 1.1, 1, -a, 0, 0, .92 + 3 * pulse);
  }
  for (let i = 0; i < 3; i++) {
    m.box(jade, 7.7 + i * 1.67, 6.4 - i * 2.34, 0, 2.63, 2.51, 8.55, .55);
    m.box(gold, 7.7 + i * 1.67, 6.4 - i * 2.34, 4.64, 2.38, 2.23, 1.03, .55);
  }
}

export function captive(m: Batch, t: number, small: boolean) {
  if (small) {
    m.ring(gold, 8, 0, 6.5, 2.32, 5, 10);
    m.ring(0xa925ff, 8, 1, 4.87, 1.52, 4, 10, t * .67, 2.5);
    m.box(pit, 0, 8, 0, 7.11, 7.11, 5, .79);
    m.box(pit, 0, 8, 0, 7, 7, 5.1);
    for (const s of sides) m.box(bronze, s * 6.7, 8, 0, 3, 9.8, 6);
    return;
  }
  m.box(glass, 0, 1.24, 0, 12, 2.51, 7);
  m.box(bronze, 0, 2.51, 0, 10, .89, 7.3);
  m.ring(slate, 10, 0, 7.68, 1.6, 4.33, 12);
  m.ring(gold, 10, 2.31, 7.43, .66, .67, 12);
  m.ring(0xa925ff, 10, 1, 5.62, 1.52, 3, 16, t * .67, 2.5, .88);
  m.ring(0xfe68ff, 10, .61, 4.69, .67, 3.72, 14, -t * .51, 2.8);
  for (let i = 0; i < 3; i++)
    m.box(0x03020b, 0, 10, .62, 7.3, 7.3, 6.62, i * Math.PI / 6 + t * .21);
  for (const s of sides) {
    m.box(bronze, s * 8, 10, 0, 2.74, 8, 6.4);
    for (const n of sides) {
      m.box(bone, 6.58 * s, 10 + n * 4.34, 3.67, 4.89, 1.59, 2.44, -s * n * .32);
      m.box(shade, 4.16 * s, 10 + n * 4.47, 4.43, 2.72, .88, 1.76, s * n * .28);
    }
  }
}
