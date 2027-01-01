import { ash, bar, blade, keep, limb, old, skull, type Point } from "./casters";
import { clot, joint, muscle, pit, raw, sides, twitch, type Sculpt } from "./rig";

// The Vision Serpent of the stelae, dead and hungry: it rears out of its coils, its ribs spread into a hood
// of obsidian, and what it swallowed looks out of its jaws and pulls them open.
export const ranged: Sculpt = model => {
  const box = model.box.bind(model);
  const hide = 0x14100f, scale = 0x28201d, belly = 0x4a3328, jade = 0x1a7a67;

  const coils = Array.from({ length: 17 }, (_, i) => {
    // From the tail tip, out on the ground, one loose loop and a second one lying over it.
    const u = i / 16, angle = .5 + i * .62, r = i < 4 ? 8.8 - i * .75 : 6.5 - 3.2 * (i - 4) / 12;
    const w = .9 + 2.3 * Math.min(1, u * 1.7), lift = Math.max(0, i - 9) * .42 + .5 * Math.max(0, Math.sin(i * 1.9));
    const part = joint(model.root, Math.sin(angle) * r, w * .46 + lift, Math.cos(angle) * r - .6);
    part.rotation.y = angle + Math.PI / 2 + (i < 4 ? .25 : .1);
    const long = r * .66;
    box(part, hide, 0, 0, 0, w * .86, w * .86, long + .5, .785);
    box(part, scale, 0, w * .08, .1, w * .8, w * .96, long * .84, .1);
    if (i % 3) bar(model, part, belly, [-w * .5, -w * .2, -long * .3], [-w * .46, -w * .1, long * .36], w * .34, w * .5, .3);
    else for (const z of [-.9, .5]) bar(model, part, ash, [-w * .1, w * .5, z], [-w * .62, -w * .2, z + .3], .5);
    for (const z of [-1, .8]) bar(model, part, i % 2 ? old : ash, [0, w * .36, z + .5], [.2 * z, w * .86, z - 1.1], .42, .74, z * .3);
    return { part, x: part.position.x, z: part.position.z, angle };
  });
  const rattle = joint(coils[0].part, 0, 0, -2);
  for (let i = 0; i < 3; i++) blade(model, rattle, [0, 0, -.4 * i], [(i - 1) * 1.7, 1.4 + i * .5, -3.6], .9, i);

  const low = joint(model.root, 0, 3.4, -2.6);
  const spine = (part: typeof low, y: number, z: number, w: number, i: number, open: boolean) => {
    box(part, hide, 0, y, z - .5, w, 2.1, w * .8, .04 * (i % 3 - 1));
    box(part, scale, 0, y + .2, z - .9, w * .72, 1.9, w * .8, .5 * (i % 2 ? 1 : -1));
    bar(model, part, i % 3 ? ash : old, [0, y + .3, z - w * .45], [.15 * (i % 3 - 1), y - .9, z - w * .45 - 2.3], .62, 1.05);
    for (const s of sides) bar(model, part, muscle, [s * w * .5, y - 1.1, z], [s * w * .43, y + 1.2, z + .5], 1, 1.1, s * .5);
    if (!open) bar(model, part, belly, [-w * .36, y + .1 * (i % 2), z + w * .36], [w * .36, y, z + w * .36], 1.35, .8, .35);
    else {
      box(part, pit, 0, y, z + w * .2, w * .62, 2, w * .3);
      const s = i % 2 ? 1 : -1;
      limb(model, part, ash, [[s * w * .5, y, z + .3], [s * w * .4, y - .1, z + w * .5], [-s * .2, y - .5, z + w * .56]], .55, .4, 2);
      bar(model, part, raw, [-s * .6, y + .9, z + w * .3], [s * .3, y - .9, z + w * .38], .5);
    }
  };
  for (let i = 0; i < 5; i++) spine(low, i * 1.5, -1.5 * Math.sin(i * .62), 4.9 - i * .22, i, i > 2);
  const high = joint(low, 0, 7.2, -.8);
  for (let i = 0; i < 4; i++) spine(high, i * 1.5, i * i * .13, 4.1 - i * .15, i + 5, i < 2);
  bar(model, high, jade, [.2, -.5, 1.05], [-.25, 1.7, 1.2], .28, .28, .6, true);

  const hood = model.blocks.length;
  const fans = sides.map(s => {
    const fan = joint(high, s * 1.3, -2.4, -.2);
    const reach = [4.2, 6, 7.1, 7.6, 7, 5.4], lift = [-1.4, .1, 1.5, 3, 4.6, 6];
    const rib = (k: number, u: number, sag = 0): Point => {
      const y = k * 1.45;
      return [s * reach[k] * Math.sin(u * 1.45), y + lift[k] * u * u * .9 - sag, -1.3 * Math.sin(u * Math.PI) + 1.5 * u * u];
    };
    for (let k = 0; k < 6; k++) {
      limb(model, fan, k % 2 ? old : ash, [rib(k, 0), rib(k, .35), rib(k, .7), rib(k, 1)], .95, .42, 3, 1.15);
      if (k < 5) for (let j = 0; j < 3; j++) {
        // Skin stretched between the ribs, rotted through at the rim.
        if ((s > 0 && j === 2 && k !== 2) || (s < 0 && j === 2 && k === 1)) continue;
        const p = rib(k, j * .3 + .05), q = rib(k + 1, j * .3 + .05), e = rib(k, j * .3 + .37), f = rib(k + 1, j * .3 + .37);
        const mid = (m: Point, n: Point): Point => [(m[0] + n[0]) / 2, (m[1] + n[1]) / 2, (m[2] + n[2]) / 2 - .35];
        const gap = Math.hypot(q[0] - p[0], q[1] - p[1]);
        bar(model, fan, (k + j) % 3 ? hide : clot, mid(p, q), mid(e, f), gap * 1.02, .34, 0);
      }
      const tip = rib(k, .96), before = rib(k, .72);
      const grow = [2.6, 3, 3.8, 4.8, 5.4, 4.6][k] * (s > 0 && k === 3 ? .6 : 1) / Math.hypot(tip[0] - before[0], tip[1] - before[1] + .7);
      const end: Point = [tip[0] + (tip[0] - before[0]) * grow, tip[1] + (tip[1] - before[1] + .7) * grow, tip[2] - .4];
      blade(model, fan, tip, end, 1.25 + (k > 2 ? .35 : 0), .2 * k, s > 0 && k === 3);
    }
    return { fan, s };
  });

  keep(model, hood);

  const crown = joint(high, 0, 6.1, 2.1);
  box(crown, pit, 0, 1.3, .6, 5.2, 5.6, 3.4);
  box(crown, hide, 0, 1.4, -1.1, 6, 5.4, 3.4);
  for (const s of sides) {
    bar(model, crown, muscle, [s * 2.9, 3.6, 0], [s * 2.8, -1.5, .9], 1.1, 1.5, s * .3);
    bar(model, crown, raw, [s * 2.5, 3.1, 1.4], [s * 2.5, -1.1, 2.1], .5, .6);
  }
  const top = joint(crown, 0, 3.1, -.5);
  top.scale.x = 1.28;
  const brow = model.blocks.length;
  box(top, hide, 0, .9, .7, 6.4, 2.9, 4.6, 0, -.1);
  box(top, scale, 0, 1.9, .6, 4.2, 2, 4.8, .1, -.1);
  box(top, hide, 0, .9, 4, 5.3, 2, 4, 0, .1);
  box(top, scale, .1, 1.5, 4.6, 3, 1.5, 4.6, -.1, .1);
  box(top, hide, 0, .55, 6.9, 4.3, 1.7, 2.8, 0, .1);
  box(top, clot, 0, -.35, 4, 4.5, .7, 6.6, 0, .08);
  for (let i = 0; i < 3; i++) box(top, raw, 0, -.76, 2.6 + i * 1.7, 3.4 - i * .3, .34, .55, .08 * (i - 1));
  // The long curled snout of the carved serpents.
  limb(model, top, ash, [[0, 1, 7.6], [.1, 1.9, 8.8], [.25, 3, 8.2], [.2, 3, 7]], 1.5, .7, 3, 1.1);
  for (const s of sides) {
    limb(model, top, s > 0 ? ash : old, [[s * 1.7, 1.6, 5.4], [s * 3, 2.9, 3.2], [s * 4, 3.3, .6], [s * 5.6, 4.9, -1.4]], 1.35, .8, 4, 1.2);
    box(top, pit, s * 2.66, 1.4, 3.3, .9, 1.2, 1.9, s * .2);
    box(top, jade, s * 3.06, 1.45, 3.5, .26, .32, 1, s * .2, .2, true);
    box(top, pit, s * 1.1, 1.45, 7.9, .8, .6, .9, s * .4);
    limb(model, top, old, s > 0 ? [[2.3, 0, 7], [2.5, -1.5, 7.3], [2.4, -2.5, 7]]
      : [[-2.3, 0, 7], [-2.7, -2.7, 7.7], [-2.5, -5.6, 6.8]], 1.25, s > 0 ? .8 : .36, s > 0 ? 2 : 4);
    for (let i = 0; i < 4; i++) if (s < 0 || i !== 2)
      bar(model, top, i % 2 ? old : ash, [s * 2.45, -.1, 5.7 - i * 1.25], [s * 2.3, -1.5 - (i % 2) * .5, 5.3 - i * 1.25], .48);
  }

  keep(model, brow);

  const jaw = joint(crown, 0, -1.1, .2);
  jaw.scale.x = 1.2;
  box(jaw, clot, 0, -.7, 3.4, 4, .8, 6.4);
  box(jaw, hide, 0, -1.2, 3.1, 4.6, .9, 6);
  box(jaw, scale, 0, -.9, 7, 3.3, 1.3, 1.9, .05, -.2);
  for (const s of sides) {
    bar(model, jaw, hide, [s * 2.9, .2, -.4], [s * 1.9, -.5, 7.4], 1.2, 1.7);
    bar(model, jaw, ash, [s * 3.2, -.4, .2], [s * 2.3, -1.1, 6.6], .7, .9, .3);
    limb(model, jaw, old, [[s * 1.5, -.3, 7.4], [s * 1.6, 1.1, 7.9], [s * 1.5, s > 0 ? 2.9 : 1.7, 7.4]], .8, .32, 2);
    for (let i = 0; i < 3; i++) bar(model, jaw, old, [s * (2.1 + i * .17), .1, 6.1 - i * 1.3], [s * (2 + i * .17), 1.25 - i * .15, 5.7 - i * 1.3], .42);
  }
  model.leak(jaw, 1.1, -1.5, 7.6, 11);

  const prey = joint(crown, 0, 1.6, 1.6);
  limb(model, prey, muscle, [[0, -1, -1.6], [0, -1.6, .2], [0, -1.3, 1.6]], 2, 1.5, 2);
  for (const s of sides) bar(model, prey, raw, [s * 1.3, -2.4, -.6], [s * .7, -.4, 1.5], .5);
  const face = skull(model, prey, 0, .2, 3, .84, jade);
  bar(model, face.head, muscle, [2, 2.9, 1], [1.2, -.6, 2], 1.3, .5);
  bar(model, face.head, raw, [-1, -2, 2], [-1.3, -5.2, 2.5], .36);
  model.weakPoint = joint(prey, 0, .5, 2.4);
  const spit = joint(face.head, 0, -2.4, 1.6);
  for (let i = -1; i <= 1; i++) bar(model, spit, 0x0c4a3d, [i * .34, -.5, -.4], [i * .8, .2 - Math.abs(i) * .35, 1.7], .24, .24, .7, true);

  // Its arms, holding the jaws apart.
  const arms = sides.map(s => {
    const arm = joint(jaw, s * 1.7, 1, 1.4);
    limb(model, arm, muscle, [[0, 0, 0], [s * 1.1, 1.3, 1.3], [s * 1.5, .5, 3]], .95, .62, 3);
    bar(model, arm, ash, [s * .4, .9, .6], [s * 1.45, .8, 2.7], .42);
    box(arm, ash, s * 1.5, .1, 3.5, 1.1, .7, 1.5, -s * .5);
    for (let i = 0; i < 4; i++)
      limb(model, arm, old, [[s * 1.7, .2, 2.9 + i * .45], [s * 2.3, -.5, 2.8 + i * .55], [s * 1.9, -2.1 - (i % 2) * .4, 2.9 + i * .55]], .4, .26, 2);
    return { arm, s };
  });

  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    coils.forEach(({ part, x, z, angle }, i) => {
      const wave = Math.sin(run ? stride * .55 - i * .8 : t * 1.1 - i * .6) * (.14 + run * .6);
      part.position.x = x + Math.sin(angle) * wave;
      part.position.z = z + Math.cos(angle) * wave;
      part.rotation.x = wave * .12;
    });
    rattle.rotation.set(-.2 - .5 * load, .2 * Math.sin(t * 2) + load * .25 * Math.sin(t * 60), 0);
    low.rotation.x = .05 * breathe - .2 * load + .34 * strike - .16 * flinch + .3 * stun;
    low.rotation.z = .05 * Math.sin(t * 1.7) + run * .13 * Math.sin(stride * .55) + .16 * flinch + .16 * stun;
    high.rotation.x = -.14 * load + .28 * strike - .2 * flinch + .42 * stun;
    high.rotation.z = -low.rotation.z * .9;
    crown.rotation.x = -(low.rotation.x + high.rotation.x) * .8 + .5 * stun;
    crown.rotation.y = .13 * Math.sin(t * 1.3) + .2 * twitch(t);
    crown.rotation.z = -.07 + .12 * twitch(t + .4) + .3 * stun;
    top.rotation.x = -.56 - .05 * breathe - .22 * load - .16 * strike + .34 * stun;
    jaw.rotation.x = .5 + .05 * breathe + .2 * load + .26 * strike - .1 * stun;
    prey.position.z = 1.6 + .2 * breathe - .7 * load + 2.3 * strike - .8 * stun;
    face.head.rotation.set(-.08 - .22 * load + .1 * strike + .3 * stun, .22 * Math.sin(t * .9) * (1 - load), .17 + .35 * twitch(t + .2));
    face.jaw.rotation.x = .2 + .06 * breathe + .4 * load + .55 * strike;
    spit.scale.setScalar(.001 + 1.5 * load);
    spit.position.z = 1.6 + 1.2 * load + 3 * strike;
    for (const { arm, s } of arms) arm.rotation.z = s * (.05 * Math.sin(t * 2.3 + s) + .1 * load);
    for (const { fan, s } of fans) {
      fan.rotation.y = -s * (.3 - .07 * breathe - .34 * load + .3 * strike + .75 * stun);
      fan.rotation.z = s * (.03 * Math.sin(t * 2 + s) + .12 * load - .4 * stun) + load * .03 * Math.sin(t * 47);
    }
  };
};
