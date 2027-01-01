// The Coloso: a starved lord of Xibalba with the long skull of a Classic noble, its ribs a second set of jaws
// over the heart, and the legs of the bone centipede, the door of the underworld, folded on its back.
import { bone, bronze, clot, glass, joint, muscle, pit, raw, shade, sides, twitch, type Sculpt } from "./rig";
import type { Object3D } from "three";
import { chisel, type Spot } from "./giants";

export const coloso: Sculpt = model => {
  const { bar, strand, shell } = chisel(model);
  const ash = 0x54483f, dead = 0x3a2d2a, fire = 0xa04204, hot = 0xa85a0c, gore = 0x4a0d12;
  const body = joint(model.root, 0, 22, 0);
  const trunk = joint(body, 0, -22, 0);

  // Spine, from the hips to the neck, bent under its own weight.
  const column: Spot[] = [[0, 13, -4], [0, 16, -4.6], [0, 19, -6.4], [0, 22, -7.8], [0, 25, -8.6], [0, 28, -8.5],
    [0, 30.6, -7.2], [0, 32.4, -4.8], [0, 33.2, -2]];
  for (let i = 0; i < column.length - 1; i++) {
    const [, y, z] = column[i], next = column[i + 1];
    bar(trunk, i % 2 ? shade : bone, [0, y, z], [0, next[1] - .5, next[2]], 2.8, 2.9);
    bar(trunk, bone, [0, y + 1.2, z - 1], [i % 3 - 1, y - .4, z - 4.1 + i * .12], .9, 1.3);
    bar(trunk, shade, [-2.7, y + 1, z - .6], [2.7, y + 1.3, z - .6], .9, 1);
  }
  bar(trunk, clot, [0, 12.6, -2.6], [0, 18, -3.4], 6.4, 4.2);
  bar(trunk, pit, [0, 15.5, -2.8], [0, 29, -4.4], 11, 5.2);
  bar(trunk, pit, [0, 17, 0], [0, 27.5, -.6], 9.5, 4);
  for (let i = 0; i < 7; i++) {
    const u = (i - 3) * 1.9;
    strand(trunk, [clot, gore, dead][i % 3], [[u * .8, 27.4, 2.6], [u * 1.15, 22.6 - i % 2, 1.6], [u * .7, 17, 2.5]],
      { n: 3, from: 2, to: 1.5, belly: .7, turn: i, flat: .6 });
  }

  // What is left of the belly.
  strand(trunk, muscle, [[-2.2, 17.4, 3.4], [-1.5, 15, .9], [-2.4, 12.6, .8]], { n: 3, from: 1.9, to: 1.3, flat: .6 });
  strand(trunk, dead, [[1.4, 17.2, 3.1], [1.1, 14.9, .6], [1.8, 12.4, .6]], { n: 3, from: 2.1, to: 1.5, flat: .6 });
  strand(trunk, clot, [[4.6, 18, 1.6], [3.7, 15, -.6], [5, 13, -1]], { n: 3, from: 2, to: 1.6 });
  strand(trunk, ash, [[-5, 18.2, 1], [-3.9, 15, -1], [-5.2, 13, -1.4]], { n: 3, from: 2.3, to: 1.7 });
  strand(trunk, raw, [[.4, 16, 2.4], [1.7, 12.4, 3.1], [.1, 9.2, 2.7], [1.1, 6.1, 3.3]], { n: 5, from: 1.2, to: .6 });
  strand(trunk, clot, [[-1.4, 15.4, 2], [-2.3, 11.2, 3.3], [-.8, 8.6, 2.5], [-1.9, 7.9, 2.9]], { n: 5, from: 1.4, to: .8 });
  model.leak(trunk, 1.1, 6, 3.3, 5.6);

  // Heart: a clenched knot of meat with the fire of the eclipse in it.
  const heart = joint(trunk, 0, 21.3, 5.6);
  bar(heart, fire, [-.5, -2.5, 0], [.6, 2.4, -.2], 3.4, 3, .6, true);
  bar(heart, hot, [-.3, -1.6, 1.2], [.6, 1.7, 1], 1.5, 1.4, .4, true);
  shell(heart, [muscle, gore, clot, gore], [0, 0, 0], [3, 3.9, 2.9], 5, 9, .9, (v, a) => Math.abs(a - .08 - v * .5) < .5 && v > -1 && v < 1);
  for (let i = 0; i < 6; i++) {
    const a = i * .62 - 1.5, lean = .5 * Math.sin(i * 4);
    strand(heart, i % 2 ? raw : gore, [[Math.sin(a) * 2, 3.7, Math.cos(a) * 1.4], [Math.sin(a + lean) * 3.1, .3, Math.cos(a) * 3.2],
      [Math.sin(a) * 1.2, -3.7, Math.cos(a) * 1.4]], { n: 4, from: .9, to: .55, belly: .2 });
  }
  strand(heart, raw, [[.8, 2.9, -.3], [2.2, 5.1, .1], [1.2, 7.4, -2]], { n: 3, from: 1.3, to: .9 });
  strand(heart, muscle, [[-1, 2.7, -.2], [-2.6, 4.4, .3], [-2.8, 6.9, -2]], { n: 3, from: 1.5, to: 1 });
  model.secondPoint = joint(trunk, 0, 21.9, 10.1);

  // Skull: the forehead slopes back as the nobles' did, and is split down the middle.
  const skull = joint(trunk, 0, 33.5, 6.2);
  bar(skull, clot, [0, -3.6, -4.4], [0, -2, -.6], 4.6, 5);
  for (const s of sides) strand(trunk, s > 0 ? muscle : dead, [[s * 2.6, 32, .5], [s * 3.6, 31.6, -2.6], [s * 7, 30.6, -4.4]],
    { n: 3, from: 2.4, to: 3.2 });
  bar(skull, pit, [0, -2.6, -1.2], [0, 6, -4.6], 6, 6);
  const cranium = (v: number, a: number) => Math.abs(a) < .62 && v > -.75 && v < .4;
  const long = joint(skull, 0, 2.2, -1.9);
  long.rotation.x = -.5;
  shell(long, [bone, bone, shade, bone, shade], [0, 0, 0], [4.5, 6.6, 5.2], 7, 13, 1.1, cranium);
  bar(long, shade, [-2.4, 5.2, 1.6], [-.6, 1.6, 5.3], .4, .5);
  bar(skull, pit, [0, -4.8, .6], [0, -1.6, 1], 7, 5.4);
  bar(skull, bone, [0, -3.5, 5.3], [0, -.9, 5.9], 1.2, 1.6);
  bar(skull, shade, [0, -7.1, 3.2], [0, -5.3, 3.9], 4.8, 4.2);
  for (let i = -2; i <= 2; i++) bar(skull, i % 2 ? shade : bone, [i * 1, -6.7, 5.6 - i * i * .2], [i * .9, -5.1, 5.6 - i * i * .2], 1.15, 1.3, i * .2);
  bar(skull, pit, [0, -10.4, 1.2], [0, -6, 1.6], 5.6, 3.4);
  const wound = joint(skull, 0, 1.3, 4.1);
  bar(wound, fire, [-.2, -1.7, .2], [.3, 3.4, -2.2], 2.2, 1.3, .3, true);
  bar(wound, hot, [.3, -1.4, 1], [-.3, .9, .3], .7, .8, .5, true);
  bar(wound, hot, [-.4, .7, .5], [.5, 2.7, -.8], .6, .8, -.3, true);
  strand(wound, gore, [[-.9, -1.6, 1.2], [.5, .3, 1], [-.5, 2.9, -.8]], { n: 4, from: .5, to: .35 });
  strand(wound, raw, [[-1.3, -2, .6], [-1, .2, 1.1], [-1.1, 3, -1.3]], { n: 3, from: .7, to: .5 });
  strand(wound, clot, [[1.3, -2, .7], [.9, .4, 1], [1.3, 3, -1.4]], { n: 3, from: .8, to: .5 });
  model.weakPoint = joint(skull, 0, 1.4, 6.15);
  const upper = [2.3, 1.6, 2.7, 1.2, 2.2, 1.9, 2.6];
  upper.forEach((h, i) => {
    const u = (i - 3) * .78;
    if (i !== 4) bar(skull, i % 3 ? bone : shade, [u * 1.03, -6.6 - h * .45, 6.5 - u * u * .17], [u * 1.02, -7 - h, 6.1 - u * u * .17], .4, .5);
    if (i !== 4) bar(skull, i % 3 ? bone : shade, [u, -6.4, 6.1 - u * u * .17], [u * 1.06, -6.9 - h * .5, 6.6 - u * u * .17], .66, .8);
  });
  const jaw = joint(skull, 0, -4.8, .2);
  bar(jaw, clot, [0, -3.1, 1.4], [0, -2.7, 5.6], 4.4, 1);
  strand(jaw, raw, [[0, -2.4, 1.2], [.5, -1.5, 4.2], [1.2, -2, 6.6], [2, -4.2, 7.2]], { n: 5, from: 1.7, to: .6, flat: .55 });
  const lower = [2.4, 1.3, 1.9, 1.1, 2.1, 1.6, 2.6];
  lower.forEach((h, i) => {
    const u = (i - 3) * .82;
    if (i !== 1) bar(jaw, i % 2 ? shade : bone, [u * .96, -3.1 + h * .5, 6.6 - u * u * .24], [u * .9, -2.5 + h * 1.15, 6.2 - u * u * .24], .38, .46);
    if (i !== 1) bar(jaw, i % 2 ? shade : bone, [u, -3.4, 6.3 - u * u * .24], [u * .94, -3 + h * .6, 6.7 - u * u * .24], .64, .74);
  });
  bar(jaw, bone, [-2.1, -3.9, 6], [2.1, -3.7, 6], 1.5, 1.5);
  model.leak(jaw, 2, -4.6, 7.2, 9);
  for (let i = 0; i < 8; i++) {
    const a = (i - 3.5) * .36, r = 3.2;
    strand(skull, pit, [[Math.sin(a) * r, 5.6 - i % 3, -6.3], [Math.sin(a) * r * 1.7, 1, -9.4 - i % 2],
      [Math.sin(a) * r * 2, -5.4 - (i * 5) % 4, -9 - i % 3 * .5]], { n: 3, from: .8, to: .4 });
  }

  // Legs of the centipede.
  const reach: Spot[][] = [
    [[0, 0, 0], [4.6, 9.6, -4], [8.6, 17.6, -1.6], [9.4, 19.6, 6.5]],
    [[0, 0, 0], [8.4, 8.8, -4.6], [16.4, 14, -2], [20.4, 11.6, 6]],
    [[0, 0, 0], [10, 5.6, -5], [19.4, 8.2, -3], [24, 3.2, 4]],
    [[0, 0, 0], [9.4, 1.4, -5], [18.6, 1.8, -4], [23.4, -5.2, 1.4]],
    [[0, 0, 0], [6.6, -2.4, -4.4], [13.4, -4, -4.6], [17.4, -11.4, -1]],
  ];
  const scythes = sides.flatMap(s => reach.map((curve, i) => {
    const leg = joint(trunk, s * 1.4, 31.4 - i * 2.9, -8.2 - Math.sin(i * .8) * .9);
    const stump = (s > 0 && i === 1) || (s < 0 && i === 3);
    const k = 1 + .09 * Math.sin(i * 5 + s);
    const spots = curve.slice(0, stump ? 3 : 4).map(([a, b, c]) => [s * a * k, b * k, c] as Spot);
    strand(leg, i % 2 ? shade : bone, spots, { n: stump ? 5 : 9, from: 2.5, to: stump ? 1.6 : .4, flat: .7, turn: .5 });
    const [a, b, c] = spots[1];
    strand(leg, clot, [[a * .7, b * .8 - .6, c * .8 - .9], [a, b - .5, c - .9], [a * 1.3, b * 1.1 - .5, c * .9 - .6]], { n: 3, from: 1.1, to: .7, belly: .6 });
    bar(leg, shade, [a * .93, b - .2, c - .7], [a * 1.06, b + 1.9, c - 1.5], 1.1, 1);
    if (stump) bar(leg, gore, spots[2], [spots[2][0] + s * .9, spots[2][1] - 1.6, spots[2][2] + .6], .8, .7);
    else {
      const [d, e, f] = spots[2];
      bar(leg, shade, [d * .96, e - .3, f - .4], [d * 1.03, e + 1.7, f - 1.1], .9, .8);
    }
    return { leg, s, i };
  }));

  const shards = Array.from({ length: 12 }, (_, i) => {
    const shard = joint(trunk, 0, 0, 0);
    strand(shard, glass, [[0, -1.6, 0], [.3, .2, 0], [.1, 2.2, .2]], { n: 2, from: .62, to: .22, flat: .6, turn: i });
    bar(shard, i % 2 ? fire : hot, [.1, -1, .2], [.3, .5, .2], .14, .2, i, true);
    return shard;
  });

  const limbs = sides.map(s => {
    const right = s > 0;
    // Face.
    bar(skull, bone, [s * .4, -1.5, 6.3], [s * 2.8, -.5, 5.9], 1.5, 2.4, .25);
    bar(skull, bone, [s * 2.5, -.6, 5.9], [s * 4.7, -.5, 3.7], 1.4, 2.1, .35);
    bar(skull, shade, [s * 4.3, -.4, 4], [s * 4.5, -3.4, 2.7], 1.1, 1.3, .4);
    bar(skull, pit, [s * 2.4, -4.2, 3.6], [s * 2.5, -1, 3.7], 3.2, 2);
    bar(skull, fire, [s * 2.05, -2.5, 4.55], [s * 2.5, -2.3, 4.55], .36, .3, .78, true);
    bar(skull, pit, [s * .6, -5, 5.6], [s * .35, -3.5, 5.9], .8, .7, .3);
    strand(skull, bone, [[s * 1.3, -5, 5.9], [s * 3.5, -4.5, 5.1], [s * 4.8, -3.7, 2.4], [s * 4.3, -2.3, -1.4]],
      { n: 4, from: 1.5, to: 1, flat: .9 });
    strand(skull, bone, [[s * 2.9, -6.1, 5], [s * 3.3, -8.3, 5.9], [s * 2.9, right ? -11 : -9.4, 5.9]],
      { n: 3, from: 1.3, to: .45 });
    strand(skull, muscle, [[s * 4, -4.2, 2.4], [s * 4, -6.8, 2.7], [s * 3.3, -9.4, 3]], { n: 3, from: 1, to: .7, flat: .5 });
    if (!right) strand(skull, dead, [[-3.1, -5.2, 4.3], [-3.7, -7.3, 4.4], [-2.9, -9.2, 4.6]], { n: 3, from: .8, to: .4 });
    strand(skull, clot, [[s * 4.3, -2.2, -.6], [s * 5.4, -4, -.4], [s * 5.3, -6, 0]], { n: 2, from: .9, to: .6 });
    if (right) {
      bar(skull, bronze, [5, -7, .2], [6.2, -7, .2], 3, 3, .4);
      bar(skull, bronze, [5, -7, .2], [6.1, -7, .2], 3, 3, 1.18);
      bar(skull, glass, [5.4, -7, .2], [6.6, -7, .2], 1.7, 1.7, .4);
    }
    strand(jaw, bone, [[s * 4.1, 1.4, -.9], [s * 4, -2, -.2], [s * 3.5, -3.5, 2.6], [s * 1.6, -3.7, 6.2]],
      { n: 4, from: 1.7, to: 1.5, flat: 1.1 });
    strand(jaw, bone, [[s * 2.6, -3.3, 5], [s * 2.9, -.9, 6], [s * 2.6, right ? .6 : 1.8, 5.9]], { n: 2, from: 1.1, to: .5 });
    // The two halves of the forehead.
    const lid = joint(skull, s * 2.5, 1.5, 3.9);
    bar(lid, bone, [-s * 1.3, -2, 1.5], [-s * 1.2, 2.9, -1], 2.5, 1, 0);
    bar(lid, shade, [-s * .2, -1.6, 1.2], [-s * .1, 3.4, -1.5], 2.1, 1.1, s * .35);
    bar(lid, bone, [-s * 2.1, .2, 1.1], [-s * 2.7, 1.3, .6], 1, .9);

    // Shoulders, back and hips.
    strand(trunk, bone, [[s * 1, 27.6, 5], [s * 6, 29.2, 5.4], [s * 12, 30.6, 1.6]], { n: 4, from: 1.3, to: 1.7 });
    strand(trunk, ash, [[s * 1.6, 33, -4.6], [s * 6.6, 32.4, -4], [s * 13, 30.6, -1.6]], { n: 4, from: 3.2, to: 4, belly: 1, round: true });
    strand(trunk, right ? muscle : dead, [[s * 2.4, 25.6, -8], [s * 7, 27, -7.4], [s * 12.4, 29.6, -2.4]],
      { n: 4, from: 3.8, to: 3.4, belly: 1.2 });
    strand(trunk, right ? dead : muscle, [[s * 2.5, 18, -5.7], [s * 7.2, 22.4, -6], [s * 11.6, 28, -2.4]],
      { n: 4, from: 2.6, to: 3.2, belly: 1.6, flat: .7 });
    bar(trunk, bone, [s * 4.6, 30.4, -8.6], [s * 7.4, 23.2, -9.3], 4, 1.1, s * .5);
    bar(trunk, shade, [s * 4, 29.3, -9.3], [s * 11.4, 31.4, -5.2], 1.3, 1.3);
    strand(trunk, right ? dead : gore, [[s * 3.4, 26.4, 5.8], [s * 7.4, 27.2, 5.6], [s * 12, 28.8, 1.6]],
      { n: 4, from: 1.3, to: 2.4, belly: .8, round: true });
    strand(trunk, shade, [[s * 1, 13.4, -4.6], [s * 4.4, 16.4, -3.9], [s * 7, 16.2, -.6], [s * 4.6, 13, 1.8]],
      { n: 5, from: 1.9, to: 1.5, flat: 1.4 });
    bar(trunk, clot, [s * 2, 14, -2.6], [s * 5.7, 13.6, -1.8], 4.4, 4.6);

    // Ribs: the back half is fixed, the front half opens like a jaw.
    const cage: Object3D[] = [];
    for (let i = 0; i < 6; i++) {
      const y = 26 - i * 1.85, out = 9.4 - i * i * .13, color = (i + (right ? 1 : 0)) % 3 ? bone : shade;
      strand(trunk, color, [[s * 1.2, y + 1.4, -8], [s * 6, y + 1.1, -6.6], [s * out, y + .1, -1.8], [s * out, y - .4, 1.2]],
        { n: 4, from: 1.3, to: 1.5, flat: .8 });
      const broken = (right && i === 1) || (!right && i === 4);
      const tip = -s * (1.5 + i % 2 * .7);
      const hinge = joint(trunk, s * out, y - .4, 1);
      const rib: Spot[] = [[0, 0, 0], [-s * out * .17, -.8, 5.2], [-s * out * .58, -1.6, 8.3], [tip - s * out, -2.7, 8.6 + i % 2 * .5]];
      cage.push(hinge);
      strand(hinge, color, rib.slice(0, broken ? 3 : 4),
        { n: broken ? 3 : 6, from: 1.75, to: broken ? 1.3 : .4, flat: .85 });
      if (i < 5) strand(hinge, i % 2 ? clot : gore, [[0, -1, 0], [-s * out * .17, -1.8, 4.7], [-s * out * .44, -2.4, 6.6]],
        { n: 2, from: 1.1, to: .5, flat: .7 });
    }

    // Trophies at the belt.
    for (let i = 0; i < 3; i++) {
      if (!right && i === 2) continue;
      const a = s * (.62 + i * .68), cx = Math.sin(a) * 7.2, cz = Math.cos(a) * 4.6 - 1.4, cy = 10.8 - (i * 7 + (right ? 2 : 0)) % 3;
      const head = joint(trunk, cx, cy, cz);
      head.rotation.set(.16, a, s * .12 * (i - 1));
      bar(head, clot, [0, 1, 0], [0, 14.4 - cy, -.6], .45, .45);
      bar(head, bone, [0, -.3, -.3], [0, 1.7, -.7], 2.3, 2.5);
      bar(head, shade, [0, -1.3, .2], [0, -.2, .1], 1.7, 1.8);
      for (const e of sides) bar(head, pit, [e * .56, -.15, .85], [e * .6, .65, .75], .75, .5);
      if (i !== 1) bar(head, bone, [-.7, -2, .5], [.7, -2.2, .5], .7, 1.1);
    }

    // Legs.
    const leg = joint(model.root, s * 5.4, 14.3, -1.6);
    const knee: Spot = [s * 2.9, -5.6, 5];
    bar(leg, clot, [0, 0, 0], knee, 4.6, 4.6);
    strand(leg, ash, [[-s * .6, .8, 1], [s * .6, -2.4, 4], [s * 2.3, -5.4, 6]], { n: 4, from: 2.7, to: 1.9, belly: 1.3, round: true });
    strand(leg, right ? gore : dead, [[s * 2, 1, .4], [s * 4, -2.4, 2.4], [s * 4, -5.6, 4.6]], { n: 4, from: 2.5, to: 1.6, belly: 1.2, turn: .5 });
    strand(leg, dead, [[s * .6, 0, -2], [s * 1.6, -3.6, -.4], [s * 2.6, -6, 2.6]], { n: 3, from: 3.4, to: 1.8, belly: 1.3 });
    bar(leg, bone, [s * 2.6, -4.6, 6.1], [s * 3, -7, 6.3], 2.8, 2, .1);
    const shin = joint(leg, ...knee);
    const ankle: Spot = [s * .7, -6.9, -5.6];
    strand(shin, bone, [[0, .2, .8], [s * .6, -3.2, -1.2], [s * .7, -6.9, -4.6]], { n: 3, from: 2, to: 1.6 });
    strand(shin, clot, [[s * 1, .2, -.8], [s * 1.9, -2.6, -3.6], [s * .9, -6.6, -6]], { n: 3, from: 2.2, to: 1.3, belly: 1.3 });
    strand(shin, right ? ash : muscle, [[-s * 1, .1, -.8], [-s * .8, -2.7, -3.8], [s * .5, -6.6, -6]], { n: 3, from: 2.2, to: 1.3, belly: 1.2 });
    bar(shin, shade, [ankle[0], ankle[1] - 1, ankle[2] - 1.9], [ankle[0], ankle[1] + .2, ankle[2] + 1.4], 2.8, 2.8);
    for (let i = -1; i <= 1; i++) {
      const fan = i * .42 + s * .12, len = 5.6 - Math.abs(i) * .7;
      const tx = ankle[0] + Math.sin(fan) * len, tz = ankle[2] + Math.cos(fan) * len;
      strand(shin, i ? dead : ash, [[ankle[0] + i * .8, ankle[1] - .1, ankle[2] + .4], [(ankle[0] + i * .8 + tx) / 2, ankle[1] + .1, (ankle[2] + tz) / 2 + .6],
        [tx, ankle[1] - .8, tz]], { n: 2, from: 1.9, to: 1.6 });
      strand(shin, glass, [[tx, ankle[1] - .5, tz], [tx + Math.sin(fan) * 1.7, ankle[1] - .4, tz + Math.cos(fan) * 1.7],
        [tx + Math.sin(fan) * 3, ankle[1] - 1.5, tz + Math.cos(fan) * 3]], { n: 2, from: 1.3, to: .5 });
    }
    bar(shin, glass, [ankle[0], ankle[1] + .2, ankle[2] - 1.6], [ankle[0], ankle[1] - 1.1, ankle[2] - 4], 1, .9);

    // Arms: the right one swollen and grown through with obsidian, the left one eaten to the bone.
    const arm = joint(trunk, s * 13, 30, -1);
    const elbow: Spot = [s * 4, -11.4, -2.2], k = right ? 1.16 : .86;
    bar(arm, shade, [0, 0, 0], elbow, 2.2, 2.2);
    strand(arm, ash, [[-s * 1.6, 2.5, -.4], [s * 2.4, 1.9, .2], [s * 4, -3, -.4], [s * 3.4, -7, -1]],
      { n: 5, from: 3.6 * k, to: 1.9, belly: 2 * k, round: true });
    strand(arm, right ? dead : muscle, [[s * .2, 1, 2.8], [s * 2.1, -2.3, 3.6], [s * 3, -6.4, .6]], { n: 4, from: 2.6 * k, to: 1.5, belly: 1.3, round: true });
    for (let i = 0; i < 3; i++) strand(arm, i % 2 ? shade : raw, [[s * (.4 + i), .2 - i, 3.6 - i * .5], [s * (2.2 + i * .9), -3.6 - i, 4 - i * .9], [s * (3.4 + i * .5), -9.6, .8 - i * .4]],
      { n: 4, from: .55, to: .4 });
    strand(arm, right ? gore : clot, [[0, -1.4, .6], [s * 1.3, -6, 1.5], [s * 3.5, -10.6, -.9]], { n: 4, from: 1.9, to: 1.3, belly: 1.8 * k, round: true });
    strand(arm, dead, [[s * .8, -1, -2.6], [s * 2.7, -6, -3.6], [s * 4.2, -11, -3.2]], { n: 4, from: 2.5, to: 1.7, belly: 1.5 * k });
    bar(arm, bone, [elbow[0] + s * .2, elbow[1] + 1.2, elbow[2] - .8], [elbow[0] + s * .6, elbow[1] - .7, elbow[2] - 2.5], 2.4, 2);
    if (right) {
      for (let i = 0; i < 5; i++) {
        const a = -1.1 + i * .55;
        strand(arm, glass, [[1.4 + i * .7, 2.6 - i * .5, a * 2.2], [3.4 + i * .9, 5.6 - i * 1.2 + i % 2, a * 3], [4 + i * 1.2, 8.2 - i * 1.8 + i % 2 * 1.4, a * 3.3 - .8]],
          { n: 2, from: 1.9, to: .7, flat: .6, turn: i });
      }
    } else {
      bar(arm, bronze, [-3.4, 2.4, -3.4], [-9.4, 11.6, -9.6], .6, .6);
      bar(arm, bronze, [-1, 2, -4], [-2.2, 9.4, -12.4], .6, .6);
      bar(arm, glass, [-2.2, 9.4, -12.4], [-2.4, 10.8, -14], 1.5, .5);
    }
    const fore = joint(arm, ...elbow);
    const wrist: Spot = [-s * .8, -10, 4.2];
    if (right) {
      bar(fore, clot, [0, 0, 0], wrist, 3.4, 3.4);
      strand(fore, ash, [[1.4, .6, -.2], [1.9, -4.4, 1], [.1, -10, 4.1]], { n: 5, from: 2.5, to: 2, belly: 1.9, round: true });
      strand(fore, gore, [[-1, 0, 1], [-1.4, -4.2, 3.5], [-1.6, -9.8, 5]], { n: 5, from: 2.1, to: 1.4, belly: 1.6, round: true });
      strand(fore, dead, [[-.2, .4, -1.6], [0, -5, -.6], [-.8, -10, 2.7]], { n: 4, from: 2.6, to: 1.8, belly: 1.5 });
      for (let i = 0; i < 5; i++)
        strand(fore, glass, [[1.2 - i * .3, -1.2 - i * 1.9, -1.4 + i * .8], [2.6 - i * .3, -.7 - i * 1.9, -3.6 + i * .7], [3.2 - i * .3, 1.2 - i * 1.9 + i % 2, -6 + i * .8 - i % 2]],
          { n: 2, from: 1.9, to: .7, flat: .5 });
      bar(fore, fire, [-2.5, -2.6, 3.9], [-2.3, -7.6, 5.2], .3, .5, .2, true);
    } else {
      strand(fore, bone, [[-.9, .4, 0], [-1.7, -4.8, 1.2], [-.2, -10, 3.9]], { n: 4, from: 1.6, to: 1.5 });
      strand(fore, shade, [[.8, .4, -.3], [1.2, -5.2, 2], [1.5, -10, 4.3]], { n: 4, from: 1.3, to: 1.4 });
      strand(fore, raw, [[.5, -.4, 1], [-.4, -4, 2.7], [.5, -7.2, 3]], { n: 3, from: 1.8, to: .6, belly: .8 });
      strand(fore, clot, [[-.4, 0, -1.2], [-.5, -4, 0], [.7, -9.6, 3]], { n: 3, from: 1.5, to: .7, belly: .5 });
      strand(fore, dead, [[-1.5, -3.6, .5], [-2.6, -6.2, .4], [-2.1, -8.4, .9]], { n: 2, from: 1.1, to: .4, flat: .4 });
      model.leak(fore, -2.1, -8.6, 1, 7);
    }
    const hand = joint(fore, ...wrist);
    bar(hand, right ? dead : shade, [0, .6, -.2], [-s * .2, -3.6, .8], 4.8 * k, 2.4 * k);
    bar(hand, right ? ash : clot, [s * .3, .2, -1], [0, -3, -.5], 4 * k, 1.4);
    for (let i = 0; i < 4; i++) {
      const f = (i - 1.5) * 1.35 * k, len = [5, 6, 5.7, 4.4][i] * k;
      strand(hand, right ? (i % 2 ? dead : ash) : (i % 2 ? bone : shade), [[f, -3, .5], [f * 1.25, -3 - len * .5, 1.9], [f * 1.3, -3 - len, 1.1]],
        { n: 3, from: 1.5 * k, to: 1.1 * k });
      strand(hand, right ? glass : bone, [[f * 1.3, -2.7 - len, 1.2], [f * 1.3, -5 - len, 1], [f * 1.2, -6.8 - len, -.6]],
        { n: 2, from: 1.2 * k, to: .45, flat: 1.2 });
    }
    strand(hand, right ? dead : bone, [[-s * 2 * k, -1.2, .6], [-s * 4.2 * k, -3, 2.2], [-s * 4 * k, -5.4, 2.8]], { n: 2, from: 1.6 * k, to: 1.1 });
    strand(hand, right ? glass : bone, [[-s * 4 * k, -5.2, 2.8], [-s * 3.3 * k, -7.9, 2.3]], { n: 1, from: 1, to: .5 });
    return { s, arm, fore, hand, leg, shin, cage, lid };
  });

  return ({ t, run, stride, breathe, load, strike, flinch, stun, phase, exposed, move }) => {
    const slam = !move, wave = move === 1, rain = move === 2, summon = move === 3;
    const step = stride * (.41 + .047 * phase);
    const browOpen = exposed?.[0] ?? (phase >= 2 || load > 0 || !!stun);
    const heartOpen = exposed?.[1] ?? (phase === 3 || (phase === 2 && load > 0) || !!stun);
    const rage = (phase - 1) * .5;
    const beat = Math.pow(Math.max(0, Math.sin(t * (4.2 + phase * 1.3))), 6);
    body.position.y = 22 + .3 * breathe + run * Math.abs(Math.sin(step)) * .8 + load * (slam ? .8 : summon ? -2.2 : .2) - strike * 2.4 - stun * 2.6;
    body.position.x = -run * Math.cos(step) * .7;
    body.rotation.z = .06 * run * Math.cos(step) - flinch * .07 + .03 * Math.sin(t * .9);
    body.rotation.y = .1 * run * Math.sin(step);
    body.rotation.x = (summon ? .1 : -.06) * load + strike * .2 + stun * .1 - .04 * flinch;
    skull.rotation.x = .04 + .05 * breathe + (rain ? -.3 : .14) * load + .1 * strike + stun * .2;
    skull.rotation.z = -.1 + .16 * twitch(t * .67) + .05 * Math.sin(t * .8);
    skull.rotation.y = .1 * Math.sin(t * .7) - .22 * twitch(t);
    jaw.rotation.x = .24 + .05 * breathe + rage * .14 + load * .42 + strike * .5 + stun * .2;
    jaw.rotation.z = .07 + .1 * twitch(t + .21);
    heart.scale.setScalar((heartOpen ? 1.12 : .8) + .1 * beat);
    heart.position.z = heartOpen ? 6.7 : 5.2;
    wound.scale.setScalar(browOpen ? 1.12 + .08 * beat : .8);
    wound.position.z = browOpen ? 4.5 : 3.5;
    shards.forEach((shard, i) => {
      shard.visible = (rain || summon) && load > 0;
      if (!shard.visible) return;
      const arc = t * 1.9 + i * Math.PI / 6, radius = summon ? 17 - 7 * load : 9 + i % 3 * 3;
      shard.position.set(radius * Math.cos(arc), (summon ? 1 + load * (8 + i % 4 * 3) : 40 + load * (6 + i % 4 * 2)), 2 + radius * Math.sin(arc));
      shard.rotation.set(arc * 2, arc, i);
      shard.scale.setScalar(load * (1.1 + i % 3 * .4));
    });
    for (const { leg, s, i } of scythes) {
      const crawl = Math.sin(t * (2.1 + rage) + i * 1.3 + s) * .07 + .12 * twitch(t * .8 + i * .7 + s);
      const flare = load * (.34 - i * .03) + rage * .1 + stun * -.3;
      leg.rotation.z = s * (crawl + flare * (i < 2 ? -.35 : .8));
      leg.rotation.x = -.2 * load + .55 * strike + crawl * .8 + run * .08 * Math.sin(step * 2 + i);
      leg.rotation.y = s * (.2 * load - .35 * strike);
    }
    for (const { s, arm, fore, hand, leg, shin, cage, lid } of limbs) {
      lid.rotation.y = browOpen ? s * 1.05 : 0;
      lid.rotation.z = browOpen ? -s * .34 : 0;
      lid.position.x = s * (browOpen ? 3.1 : 2.5);
      cage.forEach((rib, i) => {
        const ripple = Math.sin(t * 2.3 + i * .9 + s) * .035;
        rib.rotation.y = s * (heartOpen ? .98 + .17 * Math.sin(i * 1.9 + s) + ripple * 2 : Math.max(0, ripple));
        rib.rotation.z = heartOpen ? s * (.42 - i * .17) : 0;
      });
      const swing = s * run * Math.cos(step);
      leg.rotation.x = .42 * swing;
      shin.rotation.x = run * Math.max(0, s * Math.sin(step)) * .7;
      leg.position.y = 14.3 + run * Math.max(0, s * Math.sin(step)) * 1.5;
      const lift = slam ? 2.5 : wave ? .95 : rain ? 2.75 : .75;
      const spread = slam ? .2 : wave ? 1.05 : rain ? .5 : .35;
      const hit = slam ? .95 : wave ? 1.25 : rain ? 1.9 : .8;
      arm.rotation.x = -.05 - .12 * rage - .4 * swing - lift * load - hit * strike + .25 * stun;
      arm.rotation.z = s * (.02 + .03 * breathe + load * spread - strike * (wave ? .5 : .14) + stun * .1);
      fore.rotation.x = .04 * breathe - load * (slam ? .7 : rain ? .1 : .35) + strike * .25 - Math.max(0, swing) * .3;
      hand.rotation.x = .12 * Math.sin(t * 1.3 + s) - load * .5 + strike * .5 - .2 * rage;
      hand.rotation.z = s * .08 * twitch(t + s);
    }
  };
};
