import { bone, gold, joint, pit, shade, sides, type Sculpt } from "./rig";

export const heavy: Sculpt = model => {
  const box = model.box.bind(model);
  const basalt = 0x3d3540, rock = 0x695156, edge = 0x99613d, lava = 0xff4a00, core = 0xffb62c;
  const body = joint(model.root, 0, 13, 0);
  model.weakPoint = joint(body, 0, 0, 7.1);
  box(body, pit, 0, -2, 0, 11, 11, 9);
  box(body, basalt, 0, 2.4, 0, 15, 10, 11);
  box(body, rock, 0, 6, -2, 15.5, 7, 9);
  box(body, edge, 0, 9, -2.3, 14.4, 2.5, 8);
  box(body, gold, 0, -4.5, 0, 11.1, .9, 9.3);
  box(body, pit, 0, 0, 5.46, 6, 6, 2, .785);
  box(body, edge, 0, 0, 6.41, 4.8, 4.8, 1, .785);
  box(body, lava, 0, 0, 7, 3.75, 3.75, .87, .785, 0, true);
  box(body, core, 0, 0, 7.5, 2.25, 2.25, .8, .785, 0, true);
  const skull = joint(body, 0, 6, 5);
  box(skull, pit, 0, 0, 0, 7.4, 6.4, 5);
  box(skull, edge, 0, 2.52, -.2, 8.5, 2.5, 6);
  box(skull, gold, 0, 2.8, 2.94, 2.1, 2.1, .95, .78);
  box(skull, lava, 0, -1.24, 2.5, 5.8, 1.4, .95, 0, 0, true);
  box(skull, shade, 0, -2.48, 2.19, 7.42, 1.74, 2.6);
  for (let i = -2; i <= 2; i++) box(skull, bone, i * 1.1, -1.76, 3.25, .74, 1.34, .85);
  const limbs = sides.map(s => {
    box(skull, core, s * 1.88, .88, 2.62, 2.46, .99, .94, s * .29, 0, true);
    box(skull, bone, s * 2.08, 1.63, 2.83, 4.2, 1.14, 1.4, s * .29);
    box(skull, shade, s * 3.7, -.4, 1.4, 1.4, 3, 1.87);
    box(skull, bone, s * 3.35, -.94, 3.41, 1.16, 4.1, 1.33, -s * .22);
    box(skull, shade, s * 5, 2.82, .22, 4.2, 2.53, 2.81, s * .33);
    box(skull, bone, s * 7, 5.47, .21, 2.5, 6.5, 2.63, -s * .39);
    box(skull, bone, s * 7.58, 9.85, .12, 1.48, 4.33, 1.85, s * .24);
    for (let i = 0; i < 3; i++) {
      box(body, rock, s * (4.79 - .31 * i), 2.5 - 2.1 * i, 5, 4.4 - .37 * i, 1.7, 2.3, s * .45);
      box(body, lava, s * (4.4 - .36 * i), 1.5 - 2.1 * i, 5.51, 3.6, .6, .85, s * .45, 0, true);
    }
    const leg = joint(model.root, s * 4.2, 8.5, 0);
    box(leg, basalt, 0, -3, 0, 5.6, 8.5, 7);
    box(leg, rock, 0, -3, 2.6, 5, 5.1, 3, s * .19);
    box(leg, gold, 0, -5.59, 0, 5.87, .76, 7.25);
    box(leg, pit, s * .43, -7.13, 1, 6.46, 2.8, 9.5);
    const arm = joint(body, s * 8.27, 4.61, -.36);
    box(arm, basalt, s * 1.85, -4.2, 0, 5.7, 11.2, 6, s * .31);
    box(arm, pit, s * 1, .64, 0, 7.6, 7.6, 9.36, s * .29);
    box(arm, edge, s * 1, 1.99, 0, 8.6, 6.45, 10, s * .29);
    box(arm, rock, s * 1, 3.16, 0, 8.4, 5.15, 10.45, s * .29);
    box(arm, gold, s * 1, 1.26, 5.22, 8.4, .71, .62, s * .29);
    box(arm, pit, s * 1.28, 3.46, 5.36, 2.84, 2.84, .61, s * 1.07);
    box(arm, lava, s * 1.28, 3.46, 5.71, 1.66, 1.66, .41, s * 1.07, 0, true);
    box(arm, edge, s * 1.28, 3.46, 5.94, .81, .81, .3, s * 1.07);
    box(arm, basalt, s * 3.69, -11, 2, 7.5, 9.45, 9);
    box(arm, edge, s * 3.69, -7.28, 2, 8.36, 2.96, 9.64);
    box(arm, lava, s * 3.69, -8.78, 2, 8.16, .97, 9.51, 0, 0, true);
    box(arm, gold, s * 3.69, -6.18, 2, 8.66, .84, 10.14);
    for (let i = -1; i <= 1; i++) {
      box(leg, shade, s * .43 + i * 2, -7.25, 5.62, 1.53, 2, 2.26, 0, .32);
      box(arm, pit, s * 3.69 + i * 2.5, -13, 6, 2.29, 6.18, 3.1);
      box(arm, rock, s * 3.69 + i * 2.5, -11.65, 7.6, 2.1, 3.42, 1.82);
      box(arm, bone, s * 3.69 + i * 2.5, -11.18, 8.55, 1.17, 1.84, 2.82, 0, -.32);
      box(arm, shade, s * 2.91, 5.52, i * 3.46, 2.42, 4.51, 2.26, -s * .59);
      box(arm, bone, s * 4.37, 7.51, i * 3.46, 1.38, 2.78, 1.59, -s * .66);
    }
    return { s, leg, arm };
  });
  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    const stomp = stride * .71;
    body.position.y = 13 + .27 * breathe + .69 * run * Math.abs(Math.cos(stomp)) - 2 * strike - 4 * stun;
    body.rotation.x = -.13 * load + .26 * strike - .21 * flinch + stun * .28;
    body.rotation.z = .19 * flinch + .07 * run * Math.sin(stomp);
    skull.rotation.x = -.13 * breathe - .25 * load + .32 * stun;
    skull.rotation.z = stun * Math.sin(t * 3) * .19;
    for (const { s, leg, arm } of limbs) {
      leg.position.y = 8.5 + run * Math.max(0, s * Math.sin(stomp)) * 2.5;
      leg.rotation.x = s * .51 * Math.cos(stomp) * run + .52 * stun;
      arm.rotation.x = -.16 + .1 * breathe - s * run * Math.cos(stomp) * .42 - load * 2.24 - .63 * strike;
      arm.rotation.z = s * (.09 + load * .56 - .22 * strike + .31 * stun);
      arm.position.y = 4.61 + 4.2 * stun;
    }
  };
};
