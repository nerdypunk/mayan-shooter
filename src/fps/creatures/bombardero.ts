import { bone, joint, pit, shade, sides, type Sculpt } from "./rig";
import { bronze, glass, slate } from "./skin";

export const bombardero: Sculpt = model => {
  const box = model.box.bind(model);
  const rust = 0xb53b18, hide = 0x682d2d, rind = 0xd86813, fire = 0xff3000, heat = 0xffaa10;
  const body = joint(model.root, 0, 9, 0);
  box(body, hide, 0, .1, 0, 15, 11, 14);
  box(body, rust, 0, 2, -1.5, 13, 12, 15);
  box(body, pit, 0, 3, -1, 13, 10, 12);
  const gullet = joint(body, 0, -1.84, 4.6);
  box(gullet, rind, 0, 0, 0, 11.2, 6.6, 7);
  box(gullet, rust, 0, .86, 1, 13, 3.34, 6);
  box(gullet, bronze, 0, -.4, 3.4, 9, .59, 1);
  box(body, pit, 0, 1.3, 6.3, 13.7, 3, 4);
  box(body, hide, 0, 3.25, 6.1, 11, 2.43, 5);
  box(body, rust, 0, 4.2, 6.44, 7.7, 1.84, 4.5);
  for (let i = -4; i <= 4; i++) {
    box(body, i % 2 ? bone : shade, i * 1.37, 1.82, 8.33, .78, i % 2 ? 2.17 : 1.54, .8, -.06 * i);
    box(gullet, shade, i * 1.24, 2.44, 3.77, .56, 1.81, .73);
  }
  const barrel = joint(body, 0, 5, -2.5);
  box(barrel, glass, 0, 2, 0, 9.8, 8, 9.8);
  box(barrel, fire, 0, 5, 0, 8, 9.43, 8, 0, 0, true);
  box(barrel, heat, 0, 6.94, 3.71, 4.51, 4.51, 1.1, .78, 0, true);
  box(barrel, 0xffdd46, 0, 6.94, 4.36, 2.5, 2.5, .64, .78, 0, true);
  model.weakPoint = joint(barrel, 0, 7.74, 3.95);
  const petals = Array.from({ length: 8 }, (_, i) => {
    const pivot = joint(barrel, 0, 1, 0);
    pivot.rotation.y = Math.PI * i / 4;
    const rib = joint(pivot, 0, 0, 4.33);
    const h = i === 0 ? 2.61 : i === 1 || i === 7 ? 7.4 : 10 + i % 2;
    box(rib, slate, 0, h / 2, .38, 3.7, h, 2.24);
    box(rib, glass, 0, h * .46, 1.19, 2.9, h * .87, 1.41);
    box(rib, rust, 0, h - 1, .79, 3.98, 2.55, 2.59);
    box(rib, rind, 0, h, .8, 3.96, .53, 2.75);
    box(rib, fire, 0, h * .51, 2, .55, h * .49, .4, 0, 0, true);
    if (i > 1 && i < 7) box(rib, heat, 0, h + .11, -.43, 2.67, .64, 1.02, 0, 0, true);
    return rib;
  });
  const payload = joint(barrel, 0, 9.6, 0);
  box(payload, fire, 0, 0, 0, 5, 5, 5, .78, .48, true);
  box(payload, heat, 0, 0, 0, 4.42, 5, 5.34, -.22, -.33, true);
  const legs = sides.map(s => {
    box(body, pit, s * 1.7, 4.77, 8.25, 1.35, 1.15, 1.2);
    box(body, glass, s * 5.2, 4.48, 5.83, 4.45, 4.7, 4.2, s * .41);
    box(body, heat, s * 5.25, 4.66, 7.93, 3.27, 1.86, .78, s * .38, 0, true);
    box(body, pit, s * 5.27, 4.7, 8.44, .71, 1.78, .44);
    box(body, rind, s * 5.4, 5.98, 7.51, 5.2, 1.22, 1.92, s * .41);
    box(body, shade, s * 6.61, 2.1, 7.7, 1.42, 4.7, 1.62, -s * .25);
    for (let i = 0; i < 4; i++) {
      box(body, slate, s * 6.2, 4.5, 2.5 - i * 3.22, 3.61, 6.6, 3, -s * .47, -.48);
      box(body, fire, s * 8.07, 4.62, 2.5 - i * 3.22, .86, 3.66, 1.16, -s * .47, -.48, true);
    }
    const hip = joint(body, s * 6, -1.65, -4.56);
    box(hip, hide, s * 1.6, -.25, 1, 6.5, 8, 8, s * .25, -.57);
    box(hip, rust, s * 3.12, .74, 1, 4.66, 7.92, 6.8, s * .41, -.54);
    box(hip, pit, s * 2.12, -4.24, -.23, 4.76, 4.52, 10.2, 0, -.36);
    box(hip, hide, s * 2.35, -6, -2.52, 5.22, 2.76, 9.3);
    const arm = joint(body, s * 6, -.8, 4.22);
    box(arm, hide, s * 2, -3.1, .44, 3.61, 8.93, 4.2, s * .37);
    box(arm, glass, s * 3.25, -6.95, 1.73, 4.2, 2.6, 5);
    for (let i = -1; i <= 1; i++)
      box(arm, shade, s * 3.21 + i * 1.42, -7.3, 4.8, 1.12, 1.47, 3.34, 0, .21);
    return { arm, hip, s };
  });
  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    const hop = Math.max(0, Math.sin(stride * .72)) * run;
    body.position.y = 9 + .32 * breathe + hop * 2.9 - 1.7 * load + strike * .8 - stun * 2.5;
    body.rotation.x = -.11 * hop - .12 * strike - .17 * flinch + .19 * stun;
    body.rotation.z = .27 * flinch;
    barrel.rotation.x = .1 + .04 * breathe + .46 * load - .31 * strike + .23 * stun;
    barrel.position.y = 5 + load * 2.1 - strike * 2.6;
    payload.scale.setScalar(.18 + .07 * breathe + load * .96);
    payload.rotation.y = t * 3.76;
    payload.position.y = 9.6 + load * 3.5;
    gullet.scale.setScalar(1 + .06 * breathe + load * .22 - strike * .25);
    for (const rib of petals) rib.rotation.x = .09 + .26 * load + .32 * strike;
    for (const { arm, hip, s } of legs) {
      arm.rotation.x = s * run * .53 * Math.cos(stride) - .52 * hop - .59 * strike;
      arm.rotation.z = s * (.34 * load + .47 * stun);
      hip.rotation.x = .4 * hop - .46 * load + .32 * stun;
    }
  };
};
