import { bone, gold, joint, muscle, pit, raw, shade, sides, twitch, type Sculpt } from "./rig";

export const ranged: Sculpt = model => {
  const box = model.box.bind(model);
  const sea = 0x100f15, jade = 0x23252a, jadeLight = 0x462224, mint = 0x06ff92;
  const neck = joint(model.root, 0, 4, 0);
  box(model.root, sea, 0, 1.5, -1.5, 10, 3, 8);
  box(model.root, jade, 1, 2, -.4, 9, 2.8, 8);
  box(model.root, sea, -1.4, 2.6, 2.4, 8, 2.4, 3, -.08);
  box(model.root, gold, -5.1, 2.1, 2.65, 1, 2.5, 3.2);
  box(model.root, jade, -6.4, 2, 2.5, 2, 1.5, 2.2);
  for (let i = 0; i < 7; i++) {
    const depth = -1.8 * Math.sin(i * .58);
    box(neck, sea, 0, i * 1.65, depth, 5, 2.2, 4.6);
    box(neck, muscle, .15, i * 1.65, depth + 2, 2.2, 1.8, 1.1);
    const side = i % 2 ? 1 : -1;
    box(neck, i % 3 ? shade : bone, side, i * 1.65, depth + 2.39, 3.4, .76, 1.1, side * .51);
    box(neck, mint, -.43 * side, i * 1.65, depth + 2.6, .41, 1.57, .36, side * .49, 0, true);
  }
  const crown = joint(neck, 0, 11, 0);
  model.weakPoint = joint(crown, 0, 3.6, 3.42);
  box(crown, sea, 0, 1.5, 1, 6.5, 6, 5);
  box(crown, pit, 0, .25, 3.8, 5.5, 3.3, 2.1);
  box(crown, muscle, 0, 1.8, 5.54, 5.4, 1.21, 4.7, -.07);
  box(crown, jade, 0, 2.8, 4.84, 3.3, 1.53, 5.6, 0, .24);
  box(crown, pit, 0, 4.21, 2.85, 3, 2.1, 1.6, .24);
  box(crown, mint, -.23, 4.31, 3.72, .65, 2.63, .48, -.39, 0, true);
  box(crown, raw, .13, -1.81, 4.09, 2.4, 1, 5.4, .16, .46);
  box(crown, pit, .14, -2.43, 4.05, 3.85, 1.27, 6.67, .12, .45);
  model.leak(crown, -1.7, -2.74, 7.67, 11);
  const venom = joint(crown, 0, -.4, 5.4);
  box(venom, mint, 0, 0, 0, 1.06, 2.85, 1.55, .26, .6, true);
  box(venom, mint, .56, .37, 0, .71, 1.81, 1.18, -.46, .36, true);
  box(crown, muscle, .63, -2.89, 7.51, .52, .74, 3.4, -.11, .31);
  box(crown, raw, 1.13, -3.88, 8.91, .44, 2.31, .41, .52, -.36);
  const hoods = sides.map(s => {
    const fan = joint(crown, s * 2, .2, -1.5);
    box(fan, sea, s * 2.7, -.7, 0, 5.5, 10, 1.9, -s * .25);
    box(fan, jade, s * 4.5, .4, 0, 3.5, 8.9, 2.3, -s * .18);
    box(fan, muscle, s * 3.9, -.1, 1.13, 3.4, 6.3, .9, -.34 * s);
    box(fan, shade, s * 5.8, -1.5, .2, .95, 9, 2.6, -s * .34);
    for (let i = 0; i < 3; i++) {
      const x = s * (1.45 + i * 2.73), y = 6.1 - i * 1.27;
      box(fan, i % 2 ? jadeLight : jade, x, y, 0, 2, 6, 2, -s * .41);
      if (s > 0 || i !== 1) box(fan, bone, x + .97 * s, y + 2, 0, .82, 3.7 - .42 * i, 1.23, -s * .52);
      box(fan, shade, 3.76 * s, 2.76 - i * 2.42, 1.74, 6.7 - i * .81, .72, .82, s * (.58 - i * .1));
      box(fan, mint, 4.21 * s, 1.9 - i * 2.42, 1.62, 4.72 - i * .97, .32, .61, s * (.52 - i * .14), 0, true);
      box(fan, sea, s * (4.56 - .69 * i), 1.78 - i * 2.37, 1.92, .56, 1.65, .57, -.31 * s);
      box(fan, shade, x + s * .73, y + .21, .93, .61, 3.47, .97, -s * .46);
      box(fan, sea, s * (1.5 + i * 1.4), -5 + i, 0, 1.6, 5.7, 1.65, -s * .36);
    }
    box(crown, pit, s * 2.35, 3.03, 3.5, 2.6, 1.9, 1.6, s * .35);
    box(crown, mint, s * 2.38, 3.18, 4.38, 1.55, .37, .75, s * .47, 0, true);
    box(crown, gold, s * 2.49, 4.16, 3.6, 3.4, .8, 1.6, s * .45);
    box(crown, bone, s * 2.13, -.04, 7.38, 1.04, 4.4, 1.13, -s * .12, -.14);
    box(crown, bone, s * 1.75, -2.61, 7.46, .59, s < 0 ? 2.4 : 1.15, .68, -s * .15, .36);
    for (let i = 0; i < 3; i++) box(crown, shade, s * 2, .86, 6.2 - i, .61, 1 + i * .43, .67, .24 * s);
    return { fan, s };
  });
  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    neck.position.y = 4 + .3 * breathe - .65 * load;
    neck.scale.y = 1 - stun * .42;
    neck.rotation.z = .07 * Math.sin(t * 2) + run * .17 * Math.sin(stride * .63) + .26 * flinch;
    neck.rotation.x = -.28 * load + .34 * strike - .32 * flinch + stun * .33;
    crown.rotation.x = -neck.rotation.x * .8 + .36 * stun + .09;
    crown.rotation.z = .21 * twitch(t) - .13;
    crown.rotation.y = .19 * Math.sin(t * 2.9) + .34 * twitch(t);
    for (const { s, fan } of hoods) {
      fan.rotation.y = s * (.31 - .13 * breathe - .52 * load + .77 * strike + stun * 1.1);
      fan.rotation.z = s * (.17 * load - .32 * stun);
    }
    venom.rotation.y = 4 * t;
    venom.scale.setScalar(.51 + .07 * breathe + 1.2 * load - .36 * strike);
    venom.position.z = 5.4 + load * 2 + strike * 3;
  };
};
