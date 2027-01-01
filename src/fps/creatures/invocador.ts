import { bone, gold, joint, pit, shade, sides, type Sculpt } from "./rig";
import { bronze, glass } from "./skin";

export const invocador: Sculpt = model => {
  const box = model.box.bind(model);
  const violet = 0x712390, edge = 0xbf4896, veil = 0x46224c, soul = 0xba00ff;
  const body = joint(model.root, 0, 17, 0);
  model.weakPoint = joint(body, 0, .8, 4.6);
  box(body, glass, 0, -.8, 0, 5, 13, 4);
  box(body, veil, 0, 3.1, -.3, 9, 5, 5.7);
  box(body, bronze, 0, -3.8, 0, 6.12, 2.25, 5.3);
  box(body, gold, 0, -3.22, 0, 6.4, .63, 5.63);
  box(body, pit, 0, .8, 2.57, 6.1, 6.1, 2.5, .785);
  const heart = joint(body, 0, .8, 4.18);
  box(heart, soul, 0, 0, 0, 4.32, 4.32, 2.83, .785, 0, true);
  box(heart, 0xff6dff, 0, 0, 1.31, 2.18, 2.18, 1.18, .785, 0, true);
  const skull = joint(body, 0, 6.4, 1.11);
  box(skull, pit, 0, 0, 0, 4.9, 6.2, 4.9);
  box(skull, shade, 0, .84, 2, 5.75, 4.43, 2.44);
  box(skull, bone, 0, .12, 3.32, 1.26, 5.6, 1.33);
  box(skull, bronze, 0, 3.36, .72, 6.51, 1.46, 5.36);
  box(skull, gold, 0, 3.64, 3.64, 2.51, 2.51, 1.1, .785);
  box(skull, soul, 0, 3.64, 4.32, 1.45, 1.45, .55, .785, 0, true);
  const halo = joint(body, 0, 5.1, -2.7);
  const shards = Array.from({length: 13}, (_, i) => {
    const spoke = joint(halo, 0, 0, 0);
    spoke.rotation.z = (i - 6) * .34;
    const shard = joint(spoke, 0, 8.4, 0);
    const h = i % 2 ? 2.78 : 4.61;
    box(shard, glass, 0, 0, 0, 2.32, h, 1.78);
    box(shard, i % 2 ? bronze : gold, 0, h * .31, 0, 2.54, .58, 2.15);
    box(shard, violet, 0, -h * .14, 1, 1.38, h * .6, .37);
    box(shard, soul, 0, h * .58, 0, .95, 1.38, 1, 0, 0, true);
    return shard;
  });
  const hands = sides.flatMap(s => [0, 1].map(i => {
    const arm = joint(body, s * (4.66 - i * 1.18), 3.4 - i * 4.76, -.9);
    box(arm, veil, s * .7, -2.05, -.41, 2.21, 6.1, 2.67, s * .35, .21);
    box(arm, violet, .47 * s, .38, 0, 3.7, 3.51, 4.2, s * .42);
    box(arm, gold, .47 * s, .79, 2.01, 3.87, .66, .66, s * .42);
    const wrist = joint(arm, s * 1.63, -4.51, -1.15);
    box(wrist, shade, 0, -2.72, 0, 1.47, 6.2, 1.78);
    box(wrist, bronze, 0, -4.37, 0, 2.45, 3.28, 2.48);
    box(wrist, gold, 0, -5.65, 0, 2.8, .74, 2.82);
    box(wrist, glass, 0, -6.91, 0, 3, 2.71, 2.46);
    for (let j = -1; j <= 1; j++) {
      box(wrist, bone, j * 1.19, -9.06, .6, .59, 2.7, .81, j * .15, -.28);
      box(wrist, shade, j * 1.35, -10.5, 1.37, .4, 1, .51, -j * .13, -.8);
    }
    box(wrist, soul, 0, -7.18, 1.31, 1.32, 1.32, .61, .78, 0, true);
    return { arm, wrist, i, s };
  }));
  for (const s of sides) {
    box(skull, pit, s * 1.77, .67, 3.22, 2.64, 2.56, 1.12, s * .32);
    box(skull, soul, s * 1.68, .74, 3.9, 1.77, .57, .53, s * .28, 0, true);
    box(skull, bone, s * 1.98, 2.05, 3.45, 3.51, 1.12, 1.3, s * .29);
    box(skull, bone, s * 2.37, -.94, 3.31, 1.38, 2, 1.3, -s * .23);
    box(skull, bone, s * 1.86, -2.69, 3.66, .69, 3, .78, -s * .36);
    for (let i = 0; i < 3; i++) {
      box(body, bone, s * (3.37 - i * .31), 2.64 - i * 2.2, 2.9, 3.2, .84, 1.3, s * (.85 - i * .75));
      box(skull, gold, s * (3.61 + i * .22), -.28 - i, .8, .7, .91, .89);
    }
  }
  const veils = Array.from({length: 9}, (_, i) => {
    const root = joint(body, (i - 4) * .81, -4.87, Math.cos(i * 2.25) * 1.31);
    const h = 8.4 + Math.sin(i * 4.16) * 2.44;
    box(root, i % 2 ? veil : violet, 0, -h * .38, 0, 1.87, h * .88, 1.42);
    box(root, i % 2 ? pit : edge, 0, -h * .78, .39, 1.3, h * .53, 1.17, 0, .24);
    box(root, gold, 0, -h * .86, .22, 1.65, .63, 1.54);
    box(root, soul, 0, -h * 1.11, -.11, .62, 1.53, .76, 0, .24, true);
    return root;
  });
  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    body.position.y = 17 + .71 * breathe + .62 * run * Math.sin(stride * .48) + load * 2.85 - strike * 1.6 - stun * 5;
    body.rotation.x = .25 * run - .14 * load + strike * .32 - flinch * .29;
    body.rotation.z = .08 * Math.sin(t * 2.5) + flinch * .28;
    skull.rotation.x = .12 * breathe - .44 * load + .47 * stun;
    heart.scale.setScalar(.9 + .09 * Math.sin(t * 7) + .34 * load);
    halo.rotation.z = .075 * breathe + load * .48;
    shards.forEach((shard, i) => {
      shard.position.y = 8.43 + .31 * Math.sin(t * 3 + i) + load * 2.42 - strike * 1.3;
      shard.rotation.x = -.2 - run * .36 + strike * .82;
    });
    for (const { arm, wrist, i, s } of hands) {
      arm.rotation.z = s * (.79 - i * .55 + .11 * breathe + load * (i ? .72 : .91) - strike * .5);
      arm.rotation.x = -.27 - .8 * strike + .31 * stun;
      wrist.rotation.z = s * (.89 - i * .78 + .11 * Math.sin(t * 3 + i) - .64 * strike - stun);
      wrist.rotation.x = -.88 - i * .6 + .46 * load;
    }
    veils.forEach((veil, i) => {
      veil.rotation.z = .17 * Math.sin(t * 3.8 + i) + (i - 4) * (.089 + load * .19);
      veil.rotation.x = run * .67 + .27 * Math.cos(t * 3 + i * .87) + .22 * strike;
    });
  };
};
