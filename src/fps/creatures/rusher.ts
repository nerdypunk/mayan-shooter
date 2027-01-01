import { bone, joint, muscle, pit, raw, shade, sides, twitch, type Sculpt } from "./rig";

export const rusher: Sculpt = model => {
  const box = model.box.bind(model);
  const hide = 0x150b10, plate = 0x201118, ridge = 0x38141d, flame = 0x8e210b;
  const body = joint(model.root, 0, 8, 0);
  box(body, hide, 0, 0, 0, 7, 6, 13);
  box(body, pit, 0, -.3, -1, 7.2, 3, 7);
  box(body, plate, 0, 1, 3, 9, 6, 7, 0, -.12);
  for (let i = 0; i < 5; i++) {
    box(body, hide, 0, 3 - .4 * i, 4 - 2.4 * i, 4, 2, 2);
    box(body, i === 0 ? bone : ridge, 0, 5 - .6 * i, 3 - 2.4 * i, 1.4, 4 - .4 * i, 1.7, 0, -.65);
  }
  const head = joint(body, 0, 1, 6);
  model.weakPoint = joint(head, 0, 1.2, 4.2);
  box(head, hide, 0, 0, 1.5, 8, 5.5, 5);
  box(head, pit, 0, -.9, 4, 6, 4.5, 3.8);
  box(head, flame, .18, -1.78, 5.95, 1.04, 2.03, .46, -.26, 0, true);
  box(head, muscle, 0, .11, 6, 5.18, 1.52, 5, .09, -.09);
  box(head, pit, -.15, .72, 7.31, 3.82, 1.75, 3.6, .13, .25);
  box(head, ridge, -.46, 1.4, 5.65, 1.74, 1.43, 5, .21, .35);
  box(head, flame, -.67, 2.59, 4.1, .34, 1.28, .68, -.39, 0, true);
  model.leak(head, 1.6, -2.51, 8.23, 6);
  model.leak(body, -1.3, 4.53, .4, 5.2, true);
  const jaw = joint(head, 0, -3.4, 3.1);
  box(jaw, hide, 0, 0, 2.64, 4.56, 1.27, 6.16, .11);
  box(jaw, raw, .23, .58, 3.27, 1.9, .61, 5.76, .15, .14);
  box(jaw, muscle, .71, .5, 5.48, 1.37, .88, 2.86, -.22, .26);
  box(jaw, raw, 1.16, -.31, 6.92, .95, 2.68, .53, .31, -.27);
  box(head, raw, -1.24, .51, 8.31, .61, 1.61, .53, -.34);
  box(head, bone, -.65, -.48, 8.76, .39, 1.28, .65, -.23);
  for (const s of sides) {
    for (let i = 0; i < 3; i++) {
      box(body, shade, 3.78 * s, .61, -1 - i * 1.75, .96, 4.68, .87, s * .18, .45);
      box(body, bone, 3.72 * s, -.74, -1.58 - i * 1.75, .87, 2.25, .68, -s * .42, .41);
      box(jaw, bone, s * 1.74, .91, 5.2 - i * 1.2, .51, 1 + i * .48, .6, -s * .1, -.24);
      box(head, shade, s * 2, -1.12, 5.38 + i, .66, 1.84, .76, s * .15, .12);
    }
    box(head, pit, s * 2.3, 1.43, 4.3, 3.5, 2.26, 1.48, s * .28);
    box(head, flame, s * 2.4, 1.77, 5.19, 1.24, .28, .45, s * .53, 0, true);
    box(head, pit, s * 2.3, 2.64, 4.51, 4.3, 1.41, 1.85, s * .47);
    box(head, plate, s * 3.9, -.45, 3, 1.25, 3.8, 2.4, s * .22);
    box(head, ridge, s * 4.15, 2.96, .66, 1.85, 5.2, 1.65, -s * .52, -.6);
    if (s > 0) box(head, bone, s * 5.07, 4.01, -.55, 1.11, 2.44, 1.07, -s * .41, -.72);
    box(head, pit, s * 4.23, .08, 1.6, .76, .9, 1.4, 0, -.49);
    box(head, bone, s * 2.38, -1.39, 7.99, 1.05, s > 0 ? 2.91 : 4.15, 1.14, s * .14, -.23);
    if (s < 0) box(head, raw, s * 2.51, -3.6, 8.44, .62, 1.3, .75, -s * .21, .31);
    box(head, bone, s * 1.16, -.85, 8.26, .7, s > 0 ? 1.24 : .72, .75);
  }
  const legs = [-1, 1].flatMap(end => sides.map(s => {
    const front = end > 0;
    const leg = joint(body, s * (front ? 4.2 : 3.5), 0, end * 4.6);
    box(leg, hide, s * .45, -1.1, 0, 3.5, 5.5, 4);
    box(leg, plate, s * .7, .4, 0, 3.8, 3.7, 4.4, s * .2, .24);
    box(leg, ridge, s * .7, 2.1, 0, 3.4, .65, 4.6, s * .2, .24);
    box(leg, hide, s * 2.56, .41, 0, .35, 2.7, 2.61, s * .19, .72);
    box(leg, flame, s * 2.76, .41, 0, .34, 1.82, .38, s * .19, .72, true);
    box(leg, muscle, s * 2, -2.74, 1.22, 1.32, 4.2, 1.4, s * .16, .51 * end);
    box(leg, shade, s * 2.09, -1.09, 1.63, .74, 3.41, .84, -s * .24, .31 * end);
    box(leg, flame, s * .63, .52, 2.2, 2.45, .22, .41, -s * .48, 0, true);
    box(leg, pit, s * 1.3, -4.6, -.2, 2.2, 5.1, 2.4, s * .25, -.45 * end);
    box(leg, hide, s * 2, -6.8, .8 * end, 3, 2.3, 4.2);
    for (let i = -1; i <= 1; i++) {
      box(leg, bone, s * 2 + i, -7.3, .8 * end + 2.25, .59, .79, 2.66 - .6 * Math.abs(i), .25 * i, .39);
    }
    return { leg, phase: s * end };
  }));
  const tail = joint(body, 0, 0, -6);
  box(tail, hide, 0, 1, -3, 1.7, 1.7, 7, 0, .28);
  box(tail, plate, 0, 4, -7, 1.45, 1.45, 6, 0, 1.12);
  box(tail, flame, 0, 6.6, -8, .43, 1.9, .59, 0, .4, true);
  box(tail, shade, 0, 7.36, -7.74, .74, .82, 2.13, .21, -.38);

  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    body.position.y = 8 + .22 * breathe + Math.abs(Math.sin(stride)) * run - load * 2 + strike * 1.5 - stun * 2.3;
    body.position.z = 3.5 * strike - 2 * flinch - 1.5 * load;
    body.rotation.x = .16 * load - .17 * strike - .25 * flinch + .1 * stun;
    head.rotation.x = -.12 - .42 * load + .3 * strike + .17 * stun + .06 * breathe;
    head.rotation.z = -.14 + .19 * twitch(t) + .55 * flinch + stun * Math.sin(t * 4) * .28;
    head.rotation.y = .16 * Math.sin(t * 2.6) + .18 * twitch(t);
    jaw.rotation.x = .21 + .07 * breathe + .74 * load + .51 * strike + .15 * twitch(t);
    tail.rotation.y = .65 * Math.sin(t * 4 + run * stride * .32);
    for (const { leg, phase } of legs) {
      leg.rotation.x = Math.sin(stride) * phase * run * .9 - strike * .85;
      leg.position.y = 1.8 * load + 2.3 * stun + Math.max(0, Math.cos(stride) * phase) * run;
    }
  };
};
