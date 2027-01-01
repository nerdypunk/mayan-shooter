import { bone, joint, pit, shade, sides, type Sculpt } from "./rig";
import { glass } from "./skin";

export const cria: Sculpt = model => {
  const box = model.box.bind(model);
  const husk = 0x9d3423, coal = 0x451b28, acid = 0xffaf13;
  const body = joint(model.root, 0, 5, 0);
  model.weakPoint = joint(body, 0, 0, 3);
  box(body, coal, 0, 0, 0, 7, 5, 10);
  box(body, acid, 0, 1.2, -3, 7.5, 5.6, 6, 0, .26, true);
  box(body, pit, 0, 0, 4, 6.5, 5, 3);
  box(body, 0xff3108, 0, -.6, 5.6, 4.5, 2.8, .4, 0, 0, true);
  box(body, pit, 0, -.81, 5.86, 3.94, 1.82, .35);
  box(body, husk, 0, 2.2, 2, 7.8, 2, 6);
  box(body, acid, 0, 3.09, 3.41, 1.38, 1.45, 2.89, .78, 0, true);
  const jaws = sides.map(s => {
    for (let i = 0; i < 3; i++)
      box(body, i ? husk : coal, s * 2.4, 3.1 + .36 * i, -.9 - i * 2, 4.2, 2.6, 1.54, -s * .6, .26);
    box(body, glass, s * 2.1, 1.65, 5.5, 4.5, 2.12, 1.4, s * .37);
    for (let i = 0; i < 3; i++) {
      box(body, acid, s * (1 + i * 1.07), 1 + i * .52, 6.31, .83 - i * .08, .88 - i * .16, .45, s * .4, 0, true);
      box(body, bone, s * (.38 + i * .68), -.41 + i * .07, 6.06, .33, 1.06 + i * .3, .4, -s * .23);
      box(body, shade, s * (.28 + i * .61), -1.86, 6.03, .3, .84, .45, s * .23);
    }
    box(body, bone, s * 3.5, 3.5, .45, 1.55, 5.2, 1.9, -s * .6, -.83);
    const jaw = joint(body, s * 3, -.9, 4.35);
    box(jaw, husk, s * .7, -.5, 1.2, 2.2, 3.3, 3.7, -s * .3);
    box(jaw, bone, s * .32, -1.75, 3.35, 1.46, 2.66, 2.72, -s * .4, -.51);
    box(jaw, bone, -s * .73, -2.68, 5, 1.15, 1.4, 2, -s * .84, -.14);
    return { jaw, s };
  });
  const legs = sides.flatMap(s => [-1, 0, 1].map(i => {
    const knee = joint(body, 3 * s, -.6, i * 3);
    box(knee, husk, 2.5 * s, 1, 0, 6.1, 1.62, 2, s * .39);
    box(knee, glass, 5.6 * s, -.8, 0, 1.6, 7.2, 1.9, s * .3);
    box(knee, bone, 6.7 * s, -3.8, .25, 1, 2.5, 1.25, s * .18, -.23);
    return { knee, s, i };
  }));
  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    body.position.y = 5 + .32 * breathe + run * Math.abs(Math.sin(stride)) - load * 2 + strike * 3 - stun * 2;
    body.position.z = strike * 3 - flinch * 2;
    body.rotation.x = .16 * run - .37 * load + .2 * strike - flinch * .6;
    body.rotation.z = .13 * run * Math.sin(stride) + .54 * stun;
    for (const { jaw, s } of jaws) jaw.rotation.y = s * (.12 + .11 * Math.sin(t * 11) + .88 * load - .24 * strike);
    for (const { knee, s, i } of legs) {
      const step = stride * 1.54 + i * 2.6;
      knee.rotation.y = s * (-i * .56 + .47 * strike) + .45 * run * Math.cos(step);
      knee.rotation.z = .36 * run * Math.sin(step) + s * (.36 * load - .24 * strike + .46 * stun);
    }
  };
};
