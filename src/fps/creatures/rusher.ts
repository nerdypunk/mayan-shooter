// Ascua: a jaguar of Xibalba, burnt and flayed. Hunched shoulders under a crest of obsidian, a bare skull
// carried low, no belly. Its left side keeps the scorched hide; the right one is open to the ribs.
import type { Object3D } from "three";
import { bone, clot, glass, joint, muscle, pit, raw, shade, sides, twitch, type Sculpt } from "./rig";
import { strokes, type Point } from "./strokes";

type Leg = { hip: Object3D; knee: Object3D; s: number; front: boolean; y: number; z: number; upper: number[]; lower: number[] };

const swing = (y: number, z: number, a: number) => [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];

/** Bends a leg so its paw lands on (y, z), measured from the hip. */
function reach({ hip, knee, upper, lower, front }: Leg, y: number, z: number) {
  const a = Math.hypot(upper[0], upper[1]), b = Math.hypot(lower[0], lower[1]);
  const far = Math.max(Math.abs(a - b) + .6, Math.min(a + b - .05, Math.hypot(y, z)));
  const open = (d: number) => Math.acos((a * a + b * b - d * d) / (2 * a * b));
  const rest = Math.hypot(upper[0] + lower[0], upper[1] + lower[1]);
  knee.rotation.x = (open(far) - open(rest)) * (front ? 1 : -1);
  const [ly, lz] = swing(lower[0], lower[1], knee.rotation.x);
  hip.rotation.x = Math.atan2(z, y) - Math.atan2(upper[1] + lz, upper[0] + ly);
  if (hip.rotation.x > Math.PI) hip.rotation.x -= Math.PI * 2;
  if (hip.rotation.x < -Math.PI) hip.rotation.x += Math.PI * 2;
}

export const rusher: Sculpt = model => {
  const { bar, round, blade, fang, chain, brawn } = strokes(model);
  const hide = 0x30211f, scorched = 0x221618, sinew = 0x6b3830, flesh = 0x581619, cord = 0x6b5040, ember = 0xa5300c;
  const body = joint(model.root, 0, 8, 0);

  // Chest: a dark hollow behind the ribs, with what still burns deep inside.
  round(body, clot, [0, 1.4, -1.6], [0, 1.2, 5], 4.2, 5);
  bar(body, pit, [0, -1.2, -.6], [0, -1.5, 5], 3.2, 2.6);
  blade(body, ember, [1.95, .4, 2.6], [2.1, -.9, -.6], 1.1, .5, 1.5, true);
  chain(body, shade, [[0, 4, 6], [0, 5.2, 3.4], [0, 4.3, -.2], [0, 3, -3.4]], [1.5, 1.7, 1.4]);
  bar(body, shade, [0, -3.3, 5.2], [0, -2.9, -.2], 1.1, .7);
  for (let i = 0; i < 6; i++) {
    const z = 4.6 - i * 1.25, low = -3.1 + Math.abs(i - 1) * .32, wide = 3.1 - Math.abs(i - 2.2) * .24;
    for (const s of sides) {
      const top: Point = [.5 * s, 4.3 - i * .18, z], out: Point = [wide * s, 1.9, z - .9];
      const down: Point = [wide * .93 * s, -1, z - .9], end: Point = [s * .9, low, z + .4];
      const cut = s > 0 && i === 3;
      bar(body, i % 2 && s < 0 ? shade : bone, top, out, .6, .6);
      if (s > 0) bar(body, bone, out, cut ? [3.5, .6, z - 1.5] : down, .54, .54, .6);
      if (s > 0 && !cut && i < 5) bar(body, shade, down, end, .5, .66);
    }
  }
  // Left flank: hide burnt onto the bones, in torn overlapping strips.
  for (let i = 0; i < 5; i++) {
    const z = 4.3 - i * 1.55, ragged = [-2.6, -1.9, -3, -1.5, -2.3][i];
    bar(body, i % 2 ? hide : scorched, [-1.3, 4.4 - i * .22, z], [-3.5, 1.6, z - .5], 2.3, .7, .12);
    blade(body, i % 2 ? scorched : hide, [-3.2, 3.2, z - .2], [-2.6, ragged, z - .9], 2.5, .6, 1.4);
  }
  for (let i = 0; i < 3; i++)
    blade(body, hide, [1.1, 5.2 - i * .4, 3.6 - i * 2], [3.2, 2.1 + i * .3, 2.4 - i * 2], 2.3, .5, .5);
  brawn(body, [0, -2.8, 4.6], [0, 3, 6.8], 4, 3, 4);

  // Obsidian driven through the spine, or grown from it.
  const crest: [number, number, number, number][] = [
    [4.3, 4.3, 1.9, .25], [2.9, 6.6, 2.6, -.16], [1.1, 5.4, 2.3, .3], [-.8, 6, 2.2, -.3], [-2.6, 3.6, 1.7, .12],
  ];
  for (const [z, high, wide, lean] of crest) {
    const y = 4.7 - Math.abs(z - 3) * .24;
    blade(body, glass, [-lean, y - high * .5, z + 1], [lean * 5, y + high, z - high * .62], wide, .62, Math.PI / 2 + lean);
    blade(body, raw, [lean * 2 - .7, y - 1, z + .7], [lean * 2 + .8, y + 1.1, z - .8], 1.5, .9, lean);
  }

  // Neck, and the collar of torn-out eyes that the lords of Xibalba wear.
  const neck = joint(body, 0, 3.9, 5);
  round(neck, clot, [0, 0, -1], [0, -1, 3.4], 3, 3.4);
  for (const s of sides) {
    brawn(neck, [1.5 * s, .7, -1.6], [1.5 * s, -.5, 3.2], 1.9, 2.3, 3, s > 0 ? [flesh, sinew] : [hide, scorched]);
    bar(neck, sinew, [.9 * s, -2.6, -.6], [.7 * s, -2.4, 3.3], .5, .7);
  }
  for (let i = 0; i < 6; i++) {
    const a = -1.25 + i * .5 + (i === 4 ? .2 : 0), r = 2.5;
    const x = Math.sin(a) * r, y = -1 - Math.cos(a) * r, z = 1 + .3 * Math.cos(a);
    const drop = .5 + (i * 7 % 4) * .22;
    bar(neck, cord, [x * .8, y + .6, z - .2], [x * 1.05, y - drop, z + .4], .24);
    round(neck, 0xa08a72, [x * 1.05, y - drop, z + .1], [x * 1.05, y - drop - .1, z + .95], .82);
    bar(neck, pit, [x * 1.05, y - drop - .1, z + .9], [x * 1.05, y - drop - .1, z + 1.08], .34);
  }

  // Skull.
  const head = joint(neck, 0, -1.2, 3.1);
  model.weakPoint = joint(head, 0, .1, 2.4);
  round(head, bone, [0, .9, -.4], [0, .9, 2.9], 3.5, 2.7);
  blade(head, bone, [0, 1.2, 3.2], [0, 3.1, -2.1], 2.3, .5, Math.PI / 2);
  bar(head, bone, [0, .9, 2.4], [0, .1, 6.1], 1.9, 1.6);
  bar(head, bone, [0, .1, 3], [0, -.5, 6.2], 2.6, 1.1);
  blade(head, pit, [0, 1.05, 5.4], [0, -.45, 6.6], .95, .7);
  bar(head, bone, [0, 1.1, 4.6], [0, .75, 6.05], .5, .5);
  bar(head, pit, [0, -1, 1], [0, -1, 4.6], 2.2, 1.2);
  blade(head, ember, [0, -1.3, 1], [0, -1.5, 3.6], 1.1, .5, 0, true);
  for (const s of sides) {
    round(head, pit, [1.25 * s, .95, 1.9], [1.3 * s, .75, 3.15], 1.5, 1.3);
    if (s < 0) blade(head, ember, [-2.2, 1.15, 3.1], [-.7, .5, 3.45], .72, .4, 0, true);
    else blade(head, ember, [.7, .5, 3.4], [1.95, 1.05, 3.1], .7, .35, 0, true);
    chain(head, s > 0 ? bone : shade, [[.3 * s, 1.05, 4.1], [1.3 * s, 1.75, 3.5], [2.35 * s, 1.5, 2]], [.7, .75]);
    chain(head, bone, [[1 * s, -.2, 4.1], [2.35 * s, -.25, 2.8], [2.6 * s, .1, 1.2], [1.7 * s, .5, -.3]], [.8, .72, .6]);
    brawn(head, [1.9 * s, .2, .5], [1.6 * s, -2, 1.7], .9, 1.3, 2, [raw, muscle]);
    for (let i = 0; i < 4; i++) {
      const z = 5.3 - i * .85;
      fang(head, i % 2 ? shade : bone, [(.95 + i * .13) * s, -.9, z], [(1 + i * .16) * s, -1.9 - (i * 5 % 3) * .2, z + .1], .42);
    }
    for (let i = 0; i < 2; i++) fang(head, bone, [(.22 + i * .4) * s, -.8, 6.2], [(.22 + i * .42) * s, -1.55, 6.4], .32);
  }
  fang(head, bone, [-1.05, -.6, 5.7], [-1.3, -3.9, 5.5], .85);
  fang(head, bone, [1.05, -.6, 5.7], [1.3, -2.1, 5.9], .95);
  // The twisted cord between the eyes of the jaguar sun under the earth.
  for (let i = 0; i < 5; i++)
    bar(head, i % 2 ? cord : sinew, [(i % 2 ? .3 : -.3), 1.75 - i * .1, 2.6 + i * .5], [(i % 2 ? -.3 : .3), 1.5 - i * .14, 3.2 + i * .5], .42);
  // What is left of its face, on the left side only.
  blade(head, hide, [-.2, 2.5, 2.2], [-1.9, 1.3, -1], 2.2, .5, .7);
  blade(head, hide, [-1.9, .9, 3.2], [-2.2, -1.4, .2], 2, .45, 1.3);
  blade(head, muscle, [-.7, .6, 4.1], [-1.25, -1.1, 5.6], 1.1, .35, 1.2);
  bar(head, muscle, [-1.35, -.4, 3.6], [-1.6, -2.6, 3.4], .28, .5);
  blade(head, scorched, [-1.3, .9, .3], [-3, 3, -3.6], 1.5, .4, .9);
  blade(head, clot, [-1.5, 1.3, .2], [-2.6, 2.5, -2.6], .8, .5, .9);

  const jaw = joint(head, 0, -1.3, .4);
  for (const s of sides) {
    chain(jaw, s > 0 ? bone : shade, [[1.75 * s, .9, 0], [1.65 * s, -.5, .9], [.75 * s, -.9, 5.1]], [1.15, .95], .6);
    for (let i = 0; i < 4; i++)
      fang(jaw, shade, [(1 + i * .17) * s, -.55, 4.3 - i * .8], [(.95 + i * .17) * s, .4 + (i * 3 % 4) * .12, 4.5 - i * .8], .38);
    fang(jaw, bone, [.75 * s, -.6, 5], [1 * s, s > 0 ? 1.7 : 1, 5.5], .68);
  }
  bar(jaw, shade, [-.8, -.95, 5], [.8, -.95, 5], .8, .7);
  chain(jaw, raw, [[0, -.3, .4], [.1, -.2, 2.9], [.5, -.5, 5.1], [.9, -2, 6]], [1.3, 1.1, .8], .45);
  bar(jaw, clot, [0, -.9, .2], [0, -1, 3.8], 2, .35);
  model.leak(jaw, .9, -2.1, 6, 4);

  // Hindquarters, on their own joint so the back can coil.
  const rump = joint(body, 0, 2.6, -2.6);
  chain(rump, shade, [[0, .5, .4], [0, .3, -1.6], [0, .9, -3.6], [0, .2, -5.4]], [1.3, 1.25, 1.4]);
  for (let i = 0; i < 4; i++) fang(rump, i % 2 ? bone : shade, [0, .7, -.2 - i * 1.2], [.2 * (i % 2), 2.2 - i * .2, -1.1 - i * 1.25], .7);
  brawn(rump, [0, -.4, .6], [0, -.3, -3.6], 2.5, 1.7, 4, [clot, muscle]);
  brawn(rump, [0, -4.6, 1.2], [0, -1, -3.4], 1.9, .9, 2, [clot, sinew]);
  round(rump, clot, [0, -.3, -2.6], [0, -.9, -5.2], 3.6, 3);
  blade(rump, hide, [-.3, .9, .6], [-2, -.7, -5], 2.9, .6, .8);
  blade(rump, scorched, [-1.5, -.2, 1], [-1.3, -3.9, -1.2], 2.3, .4, 1.4);
  bar(rump, raw, [.5, -2.4, .2], [.8, -4.9, -.4], .4, .6);
  blade(rump, bone, [.5, 1, -2.6], [2.5, .3, -4.8], 1.8, .7, .5);

  const limb = (s: number, front: boolean): Leg => {
    const parent = front ? body : rump;
    const x = s * (front ? 2.9 : 2), y = front ? 1.6 : -.6, z = front ? 4 : -4.2;
    const hip = joint(parent, x, y, z);
    const bend: Point = front ? [.5 * s, -4, -1.9] : [.7 * s, -3.6, 2.2];
    const knee = joint(hip, ...bend);
    const skinned = s > 0;
    const meat = skinned ? [flesh, sinew, muscle] : [scorched, hide, clot];
    if (front) {
      // Shoulder blade standing above the back.
      blade(hip, skinned ? bone : hide, [.2 * s, -1, .8], [-.9 * s, 4.7, -1.5], 3, .6, Math.PI / 2);
      brawn(hip, [-.6 * s, 3.4, -.9], [.7 * s, -2.4, -.6], 2.7, 3.6, 4, meat);
      brawn(hip, [.2 * s, 1, 1.4], [.6 * s, -3.6, -1.2], 1.8, 1.9, 3, meat);
      bar(hip, shade, [.3 * s, -2, -.6], bend, 1, 1.1);
      fang(hip, bone, [.6 * s, -3.8, -2], [.8 * s, -3.4, -3.6], .8);
      bar(knee, bone, [0, 0, 0], [0, -3.5, 1.9], .85, 1);
      brawn(knee, [.2 * s, .2, .3], [0, -3.2, 2], 1.6, 1.7, 3, meat);
      bar(knee, sinew, [-.4 * s, -.5, -.3], [-.1 * s, -4, 1.3], .32, .4);
    } else {
      brawn(hip, [-.2 * s, 1.1, -.8], bend, 2.5, 3.9, 4, meat);
      brawn(hip, [0, .6, -1.5], [.6 * s, -3.2, 1.2], 1.9, 2.1, 3, meat);
      fang(hip, bone, [.7 * s, -3.4, 1.9], [.8 * s, -3.3, 3.1], .9);
      bar(knee, shade, [0, 0, 0], [0, -2, -3.1], .85, 1);
      brawn(knee, [0, .1, -.2], [0, -1.7, -2.8], 1.5, 1.5, 3, meat);
      bar(knee, sinew, [0, -1, -3.5], [0, .2, -1.1], .35, .4);
      fang(knee, bone, [0, -2, -2.9], [0, -1.6, -4.1], .75);
      bar(knee, bone, [0, -1.9, -3], [0, -4, -1.6], .8, .95);
    }
    const foot: Point = front ? [0, -4.5, 1.9] : [0, -4.3, -1.5];
    bar(knee, skinned ? clot : scorched, [0, foot[1] + .9, foot[2] - .3], [0, foot[1], foot[2] + 1.3], 1.9, 1.1);
    for (let i = -1; i <= 1; i++) {
      const fx = i * .72, fz = foot[2] + 1 - Math.abs(i) * .25;
      bar(knee, skinned ? shade : hide, [fx * .8, foot[1] + .5, fz - .3], [fx * 1.15, foot[1] + .15, fz + 1.2], .62, .7);
      fang(knee, i === s ? bone : glass, [fx * 1.15, foot[1] + .1, fz + 1.1], [fx * 1.35, foot[1] - .55, fz + 2.7], .56);
    }
    return { hip, knee, s, front, y, z, upper: [bend[1], bend[2]], lower: [foot[1] - .5, foot[2] + .8] };
  };
  const legs = [true, false].flatMap(front => sides.map(s => limb(s, front)));

  // Tail: bare vertebrae, and a flake of obsidian on the last one.
  const tail = [joint(rump, 0, .2, -5.2)];
  for (let i = 0; i < 4; i++) {
    const part = tail[i], w = 1 - i * .16;
    bar(part, i % 2 ? shade : clot, [0, 0, .3], [0, 0, -2.5], w, w);
    fang(part, bone, [0, .2, -1], [0, 1.3 - i * .15, -1.9], .5);
    if (i < 3) tail.push(joint(part, 0, 0, -2.3));
    else blade(part, glass, [0, -.5, -1.2], [0, 1.1, -5.6], 1.7, .4, Math.PI / 2);
  }

  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    // A gallop: both hind legs push, then both front legs catch it, one a little ahead of the other.
    const beat = stride * .92;
    const coil = run * Math.sin(beat + .6) * .2 + load * .34 - strike * .3;
    body.position.y = 8 + .16 * breathe + run * (.5 * Math.cos(beat - .5) - .6) - load * 1.9 + strike * 1.3 - stun * 2.9;
    body.position.z = 3.2 * strike - 2 * flinch - 2.3 * load;
    body.rotation.x = .1 * load - .2 * strike - .2 * flinch + .16 * stun + run * .1 * Math.sin(beat);
    body.rotation.z = flinch * .16 + stun * .09 * Math.sin(t * 3.1);
    rump.rotation.x = coil;
    const level = body.rotation.x;
    neck.rotation.x = .1 - level * .6 - .12 * load - .22 * strike + .34 * stun + .03 * breathe;
    neck.rotation.y = .12 * Math.sin(t * 1.3) * (1 - run) + .1 * twitch(t);
    head.rotation.x = .06 - .14 * load - .1 * strike + .12 * stun;
    head.rotation.y = .1 * Math.sin(t * 2.1) * (1 - run) + .16 * twitch(t);
    head.rotation.z = -.09 + .2 * twitch(t + .2) + .4 * flinch + stun * Math.sin(t * 4) * .2;
    jaw.rotation.x = .2 + .05 * breathe + .42 * load + .66 * strike + .14 * twitch(t) + .1 * run + .3 * stun;
    tail.forEach((part, i) => {
      part.rotation.x = (i ? .3 : .34) - .2 * load + .24 * strike;
      part.rotation.y = (.16 + .06 * i) * Math.sin(t * 2.6 - i * .8 + run * beat);
    });
    for (const leg of legs) {
      const { s, front, y, z } = leg;
      const step = beat + (front ? 2.5 : 0) + s * .38;
      // Where the paw should be, in the animal's own space: on the ground, in the air, or out for the throat.
      const planted = front ? 5.6 : -5.7;
      let py = .5 + run * Math.max(0, Math.cos(step)) * 2.3, pz = planted + run * Math.sin(step) * 3.9;
      const fly = Math.min(1, strike * 1.25);
      py += fly * ((front ? 7 + s * 1.1 : 1.6) - py);
      pz += fly * ((front ? 11 : -11) - pz);
      pz += stun * s * (front ? .9 : -.7);
      let [ry, rz] = swing(py - body.position.y, pz - body.position.z, -level);
      if (!front) {
        [ry, rz] = swing(ry - rump.position.y, rz - rump.position.z, -coil);
      }
      reach(leg, ry - y, rz - z);
      leg.hip.rotation.z = s * (.05 + .2 * stun + .12 * fly + .1 * load);
    }
  };
};
