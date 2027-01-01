import { bone, joint, pit, shade, sides, type Sculpt } from "./rig";

export const flyer: Sculpt = model => {
  const box = model.box.bind(model);
  const skin = 0x402044, flesh = 0x9e2963, crest = 0xe74383, eye = 0xff1d72;
  const head = joint(model.root, 0, 7, 0);
  model.weakPoint = joint(head, 0, .8, 3.9);
  box(head, skin, 0, 0, 0, 8, 7, 6);
  box(head, flesh, 0, 0, 0, 6.5, 8.2, 6.5);
  box(head, pit, 0, .9, 3.25, 6.7, 4.8, 1.6);
  box(head, eye, 0, .8, 4, 5.9, 2.8, .85, 0, 0, true);
  box(head, eye, 0, .8, 4.05, 4.1, 4, .91, 0, 0, true);
  box(head, 0xffdd79, 0, .8, 4.63, 2.7, 3.6, .45, 0, 0, true);
  box(head, pit, 0, .86, 4.94, .9, 3.24, .6);
  box(head, 0xffffff, -.67, 1.83, 5.16, .64, .68, .5, 0, 0, true);
  box(head, pit, 0, -2.6, 3.1, 5.5, 2, 1.85);
  const wings = sides.map(s => {
    box(head, skin, s * 3, 4, .3, 2.5, 5, 2.9, -s * .35);
    box(head, bone, s * 3.84, 6.4, .4, 1.46, 3, 1.6, -s * .13);
    box(head, bone, s * 3.71, 8.15, .4, .78, 1.6, 1, s * .45);
    box(head, shade, s * 2.51, 3.03, 3.47, 4.6, 1.2, 1.64, s * .36);
    box(head, bone, s * 2.94, 3.55, 3.94, 4.27, .61, 1.12, s * .36);
    box(head, bone, s * 2.2, -2.85, 4.06, .9, 3.3, .97, -s * .11);
    box(head, bone, s * 1, -2.26, 4.15, .76, 1.26, .86);
    const tendril = joint(head, s * 1.8, -3.55, 0);
    box(tendril, flesh, 0, -1.3, 0, 1.46, 4, 1.6, s * .29);
    box(tendril, crest, s * .52, -4.38, -.4, .82, 3.4, 1, -s * .14, .34);
    box(tendril, eye, s * .21, -6, -.87, .68, 1.4, .8, -s * .41, 0, true);
    const wing = joint(head, s * 3, .58, 0);
    const membrane = [5, 6, 7, 9, 8, 8, 9, 7, 5, 3];
    for (let i = 0; i < membrane.length; i++) {
      const top = 5 - Math.abs(i - 5) * 1.12;
      const x = s * (2 + i * 1.54);
      const h = membrane[i];
      box(wing, i % 3 ? flesh : 0x791b54, x, top - h / 2, 0, 1.56, h, 1);
      box(wing, crest, x, top - 1.73, .58, 1.55, 1.35, .35);
    }
    box(wing, skin, s * 4.72, 2.43, 0, 12.3, 2.2, 2.22, s * .62);
    box(wing, skin, s * 13.1, 3.11, 0, 10, 1.71, 2, -s * .64);
    box(wing, bone, s * 9.42, 6.54, .12, 1.7, 4.41, 1.95, -s * .43);
    box(wing, bone, s * 10.67, 8.38, .12, .86, 2, 1.19, -s * 1.09);
    box(wing, skin, s * 6.68, .12, .71, 1, 11.57, 1.34, -s * .34);
    box(wing, skin, s * 10.58, .48, .6, 1, 10.8, 1.57, s * .34);
    box(wing, eye, s * 4.25, 2.54, 1.15, 8.15, .46, .48, s * .62, 0, true);
    return { s, tendril, wing };
  });
  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    const beat = Math.sin(t * 6 + run * stride * .24);
    head.position.y = 7 + breathe + .65 * beat + 2.2 * load - 2 * strike - 3 * stun;
    head.position.z = -2 * load + 3 * strike;
    head.rotation.z = .08 * breathe - .45 * flinch + .3 * stun + run * Math.sin(stride * .42) * .25;
    head.rotation.x = .21 * run - .24 * load + .33 * strike + .49 * stun - .5 * flinch;
    for (const { s, wing, tendril } of wings) {
      wing.rotation.z = s * (.32 * beat * (1 - load - stun) + .83 * load - .59 * strike - .82 * stun);
      wing.rotation.y = s * (.24 + .46 * run + .91 * strike - .29 * load);
      tendril.rotation.x = .8 * run + .4 * Math.cos(t * 6);
      tendril.rotation.z = .17 * Math.sin(t * 4) + s * .26;
    }
  };
};
