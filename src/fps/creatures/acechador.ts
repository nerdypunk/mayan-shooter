import { bone, glass, gold, joint, muscle, pit, raw, shade, sides, twitch, type Sculpt } from "./rig";
import { plant, sinew, type Spot } from "./sinew";

// The jaguar of the underworld's House of Jaguars: starved, half flayed, its own skull for a face.
export const acechador: Sculpt = model => {
  const box = model.box.bind(model);
  const { strut, bend } = sinew(model);
  const hide = 0x2c2228, pelt = glass, cord = 0x4a1a1e, ice = 0x17505f;
  const body = joint(model.root, 0, 14, 0);

  // Trunk: a deep chest hung from the spine, and almost nothing behind it.
  box(body, pit, 0, -.9, .6, 5.2, 6.2, 9.4, 0, -.12);
  box(body, cord, 0, -4.1, 2.4, 3.4, 1.7, 7.6, 0, -.2);
  strut(body, hide, [0, 1.9, 4.6], [0, 2.3, -5.4], 3.6, 2.6);
  strut(body, cord, [0, 1.1, -4.4], [0, 1.1, -10.2], 2.7, 2.1);
  strut(body, pelt, [0, -2.2, -3.6], [0, .2, -9.4], 2.9, .9);
  box(body, pelt, 0, 1.3, -9.9, 5, 3.4, 3.4, 0, .35);
  for (let i = 0; i < 11; i++) {
    const z = 4.2 - i * 1.42, y = 3.1 + .5 * Math.cos(i * .55) - (i > 8 ? .5 : 0);
    box(body, i % 3 ? shade : bone, 0, y, z, 1.25, 1.5, 1.05, 0, -.3);
    strut(body, shade, [0, y + .3, z], [0, y + 2, z - 1], .5, .8);
  }
  // Obsidian has grown through the back.
  for (const [x, z, h, lean] of [[.5, 2.4, 4.2, .9], [-.7, .6, 5.6, 1.5], [.4, -1.5, 4.6, 1.9], [-.3, -3.9, 3.1, 1.6], [.3, -6.6, 2.2, 1.2]]) {
    strut(body, glass, [x, 2.6, z], [x * 1.8, 2.8 + h * .5, z - lean * .5], .7, 1.9);
    strut(body, glass, [x * 1.7, 2.7 + h * .42, z - lean * .5], [x * 2.6, 2.8 + h * .85, z - lean * 1.1], .45, 1.2);
    strut(body, glass, [x * 2.5, 2.7 + h * .78, z - lean], [x * 3.3, 3.2 + h * 1.2, z - lean * 1.8], .24, .55);
  }
  for (const s of sides) {
    const open = s < 0;
    for (let i = 0; i < 6; i++) {
      const z = 4.3 - i * 1.55, out = 4.7 - Math.abs(i - 2) * .35;
      const from: Spot = [s * .6, 2.3, z], via: Spot = [s * (out + 2.1), 1.2, z - 1.1];
      if (open || i > 3) bend(body, [bone, bone, shade, shade], from, via, [s * (i === 3 && open ? 4.4 : 1.7), i === 3 && open ? -1.8 : -4.5 + i * .35, z + .5], .95, .62, i === 3 && open ? 3 : 4, .8);
      else {
        bend(body, [pelt, hide, cord], from, via, [s * 1.8, -4.5, z + .6], 1.9, 1.4, 3, .9);
        if (i === 1) strut(body, bone, [s * 4.2, .2, z + .5], [s * 3.9, -2.2, z + .9], .6, .7);
      }
      if (open && i < 5) strut(body, muscle, [s * 3.5, .9 - i * .1, z - .7], [s * 3.2, -2.4, z - .2], .5, .9);
    }
    strut(body, pelt, [s * 1.4, 2.2, -4.6], [s * 1.9, .4, -9.6], 1.1, 2.2);
    // Cords of the neck.
    strut(body, cord, [s * 1.6, 2, 2.6], [s * 1.5, 1.9, 6.1], 1.5, 2);
    strut(body, hide, [s * 2.1, 2.9, 1.8], [s * 1.1, 2.9, 5.9], 1.3, 1.5);
    strut(body, muscle, [s * 1.5, -3, 4.4], [s * .9, .1, 6.6], .9, 1);
  }
  // Skin that has come away and hangs from the open side.
  for (const [x, y, z, l] of [[-3.6, -2.5, 2.2, 3.4], [-3, -3.2, -.4, 4.6], [1.7, -3.9, -1.4, 3.1], [-1, -2.1, -5.6, 3], [.9, -1.6, -7.2, 2.1]])
    strut(body, z > 0 ? cord : pelt, [x, y, z], [x * .94, y - l, z - .8], .95, .28);
  box(body, ice, -1.9, -.9, 1.6, .5, 2.1, .7, .35, 0, true);

  // The skull.
  const head = joint(body, 0, 1, 5.2);
  model.weakPoint = joint(head, 0, .5, 2.05);
  box(head, pit, 0, .1, 1.7, 3.4, 2.9, 5.4);
  box(head, bone, 0, 1.75, -.2, 3.9, 2.3, 3.6, 0, -.12);
  box(head, bone, 0, 2.2, 2, 2.7, 1.3, 2.4, 0, .28);
  box(head, shade, 0, 1.6, -2.2, 3, 2.2, 1.8, 0, -.6);
  strut(head, shade, [0, 2.9, 2.2], [0, 3.6, -2.7], .5, 1);
  box(head, bone, 0, 1.45, 4, 1.45, 1.5, 3, 0, .36);
  box(head, bone, 0, .45, 6, 2.1, 1.5, 2.9, 0, .24);
  strut(head, pit, [-.3, 1.15, 7.3], [-.55, .1, 7.5], .62, .5);
  strut(head, pit, [.3, 1.15, 7.3], [.55, .1, 7.5], .62, .5);
  box(head, shade, 0, -.75, 6, 2.6, .8, 3, 0, .05);
  strut(head, pit, [-.5, 3.2, 2.4], [-1.5, 2.5, -.9], .22, .5);
  const jaw = joint(head, 0, -1.2, .2);
  for (const s of sides) {
    bend(head, [bone, shade, bone], [s * 1.5, -.3, 5.4], [s * 4.8, -.5, 3.4], [s * 2.3, .3, -1.2], .8, .7, 5, 1.3);
    // Heavy slanted brows: all that shows under them is a cold point.
    strut(head, bone, [s * .55, 1.75, 5], [s * 2.8, 2.9, 2.5], 1, 1.15);
    strut(head, shade, [s * 2.7, 2.8, 2.6], [s * 3.3, .3, 1.9], .55, .7);
    box(head, pit, s * 1.75, 1.1, 3.3, 1.9, 1.3, 1.7, s * .45, .2);
    box(head, ice, s * 1.6, 1.12, 4.25, .8, .34, .4, s * .5, 0, true);
    // The twisted cord the night sun wears between its eyes.
    bend(head, [gold, shade, gold], [s * 2.7, .1, 4.3], [s * 1.3, -.3, 5.6], [s * .25, 1.9, 5.3], .5, .5, 4);
    if (s > 0) bend(head, [shade, bone, bone], [s * 1.05, -.7, 6.7], [s * 1.5, -4, 7.8], [s * 1.1, -7.3, 5.8], 1.35, .55, 3, 1.25);
    if (s > 0) strut(head, bone, [1.12, -6.8, 6.1], [1, -8.5, 5], .3, .45);
    else strut(head, shade, [s * 1.05, -.8, 6.7], [s * 1.3, -3.6, 7.2], 1, .95);
    for (let i = 0; i < 3; i++) strut(head, bone, [s * 1.3, -.9, 5.3 - i * .95], [s * 1.35, -2.2 + i * .25, 5.2 - i * .95], .5, .7);
    strut(head, bone, [s * .4, -.8, 7.1], [s * .45, -1.7, 7.2], .4, .4);
    // What is left of the face.
    strut(head, muscle, [s * 2.7, 1.6, .6], [s * 2.5, -1.5, 1.7], 1.1, 1.7);
    strut(head, cord, [s * 2.4, .1, 3.4], [s * 2, -2.1, 2.2], .6, .7);
    if (s > 0) {
      strut(head, hide, [s * 1.1, 3.4, 2.7], [s * 2.5, 2.7, -1.2], 2, .6);
      strut(head, pelt, [1.7, 2.5, -.4], [3, 5.2, -1.3], 2.3, .6);
      strut(head, pelt, [2.9, 4.9, -1.2], [3.5, 6.9, -2], 1.2, .4);
      strut(head, cord, [1.9, 2.9, 0], [2.9, 5.2, -.9], 1.1, .3);
    } else {
      strut(head, pelt, [-1.7, 2.4, -.4], [-3, 4.7, -1.4], 2.1, .6);
      strut(head, cord, [-3.3, 4.2, -1.2], [-4, 5.4, -1.8], .7, .35);
    }
    bend(jaw, [shade, bone, bone], [s * 2.1, .7, .2], [s * 2.3, -1.4, 2.4], [s * .8, -1, 6.3], 1.15, 1, 4, 1.3);
    bend(jaw, bone, [s * .95, -.7, 6], [s * 1.5, 1, 6.9], [s * 1.2, 2.1, 6.3], .75, .34, 3);
    for (let i = 0; i < 2; i++) strut(jaw, bone, [s * 1.4, -.7, 4.7 - i], [s * 1.4, .5, 4.7 - i], .45, .6);
    strut(jaw, cord, [s * 1.3, -.9, 1], [s * .7, -2, -2], .7, .8);
  }
  box(jaw, shade, 0, -1.15, 6.1, 1.9, 1, 1.1);
  bend(jaw, [muscle, raw, raw], [0, -.6, 1.4], [.1, .2, 5], [.9, -1.4, 7.6], 1.3, .8, 4, .5);
  box(head, ice, 0, -.9, 1, 1, .8, .7, 0, 0, true);
  model.leak(jaw, .6, -1.6, 6.5, 8);

  const limbs = sides.map(s => {
    // Shoulder blades stand higher than the spine, as on any big cat about to jump.
    const shoulder = joint(body, s * 3.9, .6, 3.2);
    strut(shoulder, hide, [s * .2, .6, .2], [-s * .9, 5.4, -2.6], 1.6, 3.6);
    strut(shoulder, pelt, [s * .6, .8, .9], [-s * .1, 4.3, -.9], 1.1, 1.5);
    strut(shoulder, s < 0 ? bone : shade, [-s * .5, 3, -1.4], [-s * 1, 5.6, -2.7], .7, 2.5);
    strut(shoulder, s < 0 ? bone : shade, [-s * .9, 5.2, -2.7], [-s * 1.4, 7.1, -4], .55, 1.5);
    strut(shoulder, bone, [s * .7, 1.8, -.4], [-s * .4, 5.9, -2.9], .5, .6);
    box(shoulder, s < 0 ? muscle : hide, s * .7, -.1, .2, 2.5, 3.2, 3.4, s * .2, .4);
    strut(shoulder, hide, [s * .5, .6, .4], [s * 1.5, -4.9, -3.1], 2.4, 2.9);
    strut(shoulder, cord, [s * 1.2, .2, 1.3], [s * 1.9, -4.4, -1.9], 1, 1.3);
    strut(shoulder, pelt, [s * .6, 1, -1.7], [s * 1.5, -4.5, -4.2], 1.3, 1.5);
    const arm = joint(shoulder, s * 1.5, -5, -3.4);
    box(arm, shade, 0, .2, -.5, 1.7, 1.8, 1.9, 0, .5);
    strut(arm, hide, [0, .6, 0], [-s * .3, -4.7, 1.9], 2, 2.4);
    strut(arm, muscle, [s * .6, -.2, .5], [0, -5.4, 2.5], .9, 1.2);
    strut(arm, s < 0 ? bone : pelt, [-s * .2, -3.6, 1.3], [-s * .4, -7.7, 2.9], 1.15, 1.3);
    strut(arm, shade, [s * .5, -3.4, .8], [s * .1, -7.5, 2.5], .55, .6);
    for (let i = 0; i < 3; i++) {
      const y = .3 - i * 1.7, l = 3.9 - i * .9;
      strut(arm, glass, [s * .2, y, -.7 + i * .6], [s * .5, y + .3, -1 + i * .6 - l * .55], .45, 1.1 - i * .2);
      strut(arm, glass, [s * .5, y + .2, -.8 + i * .6 - l * .5], [s * .8, y + 1, -1 + i * .6 - l], .25, .5);
    }
    const paw = joint(arm, -s * .4, -7.9, 3);
    box(paw, pelt, 0, -.9, 1, 3.1, 1.6, 3.4, 0, .25);
    box(paw, cord, 0, -.3, .5, 2.1, 1.2, 2.3, 0, .5);
    for (let i = -1; i <= 1; i++) {
      strut(paw, i ? hide : pelt, [i * 1.1, -.5, 1.8], [i * 1.45, -1.3, 3.7], 1, 1.1);
      bend(paw, [shade, bone, bone], [i * 1.45, -.8, 3.4], [i * 1.7, -.3, 5.4], [i * 1.6, -2.1, 6.5], .72, .32, 3, 1.25);
    }
    bend(paw, [shade, bone], [-s * 1.5, -.5, 0], [-s * 2.5, -.6, 1.2], [-s * 2.3, -2, 2.2], .6, .34, 2);

    const hip = joint(body, s * 2.7, 1, -9.6);
    box(hip, hide, s * .3, -.5, .3, 2.3, 4, 4, s * .1, .5);
    strut(hip, hide, [s * .4, .2, -.3], [s * 1.2, -5.3, 3], 2.5, 3.5);
    strut(hip, s > 0 ? muscle : pelt, [s * 1.1, -.4, .9], [s * 1.7, -4.9, 3.4], 1.1, 1.9);
    strut(hip, pelt, [s * .5, -.2, -1.8], [s * 1.1, -4.9, 1], 1.5, 1.6);
    const shin = joint(hip, s * 1.2, -5.5, 3.2);
    box(shin, shade, 0, 0, .5, 1.5, 1.6, 1.4, 0, .4);
    strut(shin, hide, [0, .3, -.2], [0, -3.4, -4.2], 1.6, 2.1);
    strut(shin, s > 0 ? bone : cord, [s * .5, -.2, .3], [s * .2, -3.9, -4.1], .6, .7);
    strut(shin, cord, [0, -.9, -2.4], [0, -3.2, -5.2], .5, .6);
    const foot = joint(shin, 0, -3.9, -4.6);
    box(foot, shade, 0, .1, -.3, 1.2, 1.5, 1.3);
    strut(foot, pelt, [0, .3, 0], [0, -4.1, 1.1], 1.3, 1.5);
    strut(foot, shade, [s * .5, -.2, .4], [s * .4, -3.6, 1.5], .4, .5);
    box(foot, pelt, 0, -4.6, 2.1, 2.7, 1.2, 2.9, 0, .1);
    for (let i = -1; i <= 1; i++) bend(foot, [shade, bone], [i * .95, -4.5, 3.2], [i * 1.1, -4, 4.3], [i * 1.1, -5.2, 5], .62, .34, 2);
    return { s, shoulder, arm, paw, hip, shin, foot };
  });

  // A tail of bare vertebrae with a blade at the end.
  const tail = joint(body, 0, 2, -11);
  const whip = joint(tail, 0, 1.4, -7);
  const lash = joint(whip, 0, 4.8, -4.6);
  box(tail, pelt, 0, .1, -.6, 1.8, 1.8, 2.4, 0, .1);
  for (let i = 0; i < 5; i++) box(tail, i % 2 ? shade : bone, 0, .1 + i * i * .07, -1.6 - i * 1.25, 1.15 - i * .06, 1.3, 1, 0, .15 + i * .09);
  strut(tail, cord, [.2, -.4, -1], [0, 1.2, -7], .8, .8);
  for (let i = 0; i < 5; i++) box(whip, i % 2 ? shade : bone, 0, .3 + i * 1, -.3 - i * .95, .95, 1, .95, 0, .8);
  strut(whip, cord, [-.2, 0, .2], [0, 4.8, -4.5], .8, .7);
  strut(lash, shade, [0, -.3, .2], [0, 1.4, -.6], .9, 1);
  // A hooked blade, thinning to nothing.
  strut(lash, glass, [0, .6, -.7], [0, 3, -1], .6, 1.5);
  strut(lash, glass, [0, 2.6, -1], [0, 4.9, -.2], .45, 1.25);
  strut(lash, glass, [0, 4.4, -.5], [0, 6.3, 1.2], .32, .85);
  strut(lash, glass, [0, 6, .9], [0, 7, 2.8], .2, .45);

  const reachArm = [-5, -3.4] as const, reachFore = [-7.9, 3] as const;
  const reachThigh = [-5.5, 3.2] as const, reachShin = [-3.9, -4.6] as const;
  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    const gait = stride * .8;
    const still = 1 - run;
    body.position.y = 13 + .22 * breathe + run * Math.sin(gait * 2) * .6 - load * 2.9 + strike * 2 - 4.6 * stun;
    body.position.z = strike * 4 - load * 1.7 - flinch * 2 - run * .5;
    body.position.x = .25 * still * Math.sin(t * .9);
    body.rotation.x = .05 + .06 * run * Math.sin(gait) + .17 * load - .3 * strike - .2 * flinch + .16 * stun;
    body.rotation.z = .05 * run * Math.sin(gait) + .13 * stun + .12 * flinch;
    // The head stays level and low: it never stops looking at you.
    head.position.y = 1.9 + .3 * load - .2 * strike + 1.2 * stun;
    head.rotation.x = .12 - body.rotation.x * .8 + .05 * breathe - .12 * load - .1 * strike + stun * .6;
    head.rotation.z = .4 * flinch + .1 * Math.sin(t * 1.3) + .22 * twitch(t) - .28 * stun;
    head.rotation.y = .14 * still * Math.sin(t * 1.9) + .2 * twitch(t);
    jaw.rotation.x = .24 + .06 * breathe + load * .5 + strike * .72 + .18 * twitch(t) + .25 * stun;
    jaw.rotation.z = .07 + .06 * twitch(t + .4);
    tail.rotation.y = .34 * Math.sin(t * 1.9) * (1 - load) + .5 * twitch(t * .8);
    tail.rotation.x = -.12 + .25 * load - .25 * strike - .5 * stun;
    whip.rotation.y = .5 * Math.sin(t * 1.9 - .9);
    whip.rotation.x = .1 * Math.sin(t * 2.3) + .5 * load - .8 * strike + .2 * run;
    lash.rotation.x = .3 * Math.sin(t * 2.3 - 1) + .4 * load;
    const c = Math.cos(body.rotation.x), q = Math.sin(body.rotation.x);
    for (const { s, shoulder, arm, paw, hip, shin, foot } of limbs) {
      const rise = s > 0 ? .5 : -.5;
      shoulder.position.y = .6 + load * 1.3 + .5 * run * Math.sin(gait + s * .8) + .2 * rise * still;
      shoulder.rotation.z = s * (.17 + .14 * load - .2 * strike + .3 * stun);
      const fore = gait + s * .7, hind = gait + 2.6 + s * .45;
      let y = 2.1 + run * 3.4 * Math.max(0, Math.sin(fore)) + strike * (13 + rise * 3) - body.position.y;
      let z = 3.2 + rise * 2.6 * still + run * 5.4 * Math.cos(fore) + load * 1.5 + strike * 9 + stun * 3 - body.position.z;
      let turn = plant(shoulder, arm, reachArm, reachFore, y * c + z * q - shoulder.position.y, z * c - y * q - shoulder.position.z);
      paw.rotation.x = -turn - body.rotation.x + .7 * run * Math.max(0, Math.sin(fore - .6)) - 1 * strike;
      paw.rotation.z = -shoulder.rotation.z;
      hip.position.y = 1;
      y = 5.3 + run * 3 * Math.max(0, Math.sin(hind)) + strike * 2.5 - body.position.y;
      z = -11.4 - rise * 1.8 * still + run * (1 + 5 * Math.cos(hind)) + load * 2.6 - strike * 7 - body.position.z;
      turn = plant(hip, shin, reachThigh, reachShin, y * c + z * q - hip.position.y, z * c - y * q - hip.position.z);
      foot.rotation.x = -turn - body.rotation.x + run * (.15 + .6 * Math.max(0, Math.sin(hind - .6))) + strike * 1.1;
      hip.rotation.z = s * .22 * stun;
    }
  };
};
