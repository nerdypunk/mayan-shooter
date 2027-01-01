import { bone, joint, muscle, pit, raw, shade, sides, twitch, type Sculpt } from "./rig";

export const flyer: Sculpt = model => {
  const box = model.box.bind(model);
  const skin = 0x130e18, flesh = 0x2b121c, crest = 0x471522, eye = 0xb32642;
  const head = joint(model.root, 0, 7, 0);
  model.weakPoint = joint(head, 0, .8, 3.9);
  box(head, skin, 0, 0, 0, 8, 7, 6);
  box(head, flesh, 0, 0, 0, 6.5, 8.2, 6.5);
  box(head, pit, 0, .9, 3.25, 6.7, 4.8, 1.6);
  box(head, raw, 0, .8, 4, 2.96, 4.9, .87, -.23);
  box(head, eye, -.11, .8, 4.51, .92, 3.15, .57, -.19, 0, true);
  box(head, pit, -.11, 1.1, 4.86, .51, 2.53, .55, -.19);
  box(head, pit, 0, -2.6, 3.1, 5.5, 3.3, 1.85);
  box(head, muscle, .72, -4.2, 3.8, 1.15, 4.9, 1.38, .39, -.27);
  box(head, raw, 1.37, -7.54, 4.29, .62, 3, .6, -.19, .36);
  model.leak(head, 1.25, -6.34, 4.12, 3.8);
  const wings = sides.map(s => {
    box(head, skin, s * 3, 4, .3, 2.5, 5, 2.9, -s * .35);
    box(head, bone, s * 3.84, 6.4, .4, 1.46, 3, 1.6, -s * .13);
    if (s < 0) box(head, bone, s * 3.71, 8.15, .4, .78, 1.6, 1, s * .45);
    box(head, skin, s * 2.51, 2.31, 3.95, 3.4, 2.81, 1.96, s * .69);
    box(head, shade, s * 2.38, .5, 3.94, 1.72, 5.26, 2.12, -s * .48);
    box(head, bone, s * 3.04, -2.95, 4.06, 1.14, 4.91, 1.41, -s * .23, -.17);
    box(head, bone, s * 2.17, -5.55, 4.19, .67, 2.24, .92, -s * .53, .33);
    for (let i = 0; i < 3; i++) box(head, shade, s * (1.37 + i * .44), -1.58 - i, 4.09, .47, 1.51, 1, -s * .58);
    const tendril = joint(head, s * 1.8, -3.55, 0);
    box(tendril, flesh, 0, -1.3, 0, 1.46, 4, 1.6, s * .29);
    box(tendril, crest, s * .52, -4.38, -.4, .82, 3.4, 1, -s * .14, .34);
    box(tendril, eye, s * .21, -6, -.87, .5, .93, .65, -s * .41, 0, true);
    const wing = joint(head, s * 3, .58, 0);
    const membrane = [5, 6, 7, 9, 8, 8, 9, 7, 5, 3];
    for (let i = 0; i < membrane.length; i++) {
      const top = 5 - Math.abs(i - 5) * 1.12;
      const x = s * (2 + i * 1.54);
      const h = membrane[i] * ((i + s) % 4 ? 1 : .41);
      box(wing, i % 3 ? flesh : 0x1d0c15, x, top - h / 2, 0, 1.56, h, 1);
      box(wing, crest, x, top - h + .17, .59, 1.21, .82, .45);
      if ((i + s) % 3 === 0) box(wing, raw, x, top - h - 1, .46, .39, 2.54, .37, .21);
    }
    box(wing, skin, s * 4.72, 2.43, 0, 12.3, 2.2, 2.22, s * .62);
    box(wing, skin, s * 13.1, 3.11, 0, 10, 1.71, 2, -s * .64);
    box(wing, bone, s * 9.42, 6.54, .12, 1.7, 4.41, 1.95, -s * .43);
    box(wing, bone, s * 7.3, 4.82, 0, 1.05, 4.6, 1.66, s * .6);
    box(wing, bone, s * 10.67, 8.38, .12, .86, 2, 1.19, -s * 1.09);
    box(wing, skin, s * 6.68, .12, .71, 1, 11.57, 1.34, -s * .34);
    box(wing, skin, s * 10.58, .48, .6, 1, 10.8, 1.57, s * .34);
    box(wing, eye, s * 4.25, 2.54, 1.15, 6.05, .21, .4, s * .62, 0, true);
    box(wing, eye, s * 13.11, 3.5, .95, 3.78, .2, .36, -s * .67, 0, true);
    box(wing, shade, s * 14.12, 1.08, .47, .88, 7.6, 1.12, s * .41);
    box(wing, bone, s * 15.61, -2.82, .46, .67, 2.92, 1, -.38 * s);
    return { s, tendril, wing };
  });
  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    const beat = Math.sin(t * 7.7 + run * stride * .24 + .31 * Math.sin(t * 5.1));
    head.position.y = 7 + breathe + .65 * beat + 2.2 * load - 2 * strike - 3 * stun;
    head.position.z = -2 * load + 3 * strike;
    head.rotation.z = .08 * breathe - .45 * flinch + .3 * stun + run * Math.sin(stride * .42) * .25 + .27 * twitch(t);
    head.rotation.x = .21 * run - .24 * load + .33 * strike + .49 * stun - .5 * flinch;
    for (const { s, wing, tendril } of wings) {
      wing.rotation.z = s * (.32 * beat * (1 - load - stun) + .83 * load - .59 * strike - .82 * stun);
      wing.rotation.y = s * (.24 + .46 * run + .91 * strike - .29 * load);
      tendril.rotation.x = .8 * run + .4 * Math.cos(t * 6);
      tendril.rotation.z = .17 * Math.sin(t * 4) + s * .26;
    }
  };
};
