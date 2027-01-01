import { bone, glass, joint, muscle, pit, raw, shade, sides, slate, twitch, type Sculpt } from "./rig";

export const acechador: Sculpt = model => {
  const box = model.box.bind(model);
  const hide = 0x19111c, edge = 0x351d28, ice = 0x0f4f7d, fang = 0x966858;
  const body = joint(model.root, 0, 14, 0);
  box(body, pit, 0, -1.5, -2, 8, 8, 11, 0, -.35);
  box(body, hide, 0, 1, .6, 12, 8, 8, 0, -.25);
  box(body, glass, 0, 2.5, .5, 9, 7, 8);
  for (let i = 0; i < 7; i++) {
    box(body, slate, 0, 5.4 - i * .7, 2 - i * 1.6, 2.4, 3.1, 2, 0, -.86);
    box(body, ice, 0, 6.7 - i * .7, .6 - i * 1.6, .55, .92, .88, 0, -.86, true);
  }
  const head = joint(body, 0, 1, 4.5);
  model.weakPoint = joint(head, 0, .61, 2.75);
  box(head, pit, 0, 0, 2.5, 7.5, 6, 6);
  box(head, glass, 0, 2, 2.6, 5.5, 3.6, 6.7);
  box(head, muscle, -.54, .4, 5.9, 2.1, 3.94, 2, .39);
  box(head, shade, -.7, 1.4, 6.8, 1.2, 3.1, .7, .33);
  box(head, pit, 0, -.1, 7.1, 3.24, 1.52, 2.5, .11);
  box(head, raw, 1.14, -.79, 7.51, 2.4, 1, 1.58, .24);
  box(head, ice, .26, -2.12, 5.71, .47, 1.71, .43, -.29, 0, true);
  model.leak(head, -2.01, -5.22, 6.1, 9.63);
  const jaw = joint(head, 0, -2.9, 2.9);
  box(jaw, hide, 0, 0, 2.21, 5.6, 1.3, 6.5);
  box(jaw, muscle, 0, .6, 2.1, 4.3, .5, 5.2);
  box(jaw, raw, .68, .47, 4.39, 1.08, .71, 4.61, .19, .16);
  box(jaw, raw, .17, -.81, 6.65, .78, 3.35, .78, -.32, -.28);
  const limbs = sides.map(s => {
    for (let i = 0; i < 3; i++) {
      box(body, i === 2 ? bone : shade, s * 4.1, .4 - i * 1.7, 3 - i, 4.2, 1.2, 2, s * .5);
      box(body, muscle, s * 3.9, -2 - i * 1.48, 1 - i, 1.58, 3.3, 1.18, s * .26, .33);
      box(body, ice, s * 4, -.32 - i * 1.7, 3.29 - i, 3.1, .36, 1.4, s * .5, 0, true);
      box(jaw, fang, s * (.6 + i * .85), 1, 4.96 - i * .17, .54, .81 + .44 * i, .8, .23 * s, -.24);
      box(head, bone, s * (.6 + i * .77), -1.4, 7.44 - i * .26, .54, 1.15 + .36 * i, .78, s * .21);
    }
    for (let i = 0; i < 2; i++) {
      box(head, ice, s * (2.1 + i * 1.25), 1 + i * 1.51, 5.89 - i * .56, 1.26 - i * .4, .24, .61, s * .54, 0, true);
      box(head, edge, s * (2.5 + i * 1.25), 1.86 + i * 1.51, 5.9 - i * .56, 3.8 - i, .86, 1, s * .45);
      box(head, glass, s * (4 + i), 2.6 + i * 1.51, 1, 2.1, 3.2, 8.5, -s * .36, .47);
      box(head, edge, s * (4 + i), 4.9 + i * 1.51, -3.7, 1.13, 1.58, 6, -s * .36, .43);
    }
    box(head, fang, s * 3.25, -.24, 5.19, 2.2, 1.5, 2.5, s * .48);
    box(head, bone, s * 2.59, -2.2, 6.9, 1.17, 4, 1.3, -s * .08, .11);
    if (s < 0) box(head, bone, s * 2.48, -4.8, 6.42, .66, 2.67, .78, -s * .24, .52);
    else box(head, raw, s * 2.48, -4.12, 6.42, .92, 1.02, 1.06, -s * .24, .52);
    const hip = joint(body, s * 3.7, -3.6, -5);
    box(hip, hide, s * 1.42, -2.3, .6, 4.55, 7.6, 5, s * .4, -.51);
    box(hip, glass, s * 2.7, -6.2, .4, 2.5, 6, 3, 0, .7);
    box(hip, slate, s * 2.88, -8.2, -.68, 2.8, 4, 2.6, 0, -.45);
    box(hip, pit, s * 3, -9.58, .65, 3.5, 1.88, 4.2);
    const shoulder = joint(body, s * 5.2, 1.4, 1);
    box(shoulder, hide, s * 2, -2.2, -.5, 4, 9, 4.5, s * .48, .21);
    box(shoulder, glass, s * 1.7, 1, 0, 5, 5.6, 7, s * .49, .43);
    box(shoulder, ice, s * 1.73, 1.83, 3.97, 2.3, .29, .54, s * .47, 0, true);
    for (let i = 0; i < 3; i++) {
      box(shoulder, edge, s * (1 + i * 1.5), 3.5 - i * .79, -1.5, 1.4, 2, 8, s * .28, .48);
      box(shoulder, ice, s * (1 + i * 1.5), 1.79 - i * .79, 2.22, .76, 1, 1.5, s * .28, .48, true);
    }
    const claw = joint(shoulder, s * 4, -5, -1.5);
    box(claw, hide, s * .6, -3.5, 3, 3.4, 10, 4, s * .17, -.66);
    box(claw, glass, s * 1, -4.5, 4, 4.5, 8.6, 4.6, s * .17, -.63);
    box(claw, slate, s * 1.7, -8, 6.1, 5.3, 3, 4.3, s * .15);
    for (let i = -1; i <= 1; i++) {
      box(claw, edge, s * 1.34, -4.1 + i * 1.35, 6.36 - i, 4.5, .87, 1.13, s * .22, -.58);
      box(claw, fang, s * 1.7 + i * 1.67, -8.5, 8.8, 1.14, 1.93, 3.6, 0, .31);
      box(claw, bone, s * 1.7 + i * 1.67, -9.5, 10.5, .77, 1.59, 2.34, 0, .77);
      box(claw, ice, s * 1.7 + i * 1.67, -6.6, 6.3, .52, .54, 3.25, 0, .36, true);
    }
    return { s, shoulder, hip, claw };
  });
  const tail = joint(body, 0, -2, -6);
  box(tail, hide, 0, 1.7, -5, 1.8, 1.8, 11, 0, .36);
  box(tail, glass, 0, 6.5, -11.6, 1.4, 7.5, 1.58, 0, -.48);
  box(tail, ice, 0, 10, -13.4, .69, 1.98, .79, 0, -.31, true);
  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    const step = Math.sin(stride);
    body.position.y = 14 + .28 * breathe + run * Math.abs(step) * 1.3 - load * 4 + strike * 3 - 4 * stun;
    body.position.z = strike * 5 - load * 2 - flinch * 3;
    body.rotation.x = .14 - .22 * load + .23 * strike - .29 * flinch;
    head.rotation.x = .08 + .08 * breathe + .24 * load - .32 * strike + stun * .58;
    head.rotation.z = .46 * flinch + .15 * Math.sin(t * 1.65) + .19 * twitch(t);
    head.rotation.y = .24 * Math.sin(t * 2.32) + .29 * twitch(t);
    jaw.rotation.x = .33 + .08 * breathe + load * .63 + strike * .41 + .15 * twitch(t);
    tail.rotation.y = .92 * Math.sin(t * 2.7);
    for (const { s, shoulder, hip, claw } of limbs) {
      shoulder.rotation.x = s * step * run * .67 - strike * 1.21 - .23 * load;
      shoulder.rotation.z = s * (.54 * load - .28 * strike + .37 * stun);
      hip.rotation.x = -s * step * run * .74 + strike * 1.03;
      hip.position.y = -3.6 + load * 2.8 + stun * 4;
      claw.rotation.x = load * .42 - .45 * strike;
    }
  };
};
