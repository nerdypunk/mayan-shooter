import { bone, bronze, glass, gold, joint, muscle, pit, raw, shade, sides, slate, stone, twitch, type Sculpt } from "./rig";

export const escudo: Sculpt = model => {
  const box = model.box.bind(model);
  const jade = 0x22242a, venom = 0x00fa7a, moss = 0x20161a, sap = 0xff4008;
  const body = joint(model.root, 0, 11, 0);
  box(body, pit, 0, -.5, 0, 13, 12, 14);
  box(body, moss, 0, 2, -1, 15, 11, 11);
  box(body, slate, 0, 5, -1, 13, 10, 12);
  box(body, stone, 0, 9.6, -.8, 9, 3, 9);
  model.weakPoint = joint(body, 0, 2.6, -7.6);
  box(body, pit, 0, 2.6, -6.8, 8.2, 8.2, 2.1, .785);
  box(body, sap, 0, 2.6, -7.7, 4.69, 7.73, 1.4, .41, 0, true);
  box(body, 0xffab14, 0, 2.6, -8.3, 2.31, 4.92, 1.2, -.33, 0, true);
  model.leak(body, .37, 6.09, -7.4, 7, true);
  const shield = joint(body, 0, 0, 7.2);
  box(shield, glass, 0, 0, 0, 18, 17, 3.8);
  box(shield, pit, 0, -.5, 1, 12, 20, 3);
  box(shield, muscle, 0, -.71, 2.73, 4.2, 16.4, 1.72, -.11);
  box(shield, pit, .24, 0, 3.12, 2.13, 14.41, 1.58, -.11);
  box(shield, venom, -.22, 1.23, 3.88, .6, 9.26, .61, -.18, 0, true);
  box(shield, venom, .46, -4.29, 3.67, .55, 4.12, .51, .38, 0, true);
  box(shield, raw, 1.39, -5.72, 3.78, .74, 6.24, .85, .12);
  model.leak(shield, -.61, -5.2, 4.1, 5);
  const flanks = sides.map(s => {
    for (let i = 0; i < 4; i++) {
      box(body, i % 2 ? slate : stone, 6.2 * s, -3 + i * 3, -5.48, 3, 3.4, 4.25, s * .27);
      box(body, shade, s * (4.7 + (i % 2) * .84), -.34 + 2.04 * i, -7.33, 3.6, 1.44, 1.54, s * (.54 - i * .34));
      box(body, bone, 7.2 * s, 7.18, -5 + i * 3.32, 2, 6 - .52 * i, 2.24, -s * .71, -.36);
    }
    box(body, pit, 3.1 * s, 8.61, 5, 6, 3.2, 4);
    box(body, venom, 2.75 * s, 9.12, 7.32, 2.6, .51, .87, s * .34, 0, true);
    box(body, slate, 3.3 * s, 10.36, 6.74, 6, 1.45, 2.63, s * .32);
    const wing = joint(shield, s * 3.2, 0, 0);
    box(wing, bronze, 6.13 * s, .4, 0, 3.4, 17.6, 3.6);
    box(wing, gold, 7.7 * s, .4, 1, .86, 17.82, 2.15);
    box(wing, gold, 3.8 * s, -8.64, 1.28, 8.7, 1, 1.82, s * .21);
    for (let i = 0; i < 4; i++) {
      const y = 6 - i * 4.05;
      const a = s * (.32 - i * .08);
      box(wing, i % 2 ? moss : slate, s * 2.81, y, 2, 8.21, 3.82, 2.07, a);
      box(wing, jade, s * 3.72, y, 3.08, 5.65, 2.8, .48, a);
      box(wing, shade, s * 3.32, y, 3.75, 7.91, 1.47, 1.86, a);
      box(wing, bone, s * -.69, y - 4 * a * s, 4.72, i === 2 && s < 0 ? 1.83 : 4.38, .87, 1.37, s * -.26);
      box(wing, glass, s * 6.62, y, 3.83, 2.58, 4, 2.74, .41 * s, -.37);
      box(wing, venom, s * 6.13, y + .36, 5.29, 1.27, .37, .37, s * .5, 0, true);
      if (s > 0 || i !== 1) box(wing, shade, s * 7.74, y + .43, 4.97, 4.31, 1.21, 1.31, .7 * s);
    }
    box(wing, shade, s * 5.32, 8.5, .31, 3.9, 5, 4, -s * .37);
    box(wing, bone, s * 6.85, 11.13, 1.3, 2, 4.74, 2.54, -s * .48, .3);
    if (s > 0) box(wing, bone, s * 8.13, 13.5, 2.42, 1.12, 2.2, 1.6, -s * .54, .72);
    return { s, wing };
  });
  const legs = sides.flatMap(s => sides.map(end => {
    const leg = joint(body, s * 6, -4.4, end * 4.47);
    box(leg, moss, s * 1.7, -1.3, 0, 4.8, 6, 5.6, s * .52);
    box(leg, slate, s * 3.86, -3.24, 0, 4.25, 5.5, 4.8, s * .31);
    box(leg, bronze, s * 4.46, -4.72, 0, 4.5, .98, 5);
    box(leg, glass, s * 4.48, -5.7, .7, 4.9, 2, 6);
    for (let i = -1; i <= 1; i++) box(leg, bone, s * 4.48 + i * 1.51, -5.84, 4, 1.21, 1.52, 2.14, 0, .24);
    return { leg, side: s * end };
  }));
  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    const tread = stride * .65;
    body.position.y = 11 + .16 * breathe + run * Math.abs(Math.sin(tread)) * .66 - 1.25 * load - stun * 2.5;
    body.rotation.z = .09 * run * Math.cos(tread) + flinch * .17 + stun * .16;
    body.position.z = 3 * strike - flinch;
    shield.position.z = 7.2 - 2 * load + 4 * strike;
    shield.position.y = -.65 + .24 * breathe - load * .4 + strike * 1.3;
    shield.rotation.x = -.07 - load * .44 + strike * .21 - flinch * .16;
    for (const { wing, s } of flanks) wing.rotation.y = s * (.18 + .35 * load - .31 * strike + stun * 1.1);
    for (const { leg, side } of legs) {
      leg.rotation.x = side * .54 * run * Math.cos(tread);
      leg.position.y = -4.4 + 2.5 * stun + load + 1.52 * run * Math.max(0, side * Math.sin(tread));
    }
    shield.rotation.z = -.05 + .07 * twitch(t) + stun * Math.sin(t * 3) * .26;
  };
};
