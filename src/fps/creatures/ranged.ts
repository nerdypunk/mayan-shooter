import { bone, gold, joint, pit, sides, type Sculpt } from "./rig";

export const ranged: Sculpt = model => {
  const box = model.box.bind(model);
  const sea = 0x10545a, jade = 0x1b9991, jadeLight = 0x55ccad, mint = 0x45ffb0;
  const neck = joint(model.root, 0, 4, 0);
  box(model.root, sea, 0, 1.5, -1.5, 10, 3, 8);
  box(model.root, jade, 1, 2, -.4, 9, 2.8, 8);
  box(model.root, sea, -1.4, 2.6, 2.4, 8, 2.4, 3, -.08);
  box(model.root, gold, -5.1, 2.1, 2.65, 1, 2.5, 3.2);
  box(model.root, jade, -6.4, 2, 2.5, 2, 1.5, 2.2);
  for (let i = 0; i < 7; i++) {
    const depth = -1.8 * Math.sin(i * .58);
    box(neck, sea, 0, i * 1.65, depth, 5, 2.2, 4.6);
    box(neck, i % 3 === 0 ? gold : jadeLight, 0, i * 1.65, depth + 2, 3.6, 1.25, 1.1);
  }
  const crown = joint(neck, 0, 11, 0);
  model.weakPoint = joint(crown, 0, 3.6, 3.42);
  box(crown, sea, 0, 1.5, 1, 6.5, 6, 5);
  box(crown, pit, 0, .25, 3.8, 5.5, 3.3, 2.1);
  box(crown, gold, 0, 1.8, 4.7, 5, 1.2, 2.6);
  box(crown, jade, 0, 2.8, 4, 3.7, 1.5, 2.2);
  box(crown, gold, 0, 4.9, 2.85, 3, 3, 1, Math.PI / 4);
  box(crown, mint, 0, 4.9, 3.46, 1.9, 1.9, .7, Math.PI / 4, 0, true);
  const venom = joint(crown, 0, -.4, 5.4);
  box(venom, mint, 0, 0, 0, 2, 2, 2, .78, .6, true);
  const hoods = sides.map(s => {
    const fan = joint(crown, s * 2, .2, -1.5);
    box(fan, sea, s * 2.7, -.7, 0, 5.5, 10, 1.9, -s * .25);
    box(fan, jade, s * 4.5, .4, 0, 3.5, 8.9, 2.3, -s * .18);
    box(fan, pit, s * 3.9, -.1, 1.1, 3.4, 3.4, .9, .78);
    box(fan, gold, s * 3.9, -.1, 1.7, 2.6, 2.6, .6, .78);
    box(fan, mint, s * 3.9, -.1, 2.1, 1.5, 1.5, .6, .78, 0, true);
    box(fan, gold, s * 5.8, -1.5, .2, .95, 9, 2.6, -s * .34);
    for (let i = 0; i < 3; i++) {
      const x = s * (1.45 + i * 2.73), y = 6.1 - i * 1.27;
      box(fan, i % 2 ? jadeLight : jade, x, y, 0, 2, 6, 2, -s * .41);
      box(fan, gold, x + .87 * s, y + 2, 0, 2.1, .8, 2.2, -s * .41);
      box(fan, sea, x + .18 * s, y + .36, 1.1, .55, 2.36, .24, -s * .41);
      box(fan, mint, x + 1.33 * s, y + 3, 0, 1.24, 1, 1.36, -s * .41, 0, true);
      box(fan, sea, s * (1.5 + i * 1.4), -5 + i, 0, 1.6, 5.7, 1.65, -s * .36);
    }
    box(crown, pit, s * 2.35, 3.03, 3.5, 2.6, 1.9, 1.6, s * .35);
    box(crown, mint, s * 2.38, 3.18, 4.38, 1.9, .78, .75, s * .35, 0, true);
    box(crown, gold, s * 2.49, 4.16, 3.6, 3.4, .8, 1.6, s * .45);
    box(crown, bone, s * 2.13, -.04, 5.38, .9, 3.1, 1, -s * .12);
    box(crown, bone, s * 1.93, -1.85, 5.05, .59, 1.3, .68, -s * .15, .36);
    return { fan, s };
  });
  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    neck.position.y = 4 + .3 * breathe - .65 * load;
    neck.scale.y = 1 - stun * .42;
    neck.rotation.z = .07 * Math.sin(t * 2) + run * .17 * Math.sin(stride * .63) + .26 * flinch;
    neck.rotation.x = -.28 * load + .34 * strike - .32 * flinch + stun * .33;
    crown.rotation.x = -neck.rotation.x * .8 + .36 * stun;
    for (const { s, fan } of hoods) {
      fan.rotation.y = s * (.31 - .13 * breathe - .52 * load + .77 * strike + stun * 1.1);
      fan.rotation.z = s * (.17 * load - .32 * stun);
    }
    venom.rotation.y = 4 * t;
    venom.scale.setScalar(.51 + .07 * breathe + 1.2 * load - .36 * strike);
    venom.position.z = 5.4 + load * 2 + strike * 3;
  };
};
