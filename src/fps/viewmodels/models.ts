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
  hotSteel,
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
    m.pipe([s * 2.85, y - 1.76, z + 2.63], [s * 2.42, y - 4.73, z + 3.48], 0.89, bone, 6, 0.11);
    m.box([s * 4.2, y + 2.9, z + 0.29], [2.2, 2.82, 1.82], brass, 0.6, [0, 0, -s * 0.36]);
    m.box([s * 4.2, y + 3.25, z + 1.19], [1.45, 1.71, 0.49], glass, 0.33, [0, 0, -s * 0.36]);
    m.box([s * 4.2, y + 3.25, z + 1.48], [0.61, 1.04, 0.16], fire, 0.07, [0, 0, -s * 0.36]);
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

function throat(body: Casting, jaw: Casting, z: number, serpent: boolean) {
  body.box([0, 0.76, z], [8.49, 7.28, 1.42], seam, 1.47);
  body.box([0, 0.7, z + 0.77], [6.94, 4.4, 0.44], rust, 0.8);
  body.box([0, 0.7, z + 1.05], [5.81, 3.72, 0.45], hotSteel, 1);
  for (const s of sides) {
    body.box([s * 3.68, 0.8, z + 1], [0.55, 5.8, 0.77], gold, 0.17);
    jaw.box([s * 3.51, -1.6, z + 1.39], [1.38, 2.76, 2.92], serpent ? jade : stone, 0.58, [0, 0, -s * 0.26]);
    jaw.pipe([s * 1.58, -1.47, z + 2.49], [s * 1.44, -0.03, z + 2.76], 0.58, bone, 5, 0.05);
    for (let i = 0; i < 3; i++)
      body.box(
        [s * (0.4 + i * 0.82), 0.68, z + 1.38],
        [0.46, 2.87 - i * 0.61, 0.41],
        serpent ? plasma : i === 0 ? sun : fire,
        0.19,
      );
  }
  jaw.box([0, -2.28, z + 1.92], [7.3, 1.84, 2.5], serpent ? mint : stone, 0.6);
  jaw.box([0, -2.56, z + 3.19], [4, 0.8, 0.46], brass, 0.21);
  jaw.box([0, -2.57, z + 3.49], [1.38, 1.38, 0.41], serpent ? fire : jade, 0.16, diamond);
}

export function scatter(body: Casting, slide: Casting, head: Casting, jaw: Casting) {
  body.box([0, -3, -7], [12, 5, 32], black, 1);
  body.box([0, -0.4, 4], [14.3, 9.5, 13], rust, 2);
  body.box([0, -0.2, 6], [14.65, 9.7, 3], brass, 1.9);
  body.box([0, 0, 9], [13.6, 9.8, 4], iron, 2.1);
  body.box([0, 0.2, 10.7], [12.6, 9, 2.2], black, 1.8);
  body.box([-7.35, 0.3, 1], [0.44, 5.4, 6.46], brass, 0.21);
  fret(body, -7.6, 0.3, 1, 0.74, seam, gold);
  throat(body, jaw, 11.92, false);
  mask(head, 2.52, 12.74);
  for (const s of sides) {
    const x = s * 3.84;
    slide.tube(x, 1, -38, -1, 3.62, hotSteel);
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
    body.box([s * 7.04, 1.14, -2.88], [2.76, 4.21, 6.76], black, 0.61);
    body.box([s * 7.05, 3.17, -2.88], [2.42, 0.61, 6.57], brass, 0.22);
    body.box([s * 7.05, 3.53, -2.88], [1.84, 0.19, 5.28], seam);
    body.tube(s * 7.03, 3.36, -5.28, -0.57, 0.71, red, 8);
    body.tube(s * 7.03, 3.36, -1.62, -0.55, 0.79, gold, 8);
    for (let i = 0; i < 3; i++) {
      const z = -8.8 + i * 2.5;
      slide.pipe([s * 6.05, 2.98, z], [s * 7.16, 5.46, z + 1.04], 0.91, glass, 5, 0.06);
      slide.pipe([s * 6.05, 2.98, z], [s * 6.35, 3.85, z + 0.36], 0.99, gold, 5, 0.78);
    }
  }
  slide.box([0, 4.01, -24], [1.16, 1.21, 26], iron, 0.34);
  slide.box([0, 5.34, -35], [0.76, 1.84, 1], gold, 0.16);
  slide.box([0, 5.77, -34.45], [0.45, 0.69, 0.21], sun);
  body.box([0, 4.3, 1], [5, 2.42, 14], black, 0.71);
  for (let i = 0; i < 6; i++) body.box([0, 5.62, -5 + 2 * i], [4.3, 0.46, 0.95], iron, 0.12);
}

export function repeater(body: Casting, rotor: Casting, head: Casting, jaw: Casting) {
  rotor.tube(0, 0, -51, -11, 2.54, black);
  for (let i = 0; i < 6; i++) {
    const t = (i * Math.PI) / 3,
      x = Math.cos(t) * 4.38,
      y = Math.sin(t) * 4.38;
    rotor.tube(x, y, -54, -12, 1.77, hotSteel, 10);
    rotor.tube(x, y, -54.5, -50, 2.06, glass, 10);
    rotor.tube(x, y, -52, -51.2, 2.13, gold, 10);
    for (const z of [-46, -33, -21]) {
      rotor.tube(x, y, z, z + 1.3, 1.97, black, 8);
      rotor.tube(x, y, z + 0.4, z + 0.94, 2.04, i % 3 === 0 ? gold : steel, 8);
    }
    rotor.tube(x, y, -38, -36.7, 1.91, brass, 8);
    rotor.tube(x, y, -30, -28, 1.85, iron, 8);
    rotor.tube(x, y, -26, -25, 1.94, hotSteel, 8);
  }
  for (const z of [-50, -35, -18]) {
    rotor.tube(0, 0, z, z + 2.9, 6.69, black);
    rotor.tube(0, 0, z + 0.42, z + 0.94, 6.81, gold);
    rotor.tube(0, 0, z + 1.23, z + 2.31, 6.8, iron);
    for (let i = 0; i < 6; i++) {
      const t = (i * Math.PI) / 3;
      rotor.box([6.64 * Math.cos(t), 6.64 * Math.sin(t), z + 1.5], [1.04, 1.51, 3.61], i % 3 ? steel : plasma, 0.16, [
        0,
        0,
        t,
      ]);
    }
  }
  body.tube(0, 0, -15, 8, 8.64, patina);
  body.tube(0, 0, -15, -12, 8.89, brass);
  body.tube(0, 0, -14.6, -14, 8.98, gold);
  body.tube(0, 0, -11, -9.8, 8.83, plasma);
  body.box([0, -0.6, 3], [19.77, 15.5, 19.8], glass, 3.2);
  body.box([0, 0, 8.3], [20.62, 15.78, 5], jade, 3.05);
  body.box([0, 0, 10.51], [19.6, 14.84, 2.42], brass, 2.65);
  body.box([0, 0, 11.7], [16.4, 13.82, 2.31], patina, 2.7);
  body.box([-9.42, 2.7, 2.45], [4.16, 6.2, 11.86], iron, 0.79);
  body.box([-11.31, 2.81, 2.45], [1.52, 4.51, 10.7], seam, 0.41);
  body.box([-11.4, 5.49, 2.45], [1.53, 0.81, 11.64], gold, 0.22);
  body.box([0, 8.42, -2.24], [4, 1.62, 19.8], glass, 0.61);
  for (let i = 0; i < 6; i++) {
    body.box([0, 9.32, -10 + i * 2.91], [3.21, 0.75, 1.77], i === 5 ? gold : iron, 0.16);
  }
  throat(body, jaw, 13, true);
  head.box([0, 4.8, 13.1], [14.93, 7.3, 3.1], jade, 2.1);
  head.box([0, 4.86, 14.82], [12.83, 5.18, 1.65], seam, 1.51);
  for (const s of sides) {
    for (let i = 0; i < 6; i++) {
      body.box([s * 5.31, 7.31, -10.61 + i * 3.39], [5.12, 1.92, 3.77], i % 2 ? jade : mint, 0.54, [
        -0.26,
        -s * 0.22,
        -s * 0.31,
      ]);
    }
    head.box([s * 3.78, 5, 15.48], [4.36, 1.64, 1.39], fire, 0.59, [0, 0, s * 0.31]);
    head.box([s * 3.78, 5, 16.27], [0.74, 1.62, 0.25], seam, 0.23);
    head.box([s * 3.86, 6.69, 15.91], [6.3, 1.91, 1.83], mint, 0.58, [0, 0, s * 0.36]);
    head.box([s * 4.16, 7.54, 15.86], [6.96, 0.64, 1.87], gold, 0.22, [0, 0, s * 0.36]);
    head.box([s * 4.98, 2.76, 15.34], [4.73, 1.72, 2.11], stone, 0.42, [0, 0, s * 0.28]);
    head.box([s * 1.71, 2.97, 16.74], [3.67, 2.37, 2.49], jade, 0.8);
    head.box([s * 1.35, 3.13, 18.02], [1.16, 0.75, 0.26], seam, 0.11, [0, 0, s * 0.24]);
    head.pipe([s * 3, 2.5, 16.34], [s * 2.41, -1.83, 17.37], 1.04, bone, 6, 0.14);
    body.tube(s * 7.49, 1, 11, 13.21, 2.77, stone, 8);
    body.tube(s * 7.49, 1, 13, 13.73, 2.29, glass, 8);
    body.tube(s * 7.49, 1, 13.71, 14, 1.71, gold, 8);
    body.tube(s * 7.49, 1, 14, 14.19, 0.96, plasma, 8);
  }
  head.box([0, 6.79, 16.07], [3.67, 3.67, 1.16], brass, 0.37, diamond);
  head.box([0, 6.79, 16.74], [2.74, 2.74, 0.48], gold, 0.29, diamond);
  head.box([0, 6.79, 17.06], [1.94, 1.94, 0.31], glass, 0.17, diamond);
  head.box([0, 6.79, 17.28], [1.19, 1.19, 0.14], plasma, 0, diamond);
}

export function plumes(m: Casting, s: number) {
  for (let i = 0; i < 5; i++) {
    const t = s * (0.37 + i * 0.25);
    const len = 11.7 - i * 0.93;
    const dx = Math.sin(t),
      dy = Math.cos(t);
    const rot: Point = [0.14, 0, -t];
    const z = -i * 1.16;
    const color = [mint, jade, red, jade, mint][i];
    m.box([dx * len * 0.54, dy * len * 0.54, z], [2.51, len, 1.35], color, 0.6, rot);
    m.pipe(
      [dx * len, dy * len, z + 0.52],
      [dx * (len + 2.32), dy * (len + 2.32), z + 0.88],
      1.31,
      i % 2 ? bone : gold,
      4,
      0.05,
    );
    m.box([dx * len * 0.63, dy * len * 0.63, z + 1.01], [0.4, len * 0.73, 0.36], i === 2 ? sun : plasma, 0, rot);
    for (let j = 0; j < 2; j++) {
      const r = len * (0.64 + j * 0.19);
      m.box([dx * r, dy * r, z + 1.08], [2.33, 0.54, 0.31], j ? brass : patina, 0, rot);
    }
  }
}

export function accelerator(body: Casting, jaws: Casting, corona: Casting, disk: Casting) {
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
  body.tube(0, 0.52, 13.33, 13.64, 3.94, hotSteel, 16);
  corona.tube(0, 0, -0.64, 0, 4.17, fire, 24);
  corona.tube(0, 0, 0, 0.24, 3.91, sun, 24);
  corona.tube(0, 0, 0.24, 0.35, 3.67, ice, 24);
  disk.tube(0, 0, -0.22, 0, 3.29, "#04010c", 24);
  for (let i = 0; i < 18; i++) {
    const t = (i * Math.PI) / 9,
      r = 4.31;
    corona.box([r * Math.cos(t), r * Math.sin(t), 0.1], [i % 3 ? 1.21 : 2.76, 0.37, 0.57], i % 3 ? fire : sun, 0.13, [
      0,
      0,
      t + 0.44,
    ]);
  }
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
    for (let i = 0; i < 3; i++) {
      const x = s * (8.76 + i * 0.79),
        y = 8.45 - i * 2.44,
        z = 3.35 - i * 2.52;
      body.pipe([x, y - 4, z], [x + s * 2.4, y + 0.51, z + 2.92], 1.61, glass, 6, 1.35);
      body.pipe([x + s * 2.4, y + 0.51, z + 2.92], [x + s * 2.71, y + 1.42, z + 3.28], 1.52, brass, 6);
      body.pipe([x + s * 2.71, y + 1.42, z + 3.28], [x + s * 2.61, y + 1.92, z + 3.61], 1.26, sun, 6);
      body.pipe([x + s * 2.61, y + 1.92, z + 3.61], [x + s * 1.55, y + 5.11 - i * 0.65, z + 4.33], 1.21, black, 5, 0.06);
    }
  }
  fret(body, -11.75, 0.83, -1, 1.29, ash, mint);
}

export function talons(m: Casting) {
  for (const i of [-1, 0, 1]) {
    const x = -1.49 + i * 2.61;
    m.box([x, 3.76, -3.41], [1.98, 1.91, 5.54], gold, 0.47);
    m.pipe([x, 4.22, -3.67], [x + i * 1.89, 7.03, -13.2], 1.32, glass, 5, 0.92);
    m.pipe([x, 4.93, -3.67], [x + i * 1.89, 7.93, -13.2], 0.43, plasma, 4, 0.28);
    m.pipe([x + i * 1.89, 7.03, -13.2], [x + i * 2.3, 5.41, -18.45], 1.12, steel, 5, 0.04);
    for (let j = 0; j < 3; j++) {
      m.box([x + i * j * 0.52, 5.26 + j * 0.7, -5.59 - j * 2.69], [1.9, 0.74, 0.65], j === 0 ? brass : jade, 0.24, [
        0.32,
        -i * 0.18,
        0,
      ]);
    }
  }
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
