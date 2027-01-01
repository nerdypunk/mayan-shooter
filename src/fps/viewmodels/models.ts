import {
  Casting,
  ash,
  black,
  bone,
  brass,
  cut,
  fire,
  glass,
  gold,
  hide,
  ice,
  iron,
  jade,
  leather,
  mint,
  patina,
  plasma,
  red,
  rust,
  seam,
  steel,
  stone,
  sun,
  type Point,
} from "./foundry";

const sides = [-1, 1];
const diamond: Point = [0, 0, Math.PI / 4];

function bolt(m: Casting, x: number, y: number, z: number, r = 0.43) {
  m.tube(x, y, z, z + 0.22, r, black, 8);
  m.tube(x, y, z + 0.2, z + 0.32, r * 0.68, steel, 6);
  m.box([x, y, z + 0.33], [r * 0.9, r * 0.26, 0.08], seam);
}

function fret(m: Casting, x: number, y: number, z: number, scale: number, a: string, b: string) {
  for (const [i, j, w, h] of [
    [0, 0, 7, 1],
    [0, 1, 1, 4],
    [1, 4, 4, 1],
    [4, 2, 1, 2],
    [2, 2, 2, 1],
    [6, 1, 1, 5],
  ]) {
    m.box([x, y + (j + h / 2 - 3) * scale, z + (i + w / 2 - 3.5) * scale], [0.14, h * scale, w * scale], a);
  }
  m.box([x - 0.05, y + 1.5 * scale, z - 1 * scale], [0.16, scale, scale], b);
}

function mask(m: Casting, y: number, z: number) {
  m.box([0, y, z], [10, 7, 2], ash, 1.2);
  m.box([0, y, z + 0.7], [9.4, 6.8, 1.4], stone, 1);
  m.box([0, y + 0.3, z + 1.4], [8, 3.7, 0.6], seam, 0.9);
  for (const s of sides) {
    const slope: Point = [0, 0, s * 0.31];
    m.box([s * 2.15, y + 1.77, z + 1.8], [4, 1.45, 1.4], cut, 0.48, slope);
    m.box([s * 2.15, y + 2.03, z + 1.87], [4, 1.03, 1.5], bone, 0.26, slope);
    m.box([s * 2.05, y + 0.53, z + 1.83], [2.75, 0.77, 0.42], fire, 0.2, slope);
    m.box([s * 1.92, y + 0.56, z + 2.05], [1.21, 0.48, 0.2], sun, 0.1, slope);
    m.box([s * 3.3, y - 1.09, z + 1.85], [2.5, 1.56, 1.1], stone, 0.31);
    m.box([s * 2.82, y - 2.45, z + 1.83], [1.16, 2.2, 1.4], bone, 0.31, [0, 0, -s * 0.16]);
    m.tube(s * 4.55, y + 0.07, z + 1, z + 1.94, 1.14, brass, 8);
    m.tube(s * 4.55, y + 0.07, z + 1.92, z + 2.24, 0.77, jade, 8);
    m.tube(s * 4.55, y + 0.07, z + 2.2, z + 2.4, 0.39, mint, 8);
    m.box([s * 1.38, y - 1.5, z + 2.5], [1.69, 1.8, 1.05], cut, 0.31);
    m.box([s * 1.29, y - 1.6, z + 3.05], [0.79, 0.59, 0.16], seam, 0.14);
    m.box([s * 0.84, y - 2.58, z + 1.9], [1.42, 0.8, 0.76], bone, 0.1);
  }
  m.box([0, y + 0.1, z + 2.42], [1.95, 3.4, 1.5], stone, 0.45);
  m.box([0, y + 2.5, z + 2.47], [2.1, 2.1, 0.97], gold, 0.21, diamond);
  m.box([0, y + 2.5, z + 3.06], [1.48, 1.48, 0.4], jade, 0.16, diamond);
  m.box([0, y + 2.5, z + 3.31], [0.68, 0.68, 0.14], plasma, 0, diamond);
}

export function scatter(body: Casting, slide: Casting) {
  body.box([0, -3, -7], [12, 5, 32], black, 1);
  body.box([0, -0.4, 4], [14.3, 9.5, 13], rust, 2);
  body.box([0, -0.2, 6], [14.65, 9.7, 3], brass, 1.9);
  body.box([0, 0, 9], [13.6, 9.8, 4], iron, 2.1);
  body.box([0, 0.2, 10.7], [12.6, 9, 2.2], black, 1.8);
  body.box([-7.35, 0.3, 1], [0.44, 5.4, 6.46], brass, 0.21);
  fret(body, -7.6, 0.3, 1, 0.74, seam, gold);
  mask(body, 1.12, 11);
  for (const s of sides) {
    const x = s * 3.84;
    slide.tube(x, 1, -38, -1, 3.62, glass);
    slide.tube(x, 1, -38.4, -34, 3.97, iron);
    slide.tube(x, 1, -37.55, -36.6, 4.04, gold);
    slide.tube(x, 1, -34, -33, 3.81, fire);
    slide.tube(x, 1, -32.8, -31, 3.92, brass);
    for (let i = 0; i < 5; i++) {
      const z = -28 + i * 3.3;
      slide.tube(x, 1, z, z + 1, 3.81, steel);
      slide.tube(x, 1, z + 0.76, z + 1.36, 3.87, black);
    }
    slide.tube(x, 1, -12, 2, 3.98, red);
    slide.tube(x, 1, -12, -10, 4.09, brass);
    slide.tube(x, 1, -11.72, -11.3, 4.15, gold);
    for (let i = 0; i < 3; i++) {
      slide.box([x, 4.94, -8 + i * 2.15], [2.3, 0.28, 1.11], seam);
      slide.box([x, 5.09, -8 + i * 2.15], [1.97, 0.12, 0.47], fire);
    }
    body.box([s * 5.55, 2, 2], [4.2, 7, 7.8], red, 1.29);
    body.box([s * 5.55, 3, 5.53], [3.74, 4.99, 2.88], brass, 1.12);
    body.box([s * 5.55, 4.7, 4.92], [2.94, 2.71, 4.2], gold, 0.8);
    body.box([s * 5.5, 5.75, 5.38], [1.58, 1.06, 3.24], black, 0.22);
    body.box([s * 5.5, 5.99, 6.98], [0.71, 0.4, 0.21], sun);
    bolt(body, s * 5.94, 1.68, 11.1);
    body.pipe([s * 7.33, 0, 5.2], [s * 7.33, 0, -13], 0.67, brass);
    body.pipe([s * 7.33, 0, -13], [s * 6.6, -3, -17], 0.67, gold);
  }
  slide.box([0, 4.01, -24], [1.16, 1.21, 26], iron, 0.34);
  slide.box([0, 5.34, -35], [0.76, 1.84, 1], gold, 0.16);
  slide.box([0, 5.77, -34.45], [0.45, 0.69, 0.21], sun);
  body.box([0, 4.3, 1], [5, 2.42, 14], black, 0.71);
  for (let i = 0; i < 6; i++) body.box([0, 5.62, -5 + 2 * i], [4.3, 0.46, 0.95], iron, 0.12);
}

export function repeater(body: Casting, rotor: Casting) {
  body.tube(0, 0, -20, 4, 4, iron);
  for (let i = 0; i < 5; i++) {
    const t = (i * 2 * Math.PI) / 5;
    const x = Math.sin(t) * 2.25,
      y = Math.cos(t) * 2.25;
    rotor.tube(x, y, -48, -19, 1.21, steel, 8);
    rotor.tube(x, y, -48.4, -45, 1.35, glass, 8);
    rotor.tube(x, y, -43, -42, 1.3, plasma, 8);
    rotor.tube(x, y, -35, -29, 1.31, black, 8);
  }
  for (const z of [-45, -31, -24]) {
    rotor.tube(0, 0, z, z + 2, 3.94, black);
    rotor.tube(0, 0, z + 0.44, z + 1.2, 4, brass);
    rotor.tube(0, 0, z + 1.22, z + 1.55, 4, plasma);
  }
  body.tube(0, 0, -22, -17, 4.55, jade);
  body.box([0, -0.61, -2], [9.5, 9.6, 31], patina, 1.75);
  body.box([0, -0.45, 8], [9.92, 10, 10], jade, 1.65);
  body.box([0, -0.3, 13], [9.6, 9.2, 3.1], iron, 1.88);
  body.box([0, 0.1, 14.45], [8, 7.94, 1.6], black, 1.6);
  body.box([0, 0.24, 15.28], [6.26, 6.12, 0.87], brass, 1.3);
  body.box([0, 0.24, 15.84], [5.64, 5.41, 0.66], glass, 1);
  for (let i = 0; i < 3; i++) {
    body.box([0, -1.06 + i * 1.31, 16.19], [3.61 - i * 0.56, 0.61, 0.18], i === 2 ? ice : plasma);
  }
  body.box([0, 4, -3], [5.12, 1.9, 30], iron, 0.61);
  for (let i = 0; i < 11; i++) body.box([0, 5, -15 + i * 2.5], [4.71, 0.9, 1.42], black, 0.17);
  body.box([0, 5.31, -7], [0.62, 0.61, 20], plasma);
  for (const s of sides) {
    body.box([s * 3.42, 3.6, -7], [2, 2.4, 22], jade, 0.66);
    for (let i = 0; i < 6; i++) body.box([s * 3.74, 4.7, -14 + i * 2.72], [1.66, 0.63, 1.6], mint, 0.13);
    body.box([s * 4.93, 0, 9], [0.78, 5, 6.22], brass, 0.36);
    body.box([s * 2.89, 6.71, 6], [1.54, 5.61, 2.78], glass, 0.43, [0, 0, -s * 0.22]);
    body.box([s * 3.32, 8.94, 6.03], [1.83, 1.64, 2.88], stone, 0.38);
    body.box([s * 3.21, 8.98, 7.58], [0.95, 0.75, 0.16], plasma);
    body.box([s * 2.25, 6.02, 7.53], [1.24, 0.41, 0.24], mint);
    bolt(body, s * 3.52, 2.1, 15.22, 0.38);
  }
  fret(body, -5.34, 0, 9, 0.68, black, plasma);
  for (let i = 0; i < 4; i++) {
    body.box([-4.83, 1.1, -0.54 + i * 1.21], [0.4, 3.9, 0.67], patina, 0.1, [0.36, 0, 0]);
  }
  body.box([0, 5.86, -16], [0.81, 3.14, 1.16], brass, 0.2);
  body.box([0, 7.14, -15.39], [0.55, 0.86, 0.11], ice);
  const x = -6.29;
  body.tube(x, -0.55, -7, 3, 4.57, black, 12);
  for (let i = 0; i < 4; i++) body.tube(x, -0.55, -6 + i * 1.9, -5 + i * 1.9, 4.72, brass, 12);
  body.tube(x, -0.55, 2, 3.4, 4.89, stone);
  body.tube(x, -0.55, 3.38, 4, 4.17, ash);
  body.tube(x, -0.55, 4, 4.55, 3.32, jade);
  body.tube(x, -0.55, 4.51, 4.82, 2.46, glass);
  body.tube(x, -0.55, 4.78, 5, 1.7, plasma, 8);
  body.tube(x, -0.55, 5, 5.21, 1.11, ice, 8);
  for (let i = 0; i < 8; i++) {
    const t = (i * Math.PI) / 4;
    body.box([x + 3.94 * Math.cos(t), -0.55 + 3.94 * Math.sin(t), 4], [1.31, 1.03, 0.61], i % 2 ? cut : bone, 0.19, [
      0,
      0,
      t,
    ]);
  }
}

export function accelerator(body: Casting, jaws: Casting) {
  body.box([0, -3, -6], [18, 8.5, 32], glass, 2);
  body.tube(0, 0.6, -34, 7, 5.6, brass, 8);
  body.tube(0, 0.6, -32, 7, 5.77, black, 8);
  for (let i = 0; i < 8; i++) {
    const z = -31 + i * 3.7;
    body.tube(0, 0.6, z, z + 1.61, 5.89, i % 2 ? sun : fire, 8);
    body.tube(0, 0.6, z + 1.55, z + 2.1, 6.14, gold, 8);
  }
  body.box([0, -0.7, 6], [18.67, 12.3, 9.31], iron, 2.6);
  body.box([0, -0.58, 10.41], [17, 10.8, 2.2], black, 2.36);
  body.tube(0, 0.52, 7, 12, 6.66, brass, 16);
  body.tube(0, 0.52, 11.84, 12.65, 6.26, gold, 16);
  body.tube(0, 0.52, 12.52, 13, 5.68, ash, 16);
  body.tube(0, 0.52, 12.9, 13.38, 4.36, glass);
  body.tube(0, 0.52, 13.32, 13.56, 3.92, fire);
  body.tube(0, 0.52, 13.49, 14, 3.46, rust);
  body.tube(0, 0.52, 13.97, 14.52, 2.97, sun);
  body.pipe([0, 0.52, 14.5], [0, 0.52, 15.08], 2.34, fire, 12, 2.07);
  body.tube(0, 0.52, 15.03, 15.44, 2.08, glass, 12);
  body.box([0, 0.52, 15.5], [2.09, 2.09, 0.43], gold, 0.2, diamond);
  body.box([0, 0.52, 15.79], [1.45, 1.45, 0.3], seam, 0.1, diamond);
  body.box([0, 0.52, 15.99], [0.75, 0.75, 0.16], ice, 0, diamond);
  for (let i = 0; i < 12; i++) {
    const t = (i * Math.PI) / 6;
    const x = 5.19 * Math.cos(t),
      y = 0.52 + 5.19 * Math.sin(t);
    body.box([x, y, 13.24], [1.69, 2.31, 1.21], i % 3 ? stone : jade, 0.32, [0, 0, t]);
    body.box([x, y, 13.9], [0.87, 0.51, 0.16], i % 3 ? cut : plasma, 0, [0, 0, t]);
  }
  for (const s of sides) {
    const x = s * 7.6;
    jaws.box([x, 1, -21], [6.7, 11.8, 34], glass, 2.21);
    jaws.box([x, 2, -34], [7.37, 13.42, 11], jade, 2.51);
    jaws.box([x, 3.2, -36], [7.83, 14.11, 3], gold, 2);
    jaws.box([x, 7.75, -36], [3.8, 9.44, 7.52], black, 1.52, [-0.35, 0, 0]);
    jaws.box([x, 10.52, -36], [2.01, 1.26, 7.41], fire, 0.46, [-0.35, 0, 0]);
    jaws.box([x, 3.42, -23], [7.01, 8.6, 10.22], stone, 1.54);
    for (let i = 0; i < 3; i++) {
      jaws.box([x, 7.7, -26 + i * 2.89], [4.85, 0.51, 1.42], cut, 0.13);
      jaws.box([x, 8, -26 + i * 2.89], [2.56, 0.16, 0.91], jade);
    }
    jaws.box([x, 2.3, -13], [7.21, 8.51, 11], jade, 1.6);
    jaws.box([x, 6.34, -12], [4, 1.2, 11], patina, 0.36);
    jaws.box([x, 6.95, -12], [1.43, 0.24, 10.52], plasma);
    body.box([x, 1.02, 1], [7.7, 12.4, 13.8], cut, 2.1);
    body.box([x, 1.02, -1], [8.21, 12.99, 11.32], stone, 2.1);
    body.box([x, 7.57, -0.97], [3.31, 0.23, 7.72], cut, 0.09);
    for (let i = 0; i < 3; i++) {
      body.box([x, 7.7, -3.5 + i * 2.52], [1.69, 0.29, 1.69], i === 1 ? gold : jade, 0, [0, Math.PI / 4, 0]);
    }
    body.box([x, 1.02, 5], [8.16, 12.82, 2.12], brass, 2.1);
    body.box([x, 1, 6.13], [7, 11.31, 2.61], jade, 1.72);
    body.box([x, 1, 7.6], [5.82, 9.51, 1.74], patina, 1.68);
    for (let i = 0; i < 4; i++) {
      body.box([x, 3.9 - i * 1.62, 8.55], [3.78, 0.88, 0.55], black, 0.18);
      body.box([x, 3.98 - i * 1.62, 8.86], [2.81, 0.37, 0.14], i === 3 ? sun : fire);
    }
    bolt(body, x, 5.46, 7.3, 0.52);
    body.pipe([s * 11, 0, 2], [s * 11, -3, -17], 1.26, iron);
    body.pipe([s * 11, -3, -17], [s * 10, -3, -28], 1.14, gold);
  }
  fret(body, -11.75, 0.83, -1, 1.29, ash, mint);
}

export function gauntlet(m: Casting, side: number) {
  const s = side;
  m.pipe([0, -0.45, 1], [s * 2, -3.3, 10], 3.96, leather, 8, 4.4);
  m.pipe([s * 1.5, -2.5, 7], [s * 11, -16, 46], 4.41, iron, 8, 6.6);
  m.pipe([s * 4.59, -6.9, 19.8], [s * 6.3, -9.15, 26.4], 5.61, glass, 8, 5.85);
  m.pipe([s * 4.39, -6.6, 19], [s * 4.67, -7.1, 20.5], 5.72, brass, 8);
  m.box([s * 4, -0.65, 16.55], [5.6, 1.48, 7.54], black, 0.54, [0.32, 0.22 * s, 0]);
  m.box([s * 4, 0.13, 16.55], [3.35, 0.32, 6], patina, 0.14, [0.32, 0.22 * s, 0]);
  for (let i = 0; i < 3; i++) {
    m.box([s * (3.55 + i * 0.34), 0.87 - i * 0.53, 14.87 + 1.64 * i], [2.68, 0.22, 0.73], i === 0 ? plasma : mint, 0, [
      0.32,
      0.22 * s,
      0,
    ]);
  }
  for (let i = 0; i < 3; i++) {
    const start: Point = [s * (1.2 + i * 0.76), -2.21 - i * 1.13, 5.54 + i * 3.3];
    const end: Point = [start[0] + s * 0.67, start[1] - 1, start[2] + 2.84];
    m.pipe(start, end, 4.87 + i * 0.22, i === 1 ? jade : glass, 8);
    m.pipe(start, [start[0] + s * 0.16, start[1] - 0.21, start[2] + 0.64], 5 + i * 0.22, i === 1 ? plasma : brass, 8);
  }
  m.box([s * 2.2, 1.41, 9], [5.9, 1.3, 6.48], gold, 0.51, [0.32, 0.22 * s, 0]);
  m.box([s * 2.22, 2.09, 9], [4.75, 0.71, 5.84], jade, 0.32, [0.32, 0.22 * s, 0]);
  m.box([s * 2.25, 2.5, 9], [2.48, 0.26, 2.48], mint, 0, [0.32, 0.83, 0]);
  m.box([0, 0, 0], [7.8, 7.5, 8.72], leather, 1.69);
  for (let i = 0; i < 4; i++) {
    const z = -3.3 + i * 1.97;
    m.box([s * 1.39, 1.5, z], [5, 4, 1.92], hide, 0.51);
    m.box([s * 2.49, 1.17, z], [3.72, 4.36, 1.79], leather, 0.62);
    m.box([s * 3.94, 1.75, z], [1.37, 2.56, 1.58], iron, 0.41, [0, 0, s * 0.42]);
    m.box([s * 1.64, 3.32, z], [2.5, 1, 1.65], i === 0 ? brass : steel, 0.34);
    if (s === -1) {
      m.pipe([-2.61, 3.3, z], [-3.39, 4.81, z - 0.48], 0.84, glass, 5, 0.09);
      m.pipe([-2.61, 3.3, z], [-2.82, 3.67, z - 0.14], 0.89, gold, 5, 0.78);
    }
  }
  m.box([s * 3.86, -1.81, 0.12], [1.49, 3.44, 6.13], glass, 0.64);
  m.box([s * 4.63, -1.79, 0.12], [0.37, 1.56, 4.21], jade, 0.16);
  m.box([-s * 2.36, 2, 1.54], [3.78, 3.46, 5.21], hide, 0.75, [0.35, -s * 0.33, 0]);
  m.box([-s * 1.43, 3.52, 0.31], [2.92, 2.91, 4.14], leather, 0.74, [0.35, -s * 0.31, 0]);
  m.box([-s * 1.32, 4.76, 0.15], [2.41, 0.92, 2.49], brass, 0.28, [0.35, -s * 0.31, 0]);
  m.box([-0.19 * s, 4.93, -1.22], [2.66, 2.29, 3.18], hide, 0.7, [0.19, -s * 0.58, 0]);
  m.box([-0.19 * s, 5.78, -1.16], [2.13, 0.84, 2.72], leather, 0.34, [0.19, -s * 0.58, 0]);
}
