import { bone, joint, pit, shade, sides, type Sculpt } from "./rig";

export const rusher: Sculpt = model => {
  const box = model.box.bind(model);
  const hide = 0x6b1e30, plate = 0xae2b24, ridge = 0xfa5830, flame = 0xff520f;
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
  box(head, flame, 0, -1.8, 6, 4, 1, .6, 0, 0, true);
  box(head, bone, 0, .4, 5.7, 5.8, 1.7, 2);
  box(head, pit, 0, .6, 6.7, 2.7, 1.2, .8);
  box(head, flame, 0, 2.94, 3.48, 1.1, 1.1, 1.6, .78, 0, true);
  const jaw = joint(head, 0, -3.4, 3.1);
  box(jaw, shade, 0, 0, 1.7, 5.7, 1.2, 4);
  for (const s of sides) {
    for (let i = 0; i < 3; i++) {
      box(body, ridge, 3.7 * s, .3, -1 - i * 1.75, .65, 3.8, 1, 0, .45);
      box(jaw, bone, s * (.5 + i * .9), .8, 3.4, .5, .9, .65);
    }
    box(head, pit, s * 2.3, 1.43, 4.3, 3.5, 2.26, 1.48, s * .28);
    box(head, flame, s * 2.4, 1.78, 5.21, 2.8, 1.11, .78, s * .32, 0, true);
    box(head, 0xffe568, s * 2.43, 1.78, 5.61, .91, 1.18, .3, 0, 0, true);
    box(head, bone, s * 2.3, 2.72, 4.45, 4.3, 1.1, 1.25, s * .32);
    box(head, plate, s * 3.9, -.45, 3, 1.25, 3.8, 2.4, s * .22);
    box(head, ridge, s * 4.1, 2.6, .75, 2, 4, 2, -s * .52, -.6);
    box(head, bone, s * 5.07, 4.01, -.55, 1.11, 2.44, 1.07, -s * .41, -.72);
    box(head, pit, s * 4.23, .08, 1.6, .76, .9, 1.4, 0, -.49);
    box(head, bone, s * 2.48, -1.42, 6.45, 1.1, 3.5, 1.15, -s * .08, .07);
    box(head, bone, s * 2.23, -3.4, 6.25, .62, 1.1, .75, -s * .24);
    box(head, bone, s * 1.16, -.85, 6.3, .7, 1.4, .75);
  }
  const legs = [-1, 1].flatMap(end => sides.map(s => {
    const front = end > 0;
    const leg = joint(body, s * (front ? 4.2 : 3.5), 0, end * 4.6);
    box(leg, hide, s * .45, -1.1, 0, 3.5, 5.5, 4);
    box(leg, plate, s * .7, .4, 0, 3.8, 3.7, 4.4, s * .2, .24);
    box(leg, ridge, s * .7, 2.1, 0, 3.4, .65, 4.6, s * .2, .24);
    box(leg, hide, s * 2.56, .41, 0, .35, 2.7, 2.61, s * .19, .72);
    box(leg, flame, s * 2.76, .41, 0, .4, 1.52, 1.52, s * .19, .72, true);
    box(leg, ridge, s * .63, .52, 2.2, 3.4, .55, .45, -s * .18);
    box(leg, pit, s * 1.3, -4.6, -.2, 2.2, 5.1, 2.4, s * .25, -.45 * end);
    box(leg, hide, s * 2, -6.8, .8 * end, 3, 2.3, 4.2);
    for (let i = -1; i <= 1; i++) {
      box(leg, bone, s * 2 + i, -7.3, .8 * end + 2.25, .66, 1, 2, 0, .28);
    }
    return { leg, phase: s * end };
  }));
  const tail = joint(body, 0, 0, -6);
  box(tail, hide, 0, 1, -3, 1.7, 1.7, 7, 0, .28);
  box(tail, plate, 0, 4, -7, 1.45, 1.45, 6, 0, 1.12);
  box(tail, flame, 0, 6.6, -8, 1.8, 2, 2, 0, .4, true);

  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    body.position.y = 8 + .22 * breathe + Math.abs(Math.sin(stride)) * run - load * 2 + strike * 1.5 - stun * 2.3;
    body.position.z = 3.5 * strike - 2 * flinch - 1.5 * load;
    body.rotation.x = .16 * load - .17 * strike - .25 * flinch + .1 * stun;
    head.rotation.x = -.12 - .42 * load + .3 * strike + .17 * stun + .06 * breathe;
    head.rotation.z = .55 * flinch + stun * Math.sin(t * 4) * .28;
    jaw.rotation.x = .1 + .07 * breathe + .85 * load + .55 * strike;
    tail.rotation.y = .65 * Math.sin(t * 4 + run * stride * .32);
    for (const { leg, phase } of legs) {
      leg.rotation.x = Math.sin(stride) * phase * run * .9 - strike * .85;
      leg.position.y = 1.8 * load + 2.3 * stun + Math.max(0, Math.cos(stride) * phase) * run;
    }
  };
};
