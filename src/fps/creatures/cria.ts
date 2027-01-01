// Cría: a noble's skull, the forehead bound flat and long as the Maya shaped it, that got up and walks on the
// bones of somebody's hands. The jaw is split in two and bites sideways. Its own neck arches over it with a blade.
import { bone, clot, glass, joint, muscle, pit, raw, shade, sides, twitch, type Sculpt } from "./rig";
import { strokes, type Point } from "./strokes";

export const cria: Sculpt = model => {
  const { bar, round, blade, fang, chain, brawn } = strokes(model);
  const sinew = 0x7a3a33, scab = 0x2b1517, ember = 0xa5300c;
  const body = joint(model.root, 0, 5, 0);
  model.weakPoint = joint(body, 0, 0, 3);

  // Cranium, drawn out and up towards the back.
  round(body, bone, [0, 1.5, 3], [0, 2.7, -2.2], 4.7, 4.1);
  round(body, shade, [0, 2.5, -1.4], [0, 4.5, -5], 4, 3.3);
  blade(body, bone, [0, 1.6, 4.3], [0, 5.1, -2.6], 3.8, .9);
  for (const s of sides) blade(body, s > 0 ? bone : shade, [2.2 * s, 1.3, 4], [2.3 * s, 2.7, -3.4], 3.4, .7, Math.PI / 2 - .3 * s);
  bar(body, pit, [0, -1, -2.6], [0, -.8, 3.6], 3.6, 2.6);
  blade(body, pit, [.4, 4.9, 1.6], [1.8, 4.9, -3.4], 1, .9, .3);
  blade(body, scab, [-.6, 4.3, 2.4], [-2.6, 4.2, -5], 3.2, .7, .5);
  brawn(body, [0, 0, -1], [0, 3, -5.4], 3.4, 2.4, 3, [muscle, clot]);

  // Face.
  bar(body, bone, [0, 2, 4.2], [0, .3, 4.9], .9, .9);
  blade(body, pit, [0, .9, 4.9], [0, -1, 5.1], 1.2, .6);
  bar(body, shade, [-1.6, -1.2, 4.4], [1.6, -1.2, 4.4], 1.1, 1.3);
  for (const s of sides) {
    chain(body, s > 0 ? shade : bone, [[.2 * s, 1.75, 4.7], [1.6 * s, 2.35, 4.4], [2.75 * s, 1.5, 3.2]], [.85, .8]);
    round(body, pit, [1.4 * s, .9, 3], [1.4 * s, .75, 4.45], 1.8, 1.7);
    chain(body, clot, [[2.5 * s, 2.7, 2.6], [2.9 * s, 1.3, 1.6], [2.2 * s, -1, 1.4]], [1, .8], .5);
    blade(body, ember, [.9 * s, .6, 4.55], [(s < 0 ? 2.05 : 1.7) * s, .95, 4.45], s < 0 ? .8 : .45, .3, 0, true);
    chain(body, bone, [[1 * s, -.5, 4.6], [2.8 * s, -.3, 3.7], [2.9 * s, .3, 1.3]], [1, .75]);
    for (let i = 0; i < 3; i++)
      if (s > 0 || i !== 1) fang(body, i ? shade : bone, [(.4 + i * .62) * s, -1.6, 4.9 - i * .25], [(.4 + i * .66) * s, -3 + i * .25, 5.2 - i * .25], .62);
  }
  blade(body, clot, [2.3, 1.9, 4.4], [1.9, -2.3, 4], 1.1, .4, .3);

  const jaws = sides.map(s => {
    const jaw = joint(body, s * 2.4, -1.3, 1.4);
    chain(jaw, s > 0 ? shade : bone, [[0, .9, -.3], [.5 * s, -1.3, .7], [-.5 * s, -2.1, 4.2]], [1.5, 1.3], .6);
    brawn(jaw, [.2 * s, 1, .2], [.4 * s, -1, 1.5], 1, 1.3, 2, [raw, muscle]);
    for (let i = 0; i < 3; i++)
      fang(jaw, i === 1 ? bone : shade, [(.1 - i * .25) * s, -1.7, 1.8 + i], [(-.5 - i * .35) * s, -.7, 2.2 + i], .5);
    fang(jaw, bone, [-.5 * s, -2, 4], [-2.1 * s, -1.5, 5.9], .95);
    return { jaw, s };
  });

  // Fingers: long bones, swollen knuckles, a nail of obsidian or bone.
  const legs = sides.flatMap(s => [-1, 0, 1].map(i => {
    const hip = joint(body, 2 * s, -.4, i * 1.9 - 1.3);
    const high = 4.6 - i * .7 + (s > 0 ? .5 : 0), wide = 7.8 + (i === 0 ? .9 : 0);
    const knee: Point = [3.9 * s, high, 0], ankle: Point = [6.4 * s, high - 4.9, .2], tip: Point = [wide * s, -4.9, .1];
    bar(hip, i ? bone : shade, [0, 0, 0], knee, .95, 1.1);
    bar(hip, sinew, [.2 * s, -.7, .1], [3.3 * s, high - 1.4, .2], .5, .7);
    round(hip, bone, [3.5 * s, high - .5, 0], [4.3 * s, high + .3, 0], 1.4);
    bar(hip, i ? shade : bone, knee, ankle, .85, 1);
    bar(hip, clot, [4.1 * s, high - 1.1, -.3], [6 * s, high - 4.5, -.1], .45, .6);
    round(hip, shade, [6.2 * s, high - 4.5, .2], [6.6 * s, high - 5.2, .2], 1.1);
    fang(hip, (i + s) % 2 ? bone : glass, [6.5 * s, high - 5.1, .2], tip, 1);
    return { hip, s, i };
  }));

  // Neck bones, carried like a scorpion's tail.
  const tail = [joint(body, 0, 1.6, -4)];
  for (let i = 0; i < 4; i++) {
    const part = tail[i], w = 1.9 - i * .25;
    bar(part, i % 2 ? bone : shade, [0, -.2, 0], [0, 2, 0], w, w * .9, i * .2);
    blade(part, shade, [-w * 1.1, 1, -.2], [w * 1.1, 1, -.2], 1, .6);
    bar(part, raw, [.3, 0, .5], [.2, 2.2, .5], .4, .4);
    if (i < 3) tail.push(joint(part, 0, 2.2, 0));
    else blade(part, glass, [0, .8, 0], [.3, 6.4, .5], 1.8, .5, Math.PI / 2);
  }

  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    body.position.y = 5 + .25 * breathe + run * .5 * Math.sin(stride * 2) - load * 1.9 + strike * 2.6 - stun * 2;
    body.position.z = strike * 3 - load * 1.6 - flinch * 2;
    body.rotation.x = .1 * run - .3 * load + .18 * strike - flinch * .6;
    body.rotation.z = .09 * run * Math.sin(stride) + .54 * stun + .2 * twitch(t * 1.7) - .04;
    body.rotation.y = .22 * twitch(t + .4);
    for (const { jaw, s } of jaws) {
      jaw.rotation.y = s * (.1 + .05 * Math.sin(t * 11) + .75 * load - .2 * strike);
      jaw.rotation.x = .12 * load;
    }
    tail.forEach((part, i) => {
      part.rotation.x = (i ? .5 : -.85) + .08 * Math.sin(t * 2.3 + i) - .16 * load + .2 * strike;
      part.rotation.z = .1 * Math.sin(t * 3.1 - i * .9) + .08 * run * Math.sin(stride - i);
    });
    for (const { hip, s, i } of legs) {
      // Two sets of three, like a spider: one plants while the other reaches.
      const step = stride * 1.3 + ((i + (s > 0 ? 0 : 1)) % 2 ? Math.PI : 0);
      hip.rotation.y = -s * i * (i > 0 ? .34 : .8) - s * .5 * strike * i + .42 * run * Math.cos(step);
      hip.rotation.z = s * (.34 * run * Math.max(0, Math.sin(step)) + .3 * load - .3 * strike + .4 * stun)
        + (i === 1 ? s * .7 * strike : 0) - body.rotation.z * .5;
    }
  };
};
