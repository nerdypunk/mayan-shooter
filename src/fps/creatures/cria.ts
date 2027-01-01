import { bone, glass, joint, muscle, pit, raw, shade, sides, twitch, type Sculpt } from "./rig";

export const cria: Sculpt = model => {
  const box = model.box.bind(model);
  const husk = 0x361519, coal = 0x1e0e15, acid = 0xff7b08;
  const body = joint(model.root, 0, 5, 0);
  model.weakPoint = joint(body, 0, 0, 3);
  box(body, coal, 0, 0, 0, 7, 5, 10);
  box(body, muscle, 0, 1.2, -3, 7.5, 5.6, 6, 0, .26);
  box(body, acid, 0, 1.2, -3, 7.86, 1, 6.31, .21, .26, true);
  box(body, pit, 0, 0, 4, 6.5, 5, 3);
  box(body, muscle, 0, -.6, 5.6, 4.5, 2.8, .4, .24);
  box(body, 0xff3108, .16, -.81, 5.86, .77, 2.31, .35, .24, 0, true);
  box(body, husk, 0, 2.2, 2, 7.8, 2, 6);
  box(body, acid, 0, 3.09, 3.41, .53, 1.45, 2.89, .28, 0, true);
  const jaws = sides.map(s => {
    for (let i = 0; i < 3; i++)
      box(body, i ? husk : coal, s * 2.4, 3.1 + .36 * i, -.9 - i * 2, 4.2, 2.6, 1.54, -s * .6, .26);
    box(body, glass, s * 2.1, 1.65, 5.5, 4.5, 2.12, 1.4, s * .37);
    for (let i = 0; i < 3; i++) {
      box(body, acid, s * (1 + i * 1.07), 1 + i * .52, 6.31, 1.03 - i * .16, .39, .45, s * .4, 0, true);
      box(body, shade, s * (1.61 + i * .35), .23 - i * .91, 6.13, .64, 1.79, .85, -s * .8);
    }
    box(body, s > 0 ? shade : bone, s * 3.5, 3.5, .45, 1.31, s > 0 ? 3.2 : 5.2, 1.53, -s * .6, -.83);
    const jaw = joint(body, s * 3, -.9, 4.35);
    box(jaw, husk, s * .7, -.5, 1.2, 2.2, 3.3, 3.7, -s * .3);
    box(jaw, shade, s * .32, -1.75, 3.35, 1.46, 2.66, 2.72, -s * .4, -.51);
    box(jaw, bone, -s * .73, -2.68, 5, 1.15, 1.4, 2, -s * .84, -.14);
    box(jaw, raw, -s * 1.58, -2.09, 5.68, .54, 2.28, .63, s * .89, .31);
    return { jaw, s };
  });
  const legs = sides.flatMap(s => [-1, 0, 1].map(i => {
    const knee = joint(body, 3 * s, -.6, i * 3);
    box(knee, husk, 2.5 * s, 1, 0, 6.1, 1.62, 2, s * .39);
    box(knee, glass, 5.6 * s, -.8, 0, 1.6, 7.2, 1.9, s * .3);
    box(knee, acid, 4.77 * s, 1.7, .79, 1.76, .36, .53, s * .39, 0, true);
    box(knee, bone, 6.7 * s, -3.8, .25, 1, 2.5, 1.25, s * .18, -.23);
    return { knee, s, i };
  }));
  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    body.position.y = 5 + .32 * breathe + run * Math.abs(Math.sin(stride)) - load * 2 + strike * 3 - stun * 2;
    body.position.z = strike * 3 - flinch * 2;
    body.rotation.x = .16 * run - .37 * load + .2 * strike - flinch * .6;
    body.rotation.z = .13 * run * Math.sin(stride) + .54 * stun + .24 * twitch(t * 1.7);
    body.rotation.y = .25 * twitch(t + .4);
    for (const { jaw, s } of jaws) jaw.rotation.y = s * (.12 + .11 * Math.sin(t * 11) + .88 * load - .24 * strike);
    for (const { knee, s, i } of legs) {
      const step = stride * 1.54 + i * 2.6;
      knee.rotation.y = s * (-i * .56 + .47 * strike) + .45 * run * Math.cos(step);
      knee.rotation.z = .36 * run * Math.sin(step) + s * (.36 * load - .24 * strike + .46 * stun);
    }
  };
};
