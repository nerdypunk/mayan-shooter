import { ash, bar, blade, keep, limb, old, skull, type Point } from "./casters";
import { clot, joint, muscle, pit, raw, shade, sides, twitch, type Sculpt } from "./rig";

// A midwife of Xibalba: a long-skulled corpse that hangs in the air under a dead sun of obsidian,
// holds its own ribs open and lets its brood out of the hole.
export const invocador: Sculpt = model => {
  const box = model.box.bind(model);
  const hide = 0x17100f, skinned = 0x3d2520, cloth = 0x150d10, blood = 0x2c0c10, soul = 0x541574;
  const body = joint(model.root, 0, 17, 0);
  model.weakPoint = joint(body, 0, .8, 4.6);

  for (let i = 0; i < 8; i++) {
    const y = 5 - i * 1.55, z = -2.5 + .9 * Math.sin(i * .5);
    box(body, i % 2 ? ash : shade, 0, y, z, 1.7, 1.25, 1.8, .06 * (i % 3 - 1));
    bar(model, body, old, [0, y + .2, z - .7], [.1, y - .7, z - 2.5], .55, .9);
  }
  box(body, pit, 0, 1, -.3, 5.4, 6.6, 3.2);
  box(body, pit, 0, 1, .6, 3.6, 5, 3.6, .2);
  box(body, hide, 0, 4.6, -1.2, 6.6, 2.2, 3.4, .05);
  const doors = sides.map(s => {
    const door = joint(body, s * 2.4, 0, -1.6);
    for (let i = 0; i < 5; i++) {
      const y = 4 - i * 1.45, w = 2 - Math.abs(i - 1.6) * .35, cut = s > 0 && i === 3 ? .55 : 1;
      const path: Point[] = [[-s * 1.4, y + .5, -.6], [s * w, y + .2, .3], [s * (w + .75), y - .4, 2.4 * cut], [s * (w + .6), y - .3, 4.5 * cut], [s * (w + 1.5), y + .3, 5.9 * cut]];
      limb(model, door, i % 2 ? ash : old, path, .95, .5, 5, 1.15);
      if (i < 4 && i !== (s > 0 ? 1 : 2)) {
        bar(model, door, i % 2 ? muscle : blood, [s * (w + .1), y - .7, .2], [s * (w + .45), y - 1.1, 2.8], .4, 1.5);
        bar(model, door, skinned, [s * (w + .5), y - .7, .3], [s * (w + .9), y - 1.1, 2], .5, 1);
      }
    }
    bar(model, body, old, [s * .9, 4.9, 1.5], [s * 4.4, 5, -.4], .75, .6);
    limb(model, body, hide, [[s * .8, 6.6, -1.2], [s * 2.6, 5.5, -1.5], [s * 4.8, 4.2, -1.2]], 2.1, 2.5, 2, .9);
    limb(model, body, muscle, [[s * .7, 7, .3], [s * 1.4, 5.5, .8], [s * 3.6, 4.4, .6]], .7, .9, 2);
    bar(model, body, skinned, [s * 2.3, -3.4, -1.3], [s * 1.5, -7, -1.2], 1.2, 1.6, s * .3);
    bar(model, body, muscle, [s * 1.2, -2.8, .2], [s * .8, -6.6, .2], .9, .8, s * .4);
    limb(model, body, ash, [[s * .5, -6.2, -2.2], [s * 2.8, -5.4, -1.5], [s * 3.2, -6.5, .6], [s * 1.1, -8, 1]], 1.5, .9, 4, .7);
    return { door, s };
  });

  const heart = joint(body, 0, .8, 3.2);
  box(heart, clot, .1, 0, 0, 3.1, 4.3, 2.8, .35);
  box(heart, muscle, -.1, .2, .1, 3.6, 3, 2.9, -.3);
  box(heart, muscle, .2, -.5, .4, 2.4, 3.8, 2.5, .8);
  bar(model, heart, soul, [-.7, 1.5, 1.45], [.1, .5, 1.72], .2, .5, .4, true);
  bar(model, heart, soul, [.05, .6, 1.72], [-.15, -.5, 1.86], .34, .5, .2, true);
  bar(model, heart, soul, [-.15, -.4, 1.82], [.45, -1.7, 1.6], .2, .5, .2, true);
  bar(model, heart, soul, [.1, .3, 1.75], [1.2, .7, 1.25], .16, .4, 0, true);
  for (const [x, y, x2, y2] of [[-1, 1.6, -3.2, 3.6], [1.2, 1.5, 2.8, 4], [-1.4, -1, -3.4, -1.9], [1.3, -1.3, 3.1, -2.6], [.1, -2, .4, -5]])
    limb(model, heart, raw, [[x, y, .6], [(x + x2) * .5, (y + y2) * .5 - .5, .7], [x2, y2, -1.2]], .55, .34, 2);
  model.leak(heart, -.7, -2.2, 1.6, 12);

  limb(model, body, skinned, [[0, 5, -1.9], [0, 6.8, -.9], [0, 8, .7]], 1.9, 1.6, 3);
  const neck = joint(body, 0, 7.8, .9);
  const face = skull(model, neck, 0, .6, 1.5, .92, soul, 1);
  const { head, jaw } = face;
  bar(model, head, blood, [-2.2, 3.4, .6], [-1.6, -1.6, 2.1], 1.4, .55, -.2);
  bar(model, head, clot, [2.5, 1, -.6], [2.2, -2.2, .7], .7, 1.7);
  bar(model, head, raw, [1.3, -1.5, 2.1], [1.7, -5, 2.4], .4);
  bar(model, head, pit, [.5, 4, 1.05], [-.4, 1.7, 1.55], .28, .4);
  const hair = Array.from({ length: 9 }, (_, i) => {
    const u = i / 4 - 1, side = Math.sign(u) || 1;
    const lock = joint(head, 2.3 * Math.sin(u * 1.5), 3.2 - Math.abs(u) * 1.2, -3.4 * Math.cos(u * 1.3) - .7);
    const long = 6.4 + 2.6 * Math.sin(i * 4.1);
    limb(model, lock, i % 3 ? 0x0d090a : 0x1d1213, [[0, .6, 0], [side * .9 * Math.abs(u), -long * .45, -.7], [side * .5 * Math.abs(u), -long, -.1]], 1.15, .35, 3, .5);
    return lock;
  });

  // The dead sun on its back: a ring of spine set with blades, broken where something bit it.
  const outline = model.blocks.length;
  const halo = joint(body, 0, 6.2, -3.6);
  const shards = Array.from({ length: 17 }, (_, i) => {
    const angle = (i - 8) * .29, r = 7.6;
    const at = (v: number, q: number): Point => [Math.sin(v) * q, Math.cos(v) * q, 0];
    if (i !== 12) {
      bar(model, halo, i % 2 ? ash : shade, at(angle - .15, r), at(angle + .15, r), 1.25, 1.5, .5);
      if (i % 2) bar(model, halo, old, at(angle, r - .4), at(angle + .04, r - 2), .6, .7);
    }
    const spoke = joint(halo, 0, 0, 0);
    spoke.rotation.z = -angle;
    const shard = joint(spoke, 0, r, 0);
    const long = i % 2 ? 3.1 : 5.2 - Math.abs(i - 8) * .16;
    if (i !== 12) blade(model, shard, [0, .2, .1], [.3 * Math.sin(i * 7), long, -.4], i % 2 ? 1.2 : 1.75, i * .4, i === 3);
    if (i % 4 === 0 && i !== 12) bar(model, shard, soul, [0, .5, .62], [.05, 1.9, .5], .2, .2, 0, true);
    return shard;
  });
  for (const s of sides) limb(model, halo, ash, [[0, -3, .8], [s * 3, 1, .1], [s * 5.4, 5.2, 0]], .95, .7, 3);

  const arms = sides.flatMap(s => [0, 1].map(i => {
    const arm = joint(body, s * (i ? 3.1 : 5), i ? -.4 : 4.2, i ? -1.4 : -1);
    const reach = i ? 5 : 6.2;
    limb(model, arm, i ? skinned : hide, [[0, 0, 0], [s * reach * .5, .5, -.2], [s * reach, 0, 0]], i ? 1.5 : 2.1, 1.15, 3);
    limb(model, arm, muscle, [[s * .4, -.3, .6], [s * reach * .5, -.2, .8], [s * reach * .9, -.1, .4]], .85, .5, 2);
    box(arm, ash, s * reach, 0, 0, 1.4, 1.3, 1.4, .4);
    const fore = joint(arm, s * reach, 0, 0);
    const far = i ? 5 : 6.4;
    limb(model, fore, ash, [[0, 0, -.3], [s * .3, far * .5, -.5], [0, far, 0]], .75, .6, 3);
    limb(model, fore, old, [[s * .5, 0, .2], [s * .8, far * .5, .3], [s * .3, far, .1]], .55, .5, 2);
    limb(model, fore, i ? muscle : skinned, [[-s * .2, -.2, .3], [-s * .2, far * .35, .4], [0, far * .75, .1]], 1.35, .5, 3);
    const hand = joint(fore, 0, far, 0);
    box(hand, ash, 0, .7, 0, 1.9, 1.7, .8, .1);
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * .62, l = 3.5 - Math.abs(j - 1.4) * .5;
      limb(model, hand, j % 2 ? old : ash, [[x, 1.3, 0], [x * 1.9, 1.3 + l * .5, -.35], [x * 2.1, 1.1 + l, .9]], .52, .36, 3);
      bar(model, hand, 0x2b2530, [x * 2.1, 1 + l, .8], [x * 2, 1.7 + l, 2.2], .42, .5);
    }
    limb(model, hand, old, [[-s * .8, .4, .3], [-s * 1.9, 1.2, .9], [-s * 1.9, 2.3, 1.8]], .55, .34, 2);
    return { arm, fore, hand, i, s };
  }));

  keep(model, outline);

  const veils = Array.from({ length: 11 }, (_, i) => {
    const angle = (i - 5) * .5, front = Math.cos(angle * 1.1);
    const root = joint(body, Math.sin(angle) * 3.2, -6.2, -front * 1.9 - .3);
    const h = 4.6 + 1.3 * Math.sin(i * 4.16);
    const c = i % 3 === 1 ? blood : i % 3 ? cloth : 0x21161a;
    bar(model, root, c, [0, .6, 0], [0, -h, .1], 2.1, .55, angle);
    bar(model, root, cloth, [.5, 0, .25], [.3, -h * .9, .4], .9, .5, angle + .3);
    const end = joint(root, 0, -h + .3, 0);
    bar(model, end, c, [0, .2, 0], [.25, -h * .6, 0], 1.5, .45, angle);
    bar(model, end, cloth, [-.35, -h * .4, 0], [-.3, -h * .95, .1], .7, .4, angle + .2);
    return { root, end };
  });
  // The brood still hanging from the cord.
  const cords = [[-.9, 7.2], [.8, 5.2], [.1, 9.4]].map(([x, l], i) => {
    const cord = joint(body, x, -5, .9);
    limb(model, cord, i === 1 ? muscle : raw, [[0, 0, 0], [x * .8, -l * .5, .9], [x * .5, -l, .5]], .62, .4, 4);
    const sac = joint(cord, x * .5, -l, .5);
    box(sac, muscle, 0, -1, 0, 1.7, 2.5, 1.6, .2);
    box(sac, clot, .1, -1.1, .1, 2, 1.7, 1.8, .7);
    bar(model, sac, soul, [-.3, -.5, .95], [.2, -1.5, 1], .26, .3, 0, true);
    for (const s of sides) bar(model, sac, ash, [s * .7, -.5, .6], [s * .2, -2.1, 1], .3);
    return cord;
  });

  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    body.position.y = 17 + .5 * breathe + .5 * run * Math.sin(stride * .4) + load * 2 - strike * 1.4 - stun * 5;
    body.rotation.x = .1 + .26 * run - .2 * load + strike * .34 - flinch * .29;
    body.rotation.z = .05 * Math.sin(t * 1.3) + flinch * .24;
    neck.rotation.x = .02 - .5 * load + .4 * strike + .5 * stun;
    neck.rotation.z = -.2 + .06 * Math.sin(t * .9) + .4 * twitch(t);
    neck.rotation.y = .2 * Math.sin(t * 1.1) * (1 - load) - .2 * twitch(t + .1);
    jaw.rotation.x = .24 + .05 * breathe + .62 * load + .4 * strike;
    heart.scale.setScalar(.92 + .07 * Math.max(0, Math.sin(t * 7)) + .26 * load);
    heart.position.z = 3.2 + .7 * load;
    halo.rotation.z = .04 * Math.sin(t * .7) + load * .3;
    halo.rotation.x = -.1 - run * .15;
    shards.forEach((shard, i) => {
      shard.position.y = 7.6 + load * (1.3 + .25 * Math.sin(t * 31 + i * 2)) - strike * .5;
      shard.rotation.x = -.12 + .05 * Math.sin(t * 2 + i) + strike * .6;
    });
    for (const { door, s } of doors) door.rotation.y = s * (.06 + .03 * breathe + .5 * load + .2 * strike);
    for (const { arm, fore, hand, i, s } of arms) {
      const sway = .07 * Math.sin(t * 1.7 + i * 2 + s) + .2 * twitch(t + i + s);
      if (i) {
        arm.rotation.set(0, -s * (.55 - .4 * load), -s * (.75 - .25 * load) + sway * .3);
        fore.rotation.set(.75 - .2 * load, 0, s * (1.15 - .75 * load - .2 * stun));
        hand.rotation.set(.35, 0, s * .3);
      } else {
        arm.rotation.set(0, -s * (.35 + .7 * strike - .2 * load), s * (-.25 + .6 * load - .5 * strike - .7 * stun) + sway);
        fore.rotation.set(.3 + .9 * strike + .4 * run, 0, s * (.12 + .2 * load - .5 * (s > 0 ? 1 : 0) * (1 - load)) + sway);
        hand.rotation.set(.2 - .5 * load + .6 * strike + .5 * stun, 0, sway * 2);
      }
    }
    hair.forEach((lock, i) => {
      lock.rotation.x = -.05 * breathe - run * .35 - load * .5 + .05 * Math.sin(t * 2 + i);
      lock.rotation.z = (i - 4) * (.02 + load * .09);
    });
    veils.forEach(({ root, end }, i) => {
      root.rotation.z = .07 * Math.sin(t * 1.9 + i) + (i - 5) * (.07 + load * .06);
      root.rotation.x = run * .5 + .08 * Math.cos(t * 1.7 + i * .87) + .2 * strike;
      end.rotation.x = .25 * Math.sin(t * 2.1 + i * 1.3) + run * .4;
    });
    cords.forEach((cord, i) => {
      cord.rotation.x = run * .4 + .1 * Math.sin(t * 1.5 + i * 2) - .3 * load;
      cord.rotation.z = .1 * Math.sin(t * 1.2 + i) + .12 * load * Math.sin(t * 23 + i);
    });
  };
};
