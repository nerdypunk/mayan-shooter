import { bone, clot, glass, joint, muscle, pit, raw, shade, sides, slate, stone, twitch, type Sculpt } from "./rig";
import { ash, strokes, tooth } from "./heavyStrokes";

// A flayed bearer behind half a giant's skull on each arm. Shut, the two halves are one face; when it
// staggers they swing open. Its back was torn out to harness it: ribs peeled around what still burns.
export const escudo: Sculpt = model => {
  const { box, bar, curve, brawn } = strokes(model);
  const hide = 0x1c1215, scute = 0x2b2422, venom = 0x007542, sap = 0x8a1f06, ember = 0xa8560e;
  const meat = [muscle, 0x3c1116, clot, 0x4a1a1c];
  const body = joint(model.root, 0, 11, 0);

  box(body, pit, 0, 1.5, -1, 8.4, 10, 8, 0, .2);
  box(body, hide, 0, -3, -2.4, 8, 5, 6.4, 0, -.15);
  box(body, hide, 0, 6.4, .6, 11, 4.4, 7, 0, .3);
  // Chest: seen only when the halves open.
  for (let i = 0; i < 4; i++) bar(body, i % 2 ? shade : ash, [-3.6, 4.6 - i * 2.2, 3.4], [3.6, 4.3 - i * 2.3, 3.6], 1, 1.1);
  bar(body, raw, [-.4, 5, 4], [.3, -3.4, 3.4], 1.6, 1);
  bar(body, sap, [.5, 3.2, 4.3], [-.3, -1.6, 4.1], .5, .5, true);

  // The wound in its back.
  model.weakPoint = joint(body, 0, 2.6, -7.6);
  box(body, pit, 0, 2.6, -5.1, 6.4, 6.4, 1.8, .785);
  box(body, sap, .1, 2.5, -6.2, 3, 4.6, 1.3, .3, 0, true);
  box(body, ember, -.3, 2.9, -6.8, 1.5, 2.9, 1, -.35, 0, true);
  bar(body, clot, [-1.9, 4.8, -6.7], [1.5, .2, -7.4], .62, .7);
  bar(body, clot, [1.9, 4.1, -6.8], [-1.7, 1.3, -7.3], .5, .6);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2, b = a + .95, r = 3.9 + .5 * Math.sin(i * 5);
    bar(body, [raw, muscle, clot][i % 3], [Math.sin(a) * r, 2.6 + Math.cos(a) * r, -6],
      [Math.sin(b) * r, 2.6 + Math.cos(b) * r, -6.3], 1.5, 1.7);
  }
  model.leak(body, .6, -1.2, -6.9, 7);
  model.leak(body, .3, 6, -6.6, 7, true);
  for (let i = 0; i < 3; i++) box(body, i % 2 ? shade : ash, .2 * (i - 1), -2 - i * 1.3, -6 - i * .2, 1.9, 1, 1.8, .2 * (i - 1), .3);

  // Head: small, sunk between the shoulders, watching over the broken brow of the shield.
  const head = joint(body, .5, 8.7, 4);
  box(head, ash, 0, 1.3, -.6, 4.4, 2.8, 4.4, .05, .16);
  box(head, pit, 0, -.2, .9, 3.8, 2.4, 2.4);
  box(head, shade, 0, -1.9, 1.4, 2.7, 1.4, 2.4, 0, .15);
  bar(head, clot, [-1, 2.9, 1], [1.1, 2.1, 1.9], .7, .5);
  bar(head, pit, [0, -.1, 2.2], [0, -1, 2.3], .8, .6);
  for (let i = -2; i <= 2; i++) if (i !== 1) bar(head, tooth, [i * .55, -1, 2.3], [i * .55, -2.1 - .2 * (i & 1), 2.6], .42);

  const flanks = sides.map(s => {
    bar(head, ash, [s * .3, .9, 2.1], [s * 2.3, 1.5, 1.5], 1, 1.2);
    bar(head, ash, [s * 2, 1.2, 1.3], [s * 1.5, -1.5, 1.9], .85);
    box(head, venom, s * 1, .16, 2.1, .62, .34, .3, s * .3, 0, true);
    bar(body, meat[0], [s * 1.6, 6, 2], [s * 1.2 + .5, 9, 3.4], 1.5);

    // Hump: overlapping scutes, each with a keel, like the cosmic crocodile's back.
    for (let row = 0; row < 3; row++) for (let i = 0; i < 3; i++) {
      if (s < 0 && row === 1 && i === 1) continue;
      const x = s * (1.5 + i * 2.9 + row * .2), y = 10.2 - i * i * .75 - row * 1.15 + .3 * Math.sin(i * 4 + row * 7 + s);
      const z = .8 - row * 2.9;
      box(body, (i + row) % 2 ? scute : slate, x, y, z, 3.3, 1.5, 3.9, -s * (.14 + i * .3), -.3 - row * .17);
      const h = [1.2, 3.9, 1.4, 2.6, 1, 4.6, 1.3, 3.1, 1.1][(row * 3 + i + (s > 0 ? 0 : 4)) % 9];
      if (h > 2) curve(body, h > 3.5 ? ash : shade, [[x, y, z + .7], [x + s * (.3 + i * .4), y + h * .6, z - .5],
        [x + s * (.3 + i * .6), y + h, z - 1.7 - h * .2], [x + s * (.1 + i * .6), y + h * 1.25, z - 3.1 - h * .3]], 1.8, .65);
      else box(body, stone, x, y + .9, z - .2, 1, .9, 2.6, -s * (.14 + i * .3), -.3);
    }
    // Ribs peeled out of the wound.
    for (let i = 0; i < 4; i++) {
      const y = 5.7 - i * 2, out = 1 + .12 * Math.sin(i * 3 + s);
      const snapped = s < 0 && i === 2;
      const rib: [number, number, number][] = [[s * 3, y, -4.6], [s * 5.2 * out, y + .7, -6.8], [s * 6.2 * out, y + .5, -9]];
      if (!snapped) rib.push([s * 5.5 * out, y - .1, -10.9 - .4 * (i % 2)]);
      curve(body, i % 2 ? ash : bone, rib, 1.25, .55);
      bar(body, raw, [s * 3.2, y - .5, -5], [s * 5, y - .1, -7], .8, .6);
    }
    // Lats, flank and shoulder.
    brawn(body, meat, [s * 7, 5.8, -.6], [s * 3, -3.4, -3.6], 3.2);
    brawn(body, meat, [s * 5.4, 4, 2], [s * 2.6, -4, 1.4], 2.6, 3);
    brawn(body, meat, [s * 3.4, 7.2, -1], [s * 9.2, 3.4, 1.2], 4.4, 4);
    brawn(body, meat, [s * 8.8, 5.4, .4], [s * 9.8, -2, 2.4], 3.4);
    bar(body, shade, [s * 9.6, -1.4, 1], [s * 10.2, -3, 2.4], 2, 2);

    const wing = joint(body, s * 7, 0, 7.2);
    // Points on the mask: `a` is the distance from the seam.
    const at = (a: number, y: number, z: number) => [s * (a - 7), y, z] as const;
    const slab = (color: number, a: number, y: number, z: number, w: number, h: number, d: number, roll: number, pitch = 0) =>
      box(wing, color, s * (a - 7), y, z, w, h, d, s * roll, pitch);
    // The arm inside it, bound with sinew.
    brawn(wing, meat, at(10.2, -2.4, -3.4), at(3.4, 1.4, -1.6), 2.7);
    for (let i = 0; i < 3; i++) bar(wing, i % 2 ? clot : 0x3b2a22, at(4 + i * 2, 3.4 - i * 1.2, -1.2), at(5 + i * 2, -2.6 - i * .8, -1.5), .7, 3);
    slab(pit, 5.6, 1, -.7, 9.6, 11.4, 1.5, 0);
    slab(pit, 4.4, -5.8, 1, 8, 4.6, 1.6, .05);
    // Cranium in broken plates.
    slab(ash, 2.6, 6, 1.1, 4.8, 4.4, 2.6, .07, -.24);
    slab(shade, 5.2, 7.2, .3, 4.6, 3, 2.6, -.3, -.42);
    slab(ash, 7.9, 5.4, .4, 4.3, 4, 2.6, -.5, -.2);
    slab(shade, 10.3, 2.3, 0, 3, 5.6, 2.6, .06, -.03);
    slab(ash, 9.2, -2.7, .3, 3.4, 4.6, 2.5, -.36, .06);
    slab(stone, 2.6, 8.4, .2, s > 0 ? 3.2 : 2.1, 2.1, 2.1, -.3, -.3);
    slab(stone, 11.5, 5.4, -.5, 2.6, 4, 2.4, -.5, -.1);
    // Brow, orbit, cheek and nose.
    curve(wing, ash, [at(.6, 2.2, 3.5), at(3.6, 3.7, 4), at(7.2, 5.9, 3.1), at(10.6, 6.7, 1)], 2.5, 1.7);
    slab(pit, 5.2, 1.3, 1.1, 5, 5, 1.6, 0);
    slab(pit, 5.2, 1.3, 1.1, 4.7, 4.7, 1.7, .785);
    curve(wing, shade, [at(2.3, 2.6, 2.4), at(2, .6, 2.6), at(3.3, -1.4, 2.6)], 1.3, 1.4);
    curve(wing, shade, [at(7.9, 4.9, 2.1), at(8.5, 2.2, 2), at(7.8, -.8, 2.2)], 1.5, 1.3);
    curve(wing, ash, [at(2.8, -1.7, 2.8), at(6, -2.3, 3.2), at(9, -.6, 2.2), at(10.9, 1, .9)], 2.2, 1.5);
    bar(wing, ash, at(.65, 2.8, 3.2), at(.8, .2, 4.2), 1.3, 1.5);
    bar(wing, pit, at(.5, .3, 2.6), at(1.5, -2.4, 2.4), 1.7, 1.2);
    bar(wing, shade, at(1.5, .2, 3), at(2.5, -2.6, 2.7), .9, 1.1);
    slab(venom, 4.8 + .3 * s, 1, 2.05, 1.6, .3, .3, .5);
    model.blocks[model.blocks.length - 1].glow = true;
    bar(wing, clot, at(4.2, 3.1, 1.8), at(6.9, -.9, 1.9), .5, .6);
    // Upper jaw, and teeth filed to points.
    bar(wing, ash, at(.3, -3.3, 2.5), at(7.9, -4, 1.9), 1.7, 2.1);
    for (let i = 0; i < 5; i++) {
      if (s > 0 && i === 2) continue;
      const a = .9 + i * 1.6, cut = s < 0 && i === 1 ? 1.2 : [4.2, 2.6, 3.7, 2.2, 3.1][i] + .3 * s;
      curve(wing, i % 2 ? tooth : bone, [at(a, -3.7, 3), at(a + .12, -4 - cut * .4, 3.5), at(a + .1, -4.1 - cut * .75, 3.5), at(a - .05, -4.2 - cut, 3.1)], 1.3, .42);
    }
    curve(wing, bone, [at(7.9, -3.6, 2.4), at(8.9, -6, 4.2), at(8.5, -8.3, 5.6), ...(s > 0 ? [at(7.2, -9.8, 6.6)] : [])], 2, .7);
    // Jaw: torn from its hinge on the left.
    const drop = s > 0 ? 0 : -.5;
    curve(wing, shade, [at(.7, -9.3 + drop, 2.5), at(3.9, -9.3 + drop, 2.1), at(7.2, -7.7, 1.2), at(9.4, -4.2, .1)], 2, 1.7);
    for (let i = 0; i < 4; i++) {
      if (s < 0 && i === 2) continue;
      const a = 1.5 + i * 1.5, h = [1.9, 2.8, 1.5, 2.3][i];
      curve(wing, i % 2 ? bone : tooth, [at(a, -8.9 + drop, 2.7), at(a, -8.7 + h * .55 + drop, 3.1), at(a - .25, -8.6 + h + drop, 2.9)], 1.05, .5);
    }
    // Old wounds.
    if (s > 0) {
      curve(wing, pit, [at(2, 8.3, 2.1), at(3.2, 6.6, 2.5), at(2.5, 5.4, 2.9), at(3.7, 4, 3.9)], .55, .35);
      bar(wing, venom, at(3.1, 6.7, 2.66), at(2.6, 5.6, 3), .2, .3, true);
      curve(wing, pit, [at(9, 7.3, 1.6), at(8.3, 5.7, 1.9), at(9.3, 4.6, 2.1)], .5, .35);
    } else {
      slab(pit, 8, 6.9, 1.5, 2.6, 2, 1.3, .6, -.2);
      curve(wing, pit, [at(7.3, 6.2, 2), at(6, 5.6, 2.3), at(6.4, 4.4, 3.9)], .5, .4);
      bar(wing, clot, at(4.4, -.9, 2.8), at(4.9, -5.3, 3.3), .8, .5);
    }
    // Obsidian set in the rim, as on a macuahuitl. Some are gone.
    for (let i = 0; i < 6; i++) {
      if (i === (s > 0 ? 3 : 1)) continue;
      const y = 7 - i * 2.7, reach = 2.7 + .9 * Math.sin(i * 2.6 + s * 2);
      const edge = 11.2 - (y < 0 ? -y * .3 : y * .12);
      curve(wing, i % 2 ? glass : 0x241d2b, [at(edge - .6, y, -.1), at(edge + reach * .6, y + (y > 0 ? .9 : -.4), .5), at(edge + reach * 1.5, y + (y > 0 ? 2.2 : -1.3), .9)], 2, .85, .5);
    }
    // Crest, snapped lower on the left.
    for (let i = 0; i < 4; i++) {
      const a = 4 + i * 2, h = (s > 0 ? [2.4, 4.6, 3.6, 2] : [1.2, 1.9, 4.1, 1.2])[i];
      curve(wing, i % 2 ? shade : stone, [at(a, 7.4 - i * .3, -.2), at(a + .3, 7.6 + h * .6, -.5), at(a + .9, 7.9 + h * 1.1, -1.6)], 1.9, .8);
    }

    const leg = joint(body, s * 4.4, -3, -2.2);
    brawn(leg, meat, [0, .6, 0], [s * 2, -3, 2.8], 4.4, 4);
    bar(leg, hide, [0, 0, -.8], [s * 1.9, -2.9, 2], 3.2, 3.6);
    const shin = joint(leg, s * 2.1, -3, 2.7);
    box(shin, scute, 0, .1, .8, 2.9, 2.5, 1.8, s * .2, -.35);
    bar(shin, shade, [0, 1.1, 1.2], [0, -.9, 1.9], 1, 1);
    brawn(shin, meat, [0, 0, -.2], [-s * .2, -3.7, -2.8], 2.6, 3);
    bar(shin, ash, [0, -.6, .6], [0, -3.8, -1.6], .9, .9);
    box(shin, hide, 0, -4.1, -1.2, 2.9, 1.7, 4, 0, .22);
    for (let i = -1; i <= 1; i++) curve(shin, i ? ash : bone,
      [[i * 1.1, -3.7, .4], [i * 1.7, -3.9, 2.5], [i * 1.9, -4.9, 3.9]], 1.15, .6);
    bar(shin, ash, [0, -3.5, -2.8], [0, -4.8, -4.4], .8);
    return { s, wing, leg, shin };
  });
  const tail = joint(body, 0, -3.6, -5);
  curve(tail, hide, [[0, .4, .6], [.5, -1.4, -2.6], [1.7, -3.4, -5], [3.4, -4.6, -6.6]], 3.5, 1.6);
  for (let i = 0; i < 3; i++) bar(tail, i % 2 ? shade : stone, [.3 + i * .6, -.1 - i * 1.5, -1.6 - i * 1.7], [.3 + i * .8, 1.3 - i * 1.5, -3.2 - i * 1.7], 1.2 - .2 * i, 1);

  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    const tread = stride * .65;
    body.position.y = 11 + .18 * breathe + run * Math.abs(Math.sin(tread)) * .7 - 1.5 * load - stun * 2.2;
    body.position.z = 3 * strike - flinch - 1.2 * load;
    body.rotation.x = .1 * load - .08 * strike + .24 * stun;
    body.rotation.z = .07 * run * Math.cos(tread) + flinch * .17 + stun * .1;
    head.rotation.x = -.06 * breathe - .28 * load + .4 * stun;
    head.rotation.y = .16 * Math.sin(t * 1.9) + .3 * twitch(t);
    head.rotation.z = .1 - .25 * twitch(t) + stun * Math.sin(t * 3) * .25;
    head.position.y = 8.7 + .9 * load - 1.2 * stun;
    tail.rotation.y = .3 * Math.sin(t * 1.7) + .3 * run * Math.sin(tread);
    for (const { s, wing, leg, shin } of flanks) {
      const step = s * Math.sin(tread), swing = s * Math.cos(tread) * run;
      wing.position.z = 7.2 - 2 * load + 3.4 * strike;
      wing.position.y = -.4 + .22 * breathe - load * .5 + strike * 1.4 + s * .25 * run * Math.sin(tread) - stun * .6;
      wing.rotation.x = -.06 - load * .36 + strike * .2 - flinch * .14 - stun * .1;
      wing.rotation.y = s * (.16 + .3 * load - .2 * strike + stun * 1.05 + .03 * breathe);
      wing.rotation.z = s * (-.03 + .05 * load) + .03 * twitch(t) + stun * Math.sin(t * 3 + s) * .07;
      leg.rotation.x = .62 * swing - .2 * load - .3 * strike + .35 * stun;
      leg.position.y = -3 + 1.5 * load + 2.2 * stun + 1.5 * run * Math.max(0, step);
      shin.rotation.x = -.5 * run * Math.max(0, step) - .35 * swing + .2 * load + .3 * strike - .35 * stun;
    }
  };
};
