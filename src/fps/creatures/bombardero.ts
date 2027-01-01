// The Bombardero: a bloated thing that swallows the dead and spits them out burning. Its neck is broken
// backwards, so the jaws open to the sky; the faces of what it ate push out through the belly.
import type { Object3D } from "three";
import { bone, clot, glass, joint, pit, raw, shade, sides, twitch, type Sculpt } from "./rig";
import { chisel, type Spot } from "./giants";

export const bombardero: Sculpt = model => {
  const { bar, strand, shell } = chisel(model);
  const ash = 0x554a41, dead = 0x3b2f2b, gore = 0x4a0d12, fire = 0xa04204, hot = 0xa85a0c;
  const body = joint(model.root, 0, 9, 0);

  // Belly, back and spine.
  bar(body, clot, [0, -3, .6], [0, 5, -1.6], 11, 11);
  shell(body, [dead, ash, dead, gore, ash], [0, .4, -.4], [7.4, 6.6, 7.6], 7, 16, 1.4, v => v > 1);
  const ridge: Spot[] = [[0, -2, -7.8], [0, 1.6, -8.6], [0, 5, -7.6], [0, 7.6, -5.4], [0, 9, -2.6]];
  ridge.forEach(([, y, z], i) => {
    bar(body, i % 2 ? shade : bone, [-1.5, y, z], [1.5, y + .2, z], 1.5, 1.5);
    strand(body, bone, [[0, y, z], [(i % 3 - 1) * .5, y + 1.3, z - 1.5], [(i % 3 - 1) * .9, y + 1.9 + i % 2, z - 3.3]],
      { n: 2, from: 1.1, to: .5 });
  });

  // The swallowed: three skulls under the skin, and an arm that found a way out.
  const faces: [Spot, number, number][] = [[[-2.9, 1.3, 7.3], -.34, 1.42], [[2.9, -.9, 7.4], .4, 1.3], [[-1.2, -4.1, 6.6], -.1, 1.12]];
  faces.forEach(([at, turn, size], i) => {
    const face = joint(body, ...at);
    face.rotation.set(i === 2 ? .3 : -.12, turn, [.24, -.3, .1][i]);
    face.scale.setScalar(size);
    bar(face, shade, [0, .2, -.6], [0, 1.7, -1], 2.5, 2);
    strand(face, i === 1 ? shade : bone, [[-1.5, .5, -.5], [-.9, 1.6, -.3], [.9, 1.6, -.3], [1.5, .5, -.5]], { n: 5, from: 1.2, to: 1.2, belly: .2, flat: 1.3 });
    bar(face, bone, [-.2, .7, .5], [.1, 2.3, -.3], 1.3, .9, .1);
    bar(face, shade, [0, -1.1, .2], [0, .4, .5], 1, 1.3);
    for (const s of sides) {
      strand(face, bone, [[s * .1, .2, .8], [s * .8, .75, .7], [s * 1.6, .3, 0]], { n: 2, from: .6, to: .5 });
      bar(face, pit, [s * .8, -.55, .35], [s * .85, .35, .45], 1, .9, s * .2);
      bar(face, i ? shade : bone, [s * .7, -.9, .7], [s * 1.6, -.7, -.1], .6, .7);
      strand(face, [gore, dead, ash][i], [[s * 2.1, 2, -.7], [s * 1.9, -.4, .4], [s * 1.5, -3, .1]], { n: 3, from: 1.3, to: .9, flat: .6 });
    }
    bar(face, pit, [0, -2.6, 0], [0, -1.2, .2], 1.7, 1.1);
    for (let j = -1; j <= 1; j++) bar(face, bone, [j * .5, -1.1, .7], [j * .48, -1.9, .8], .36, .4);
    bar(face, shade, [-.8, -3, .4], [.8, -2.9, .4], .7, .9);
  });
  const victim = joint(body, 5, .6, 5.6);
  strand(victim, shade, [[0, 0, 0], [1.1, 1, 1.9], [2, 1, 3.6]], { n: 2, from: .9, to: .75 });
  strand(victim, gore, [[0, -.2, 0], [1, .5, 1.8], [1.8, .7, 3]], { n: 2, from: 1, to: .4 });
  const grip = joint(victim, 2, 1, 3.6);
  bar(grip, shade, [0, 0, -.2], [.2, -.3, 1.2], 1.3, .5);
  for (let i = -1; i <= 2; i++)
    strand(grip, bone, [[i * .36, -.3, 1.1], [i * .55, .2, 2.1], [i * .6, -.6, 2.9]], { n: 2, from: .36, to: .26 });

  // The broken neck: a swollen throat, split where the fire has burnt through.
  const neck = joint(body, 0, 5.4, -1.4);
  bar(neck, pit, [0, -1, 0], [0, 8.4, -.5], 5.4, 5.2);
  const throat = joint(neck, 0, 5.9, .9);
  bar(throat, fire, [-.2, -3.4, .8], [.2, 3.4, .6], 3.9, 4, .2, true);
  bar(throat, hot, [-.4, -2, 2], [.5, 1.9, 1.9], 2.2, 1.5, .3, true);
  shell(throat, [gore, dead, clot, gore, ash], [0, 0, 0], [3.9, 4.9, 3.9], 6, 10, 1,
    (v, a) => (Math.abs(a - .1 - v * .55) < .4 && Math.abs(v) < .9) || v > 1.1);
  strand(throat, raw, [[-1.9, 3.4, 2.3], [.9, .7, 4.1], [1.5, -3.4, 2.6]], { n: 5, from: .75, to: .5 });
  strand(throat, clot, [[1.8, 3.4, 2.3], [-.9, .1, 4], [-1.8, -3.3, 2.5]], { n: 5, from: .7, to: .45 });
  model.weakPoint = joint(throat, 0, 1, 3.6);
  for (let i = 0; i < 6; i++) {
    const a = 1.1 + i * .8;
    strand(neck, i % 2 ? dead : gore, [[Math.sin(a) * 5.6, -1.4, Math.cos(a) * 5.4], [Math.sin(a) * 3.9, 4, Math.cos(a) * 3.6], [Math.sin(a) * 4, 9.4, Math.cos(a) * 3.8 - .4]],
      { n: 4, from: 2.5, to: 1.5, belly: .3, flat: .7 });
  }

  // Jaws to the sky: the skull behind, the chin split in two in front.
  const mouth = joint(neck, 0, 10, -.2);
  const jut = (spots: Spot[]) => spots.map(([x, y, z]) => [x * 1.05, y * .64, z * 1.05] as Spot);
  bar(mouth, pit, [0, -1.4, 0], [0, .1, 0], 6, 5.6);
  bar(mouth, fire, [0, -1, 0], [0, .35, 0], 3, 2.8, .5, true);
  const skull = joint(mouth, 0, -.4, -3);
  strand(skull, bone, jut([[0, -1.6, -1], [0, 3.4, -2.3], [0, 9.6, -.9]]), { n: 4, from: 5.2, to: 2.3, flat: .5 });
  for (const s of sides) {
    strand(skull, shade, jut([[s * 3.1, -1.4, .6], [s * 3.3, 3, -.7], [s * 1.9, 9.4, .5]]), { n: 5, from: 1.7, to: 1 });
    bar(skull, pit, [s * 2.1, .5, -2.8], [s * 1.9, 2.1, -3.4], 1.7, 1.2);
    bar(skull, fire, [s * 1.9, 1.2, -3.7], [s * 1.9, 1.5, -3.8], .3, .2, .7, true);
    strand(skull, bone, jut([[s * 2.9, .2, -2.3], [s * 3.3, 2.2, -2.8], [s * 1.4, 4, -3.2]]), { n: 3, from: .8, to: .7 });
    strand(skull, s > 0 ? bone : shade, jut([[s * 2, 8, .6], [s * 2.2, 10.4, 1.5], [s * 1.8, s > 0 ? 13 : 11, 3.4]]), { n: 3, from: 1.2, to: .35 });
    for (let i = 0; i < 5; i++) {
      const y = .8 + i * 1.7, h = 1.7 + (i * 5 + (s > 0 ? 2 : 0)) % 4 * .4;
      if (s > 0 || i !== 2) strand(skull, i % 2 ? shade : bone, jut([[s * (3 - i * .25), y, .9 - i * .08], [s * (2.6 - i * .25), y + .7, 1 + h * .6], [s * (2.1 - i * .2), y + 1.5, .9 + h]]),
        { n: 2, from: .8, to: .32 });
    }
  }
  strand(mouth, raw, jut([[.4, -.8, .4], [.9, 3, .8], [-.6, 6.1, 1.6], [-1.9, 7.3, 3.2]]), { n: 6, from: 1.9, to: .5, flat: .6 });
  const jaws = sides.map(s => {
    const jaw = joint(mouth, s * 2.7, -.8, 1.8);
    strand(jaw, bone, jut([[0, -1, 0], [s * 1.6, 2.4, 1], [s * 1.5, 6, 1.1], [s * .2, s > 0 ? 9.4 : 8, 2.1]]), { n: 6, from: 2, to: .7 });
    strand(jaw, gore, jut([[-s * .6, -1.4, .9], [s * .7, 1.9, 1.7], [s * .8, 5.2, 1.7]]), { n: 4, from: 1.9, to: .5, belly: .4 });
    strand(jaw, dead, jut([[s * .6, -2.2, -.9], [s * 2.1, 1.4, -.4], [s * 2.1, 4.4, .2]]), { n: 3, from: 1.9, to: .6, belly: .5 });
    for (let i = 0; i < 5; i++) {
      const y = 1.4 + i * 1.45, h = 1.6 + (i * 3 + (s > 0 ? 1 : 0)) % 4 * .35;
      if (s < 0 || i !== 3) strand(jaw, i % 2 ? bone : shade, jut([[s * (1.2 - i * .1), y, .9 + i * .1], [s * (.8 - h * .5), y + .7, .5], [s * (.8 - h), y + 1.5, .1]]),
        { n: 2, from: .75, to: .3 });
    }
    // Skin that did not tear all the way.
    strand(jaw, clot, jut([[-s * .5, -.8, 1.2], [-s * 1.7, .9, 1.7], [-s * 2.7, -.5, 1.6]]), { n: 3, from: .7, to: .35, flat: .4 });
    return { jaw, s };
  });
  model.leak(jaws[0].jaw, -.6, 1.2, 2.2, 7);
  model.leak(jaws[1].jaw, 1, .6, 2, 8);

  // What it is about to spit: a curled body on fire.
  const payload = joint(mouth, 0, 0, .4);
  bar(payload, fire, [-1.1, -1, 0], [.8, 1.2, .2], 2.4, 2.2, .4, true);
  bar(payload, hot, [-.5, -.9, .9], [.7, .8, .8], 1.1, 1, .7, true);
  bar(payload, clot, [.4, 1, 0], [1.3, 2.2, .3], 1.5, 1.5);
  strand(payload, clot, [[-1.4, .8, .7], [0, .9, 1.7], [1.3, -.6, 1.2]], { n: 3, from: .6, to: .4 });
  strand(payload, clot, [[-1.6, -.6, -.6], [-.7, -1.7, .6], [1, -1.3, 1]], { n: 3, from: .7, to: .4 });

  const limbs = sides.map(s => {
    const swollen = s < 0;
    // Shoulder hump and glands.
    strand(body, ash, [[s * 2.4, 6.6, -3], [s * 5.4, 5.8, -.6], [s * 6.8, 2.8, 2]], { n: 4, from: 3.4, to: 3, belly: 1, round: true });
    for (let i = 0; i < 4; i++) {
      const a = i * 2.4, r = .8 + i % 3 * .6;
      shell(body, i % 2 ? [dead, clot] : [gore, dead], [s * (5.3 + Math.cos(a) * r), 4 + Math.sin(a) * r, -3.4 - i * .4], [1 + i % 3 * .2, 1.1, 1], 2, 4, .6);
    }
    for (let i = 0; i < 4; i++)
      strand(body, i % 2 ? shade : bone, [[s * 1.2, 5.4 - i * 2, -7.8], [s * 5.2, 5 - i * 2.1, -7], [s * 7.9, 3.2 - i * 2, -3.2], [s * 7.6, 1.8 - i * 1.7, .4]],
        { n: 4, from: 1, to: .6, flat: .8 });

    // Hind legs, folded like a toad's.
    const hip = joint(body, s * 5.6, -2, -4.2);
    bar(hip, clot, [0, 0, 0], [s * 4.4, 2.4, 4.4], 3.6, 3.6);
    strand(hip, ash, [[-s * .6, .8, -1.4], [s * 2.8, 2.6, 1.2], [s * 4.8, 2.8, 4.8]], { n: 4, from: 3.6, to: 2.1, belly: 1.2, round: true });
    strand(hip, gore, [[s * .4, -1.6, 0], [s * 3, -.2, 1.6], [s * 4.6, 1.6, 4.4]], { n: 3, from: 2.8, to: 1.5, belly: .8 });
    bar(hip, bone, [s * 3.9, 2.4, 4.6], [s * 5.2, 2, 5.6], 2, 2);
    strand(hip, dead, [[s * 4.6, 1.9, 4.8], [s * 4.6, -1.6, 1.6], [s * 3.8, -5, -1.8]], { n: 4, from: 2, to: 1.3, belly: .9 });
    strand(hip, shade, [[s * 5, 1.6, 5.2], [s * 5.2, -1.8, 2.4], [s * 4.1, -5, -1]], { n: 3, from: .9, to: 1 });
    for (let i = -1; i <= 1; i++) {
      strand(hip, dead, [[s * 3.9 + i * .6, -5.4, -1.6], [s * 4.4 + i * 1.4, -5.1, 1.4], [s * 4.6 + i * 2.1, -6, 4]], { n: 3, from: 1.5, to: 1 });
      strand(hip, glass, [[s * 4.6 + i * 2.1, -5.8, 3.8], [s * 4.6 + i * 2.4, -6.6, 5.6]], { n: 1, from: .8, to: .5 });
    }

    // Arms it drags itself with; the swollen one and the one that lost its skin.
    const arm = joint(body, s * 6.6, 2, 2.4);
    const k = swollen ? 1.15 : .9;
    bar(arm, shade, [0, 0, 0], [s * 3.6, -3.8, -.4], 1.4, 1.4);
    strand(arm, swollen ? ash : gore, [[-s * .2, .8, .6], [s * 2.6, -.6, .8], [s * 3.8, -4, .2]], { n: 4, from: 2.5 * k, to: 1.7, belly: 1.3 * k, round: true });
    strand(arm, dead, [[0, -.6, -1.2], [s * 1.9, -2.4, -1.4], [s * 3.6, -4, -1]], { n: 3, from: 2 * k, to: 1.5, belly: .9 });
    bar(arm, bone, [s * 3.3, -3.4, -1], [s * 4.3, -4.6, -1.7], 1.5, 1.4);
    const fore = joint(arm, s * 3.6, -4, -.4);
    strand(fore, bone, [[s * .5, 0, 0], [s * .8, -3, 1.4], [s * .1, -5.8, 2.6]], { n: 3, from: 1, to: .9 });
    strand(fore, swollen ? dead : bone, [[-s * .5, 0, 0], [-s * .5, -3, 1.8], [-s * .7, -5.8, 2.8]], { n: 3, from: swollen ? 1.8 : .9, to: .9, belly: swollen ? 1.2 : 0 });
    strand(fore, swollen ? ash : gore, [[s * .3, .2, .6], [s * .5, -2.6, 2.3], [-s * .1, -5.6, 3]], { n: 3, from: 1.8 * k, to: .9, belly: .9 * k });
    bar(fore, dead, [-s * .2, -5.3, 2], [-s * .3, -6.3, 4], 3, 1.3);
    for (let i = 0; i < 4; i++) {
      const f = (i - 1.5) * .95;
      strand(fore, i % 2 ? shade : bone, [[f - s * .3, -6, 3.6], [f * 1.5 - s * .3, -5.3, 5.5], [f * 1.9 - s * .3, -6.4, 7.2]], { n: 3, from: .95, to: .7 });
      strand(fore, glass, [[f * 1.9 - s * .3, -6.1, 7], [f * 2 - s * .3, -6.5, 8.3], [f * 2 - s * .3, -7.2, 9]], { n: 2, from: .75, to: .3 });
    }
    return { arm, fore, hip, s };
  });

  const inner: Object3D[] = [victim, grip];
  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    const hop = Math.max(0, Math.sin(stride * .72)) * run;
    const gulp = load * Math.sin(t * 21) * .035;
    body.position.y = 9 + .25 * breathe + hop * 2.6 - 1.5 * load - strike * 1.4 - stun * 1.6;
    body.rotation.x = -.12 * hop - .05 * load + .1 * strike - .15 * flinch + .16 * stun;
    body.rotation.z = .22 * flinch + .07 * twitch(t) + .04 * run * Math.sin(stride);
    body.scale.set(1 + .012 * breathe + load * .07, 1, 1 + .012 * breathe + load * .06);
    neck.rotation.x = .05 + .03 * breathe - .1 * load + .2 * strike + .3 * stun;
    neck.rotation.z = -.06 + .08 * twitch(t * 1.2) + .04 * Math.sin(t * .9);
    neck.scale.y = 1 + .05 * load - .12 * strike;
    throat.scale.set(1 + .03 * breathe + load * .24 + gulp - strike * .16, 1 + load * .05, 1 + .03 * breathe + load * .26 + gulp - strike * .16);
    skull.rotation.x = -.3 - .05 * breathe - .42 * load - .5 * strike + .1 * twitch(t * .7);
    for (const { jaw, s } of jaws) {
      jaw.rotation.z = -s * (.2 + .05 * breathe + .34 * load + .6 * strike + .12 * Math.max(0, twitch(t + s)));
      jaw.rotation.x = .3 + .25 * load + .45 * strike;
    }
    payload.visible = load > .04;
    payload.scale.setScalar(.2 + load);
    payload.position.y = -2 + load * 3.6;
    payload.rotation.set(t * 1.3, t * 2.1, 0);
    inner[0].rotation.set(.16 * Math.sin(t * 2.7), .2 * Math.sin(t * 1.9), .25 * twitch(t * .9));
    inner[1].rotation.x = .3 * Math.sin(t * 3.3) + .4 * twitch(t * 1.3);
    for (const { arm, fore, hip, s } of limbs) {
      arm.rotation.x = s * run * .5 * Math.cos(stride) - .5 * hop - .12 * load + .1 * strike;
      arm.rotation.z = s * (.16 * load + .2 * strike + .25 * stun);
      fore.rotation.x = -Math.max(0, s * Math.cos(stride)) * .4 * run + .1 * load;
      fore.rotation.z = -s * (.16 * load + .2 * strike + .2 * stun);
      hip.rotation.x = .45 * hop - .1 * load;
    }
  };
};
