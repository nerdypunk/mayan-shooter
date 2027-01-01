import { bone, glass, joint, muscle, pit, raw, shade, sides, twitch, type Sculpt } from "./rig";
import { sinew, type Spot } from "./sinew";

// The death bat of the House of Bats: leaf-nosed, quilled, a collar of eyes, and a head it has already taken.
export const flyer: Sculpt = model => {
  const box = model.box.bind(model);
  const { strut, bend } = sinew(model);
  const fur = glass, hide = 0x33232a, web = 0x3a161d, dusk = 0x2b1219, vein = 0x52161d, ember = 0x8f1d22;
  const body = joint(model.root, 0, 7, 0);

  box(body, pit, 0, .2, -1, 3.2, 4.6, 2.9, 0, .2);
  strut(body, fur, [0, 2.6, -1.8], [0, -4.6, -2.7], 3, 2.2);
  strut(body, hide, [0, 2, .9], [0, -.6, .7], 3.6, 1.1);
  strut(body, vein, [0, -1.8, -.6], [0, -4.6, -2], 2, 1.5);
  strut(body, shade, [0, 2.2, 1.4], [0, -2, .9], .8, .7);
  box(body, fur, 0, -4.7, -2.3, 3, 1.8, 2.2, 0, .2);
  for (let i = 0; i < 5; i++) box(body, i % 2 ? shade : bone, 0, 2.3 - i * 1.5, -3.1 - i * .16, .9, .9, .8, 0, .2);

  // Snout, leaf and ears; the face sits where the shots that hurt most land.
  const head = joint(body, 0, 1.1, 2);
  model.weakPoint = joint(head, 0, -.35, 1.9);
  box(head, pit, 0, .3, .6, 3.5, 3.2, 3.8);
  box(head, fur, 0, 1.1, -.9, 4.3, 3.4, 2.6, 0, -.15);
  box(head, bone, 0, 2.1, .9, 3.1, 1.5, 2.6, 0, .4);
  box(head, bone, 0, .5, 2.7, 1.5, 1.7, 2, 0, .3);
  box(head, shade, 0, -.35, 2.7, 2.1, .7, 2.1, 0, .1);
  // The nose leaf, a spear blade of wet gristle.
  strut(head, vein, [0, .5, 3.8], [0, 2, 3.8], 1.5, .32);
  strut(head, vein, [0, 1.7, 3.8], [.1, 3.3, 3.4], 1, .28);
  strut(head, vein, [.1, 3.1, 3.5], [.3, 4.6, 2.8], .48, .22);
  strut(head, raw, [0, .7, 4], [.1, 3.2, 3.6], .22, .2);
  const jaw = joint(head, 0, -1.3, .3);
  box(jaw, fur, 0, -.3, 1.3, 2.4, .8, 3, 0, .1);
  strut(jaw, raw, [0, .25, .4], [.2, .2, 3.6], 1.1, .35);
  model.leak(jaw, .4, -.8, 2.8, 5);
  for (const s of sides) {
    box(head, vein, s * .6, .3, 3.8, .8, .7, .4, s * .6);
    box(head, pit, s * .42, .25, 4, .3, .45, .2, -s * .5);
    // Slanted brows over deep holes.
    strut(head, bone, [s * .5, 1.35, 3], [s * 2.3, 2.5, 1.5], .75, 1);
    box(head, pit, s * 1.35, 1, 2.1, 1.3, 1.15, .9, s * .5);
    box(head, ember, s * 1.25, .95, 2.52, .62, .32, .3, s * .6, 0, true);
    strut(head, shade, [s * .9, -.1, 3], [s * 2.1, .1, .8], .55, .7);
    strut(head, vein, [s * 1.9, 1.4, .6], [s * 1.7, -1.4, 1], .8, 1.3);
    // Each ear is a blade of cartilage; one has been bitten through.
    strut(head, hide, [s * 1.3, 1.9, -.4], [s * 2.6, 4.6, -.9], 2.3, .4);
    strut(head, pit, [s * 1.4, 2.3, -.1], [s * 2.5, 4.5, -.6], 1.3, .25);
    strut(head, fur, [s * 2, 1.8, -.7], [s * 3.4, 4.5, -1.1], .5, .6);
    if (s > 0) {
      strut(head, hide, [2.5, 4.3, -.85], [3.2, 6.2, -1.3], 1.55, .34);
      strut(head, hide, [3.1, 5.9, -1.2], [3.5, 7.4, -1.7], .9, .28);
      strut(head, fur, [3.5, 7.1, -1.6], [3.5, 8.6, -2.2], .42, .24);
    } else {
      strut(head, hide, [-3, 4.3, -.9], [-3.8, 6, -1.3], .8, .3);
      strut(head, vein, [-2.1, 4.3, -.8], [-2, 5.2, -.9], .5, .3);
    }
    strut(head, shade, [s * 1.3, -.4, 2.9], [s * 1.8, -.7, .6], .7, .8);
    bend(head, bone, [s * .85, -.5, 3.3], [s * 1.1, -1.9, 3.9], [s * .7, -3.2, 3.2], .6, .28, 3);
    for (let i = 0; i < 3; i++) {
      strut(head, bone, [s * (1.2 + i * .1), -.7, 2.7 - i * .6], [s * (1.15 + i * .1), -1.7 + i * .15, 2.8 - i * .6], .32, .4);
      strut(jaw, bone, [s * (.95 + i * .08), -.1, 2.5 - i * .6], [s * (1 + i * .08), .85 - i * .15, 2.6 - i * .6], .3, .36);
    }
    bend(jaw, bone, [s * .7, -.1, 2.8], [s * .95, 1, 3.3], [s * .7, 1.7, 2.9], .46, .24, 2);
    strut(body, muscle, [s * 1, 1.9, -.6], [s * .8, .9, 1.9], 1.1, 1.3);
    for (let i = 0; i < 4; i++)
      bend(body, [shade, bone, shade], [s * .5, 1.6 - i * 1.2, -2.9], [s * (3.3 - i * .25), 1.6 - i * 1.2, -1.2], [s * .7, .4 - i * 1.1, 1 - i * .3], .5, .4, 3, 1.1);
  }
  for (const [x, y, z, r] of [[-2.2, .5, 1.4, 1.1], [-1.3, -.9, 1.9, 1.25], [.1, -1.5, 2, 1.1], [1.5, -.9, 1.8, 1.3], [2.3, .4, 1.3, 1]]) {
    box(body, shade, x, y, z, r, r, r, x * .3, .2);
    box(body, pit, x * 1.06, y - .05, z + r * .52, r * .42, r * .46, .2, x * .3);
    strut(body, raw, [x, y - .3, z - .2], [x * 1.1, y - 1.5, z - .1], .25);
  }

  const wings = sides.map(s => {
    // Black quills: flat at rest, raised before it dives.
    const quills = joint(body, s * 1.1, 1.6, -2.2);
    for (let i = 0; i < 7; i++) {
      const a = .25 + i * .32, l = 5.4 - Math.abs(i - 2) * .55;
      const x = s * Math.sin(a), y = Math.cos(a);
      const at = (k: number, back: number): Spot => [x * l * k, y * l * k - i * .35, back];
      strut(quills, i % 2 ? glass : fur, at(.1, 0), at(.55, -1.1), .6, .5);
      strut(quills, glass, at(.5, -1), at(.85, -2.3), .38, .34);
      strut(quills, i % 3 ? glass : shade, at(.8, -2.1), at(1.15, -3.7), .2, .2);
    }
    const arm = joint(body, s * 1.6, 1.9, -1.4);
    const wrist: Spot = [s * 7.4, 3.6, -.3], elbow: Spot = [s * 3.4, -.6, -1];
    box(arm, fur, s * .4, -.1, 0, 2, 2.4, 2.2, s * .5);
    strut(arm, hide, [0, .2, 0], elbow, 1.5, 1.5);
    strut(arm, muscle, [s * .3, .8, .3], [s * 3, -.1, -.5], .8, .8);
    strut(arm, fur, elbow, wrist, 1.15, 1.2);
    strut(arm, bone, [s * 3.2, -.7, -.6], [s * 7.1, 3.2, .1], .55, .55);
    for (let i = 0; i < 3; i++) strut(arm, glass, [s * (4.2 + i * 1.2), .4 + i * 1.2, -.6], [s * (3.2 + i * 1.3), 2.8 + i * 1.3, -1.9], .4, .6);
    const sheet = (part: typeof arm, a: Spot, b0: Spot, b1: Spot, n: number, width: number, torn: number) => {
      for (let i = 0; i < n; i++) {
        const u = (i + .5) / n, sag = 1 - .2 * Math.sin(Math.PI * u);
        const cut = (i * 7 + (s > 0 ? 3 : 0)) % 5 === torn ? .55 : sag;
        const to = (k: number) => a[k] + (b0[k] + (b1[k] - b0[k]) * u - a[k]) * cut;
        const end: Spot = [to(0), to(1), to(2) - .06 * i];
        const mid: Spot = [a[0] + (end[0] - a[0]) * .52, a[1] + (end[1] - a[1]) * .52, end[2] + .03];
        strut(part, i % 2 ? web : dusk, [a[0], a[1], end[2]], mid, width * .62, .2);
        strut(part, i % 2 ? web : dusk, [a[0] + (end[0] - a[0]) * .42, a[1] + (end[1] - a[1]) * .42, end[2]], end, width, .2);
        if (i % 2) strut(part, vein, [mid[0], mid[1], end[2] + .16], [a[0] + (end[0] - a[0]) * .95, a[1] + (end[1] - a[1]) * .95, end[2] + .16], .2, .14);
        if (i % 3 === 0) strut(part, vein, end, [end[0] + s * .25, end[1] - 1.5, end[2]], .3, .18);
      }
    };
    // Skin between the arm and the flank hangs from the forearm.
    for (let i = 0; i < 5; i++) {
      const u = i / 4, x = s * (1 + u * 6), top = u < .4 ? .1 - u * 1.8 : -.6 + (u - .4) * 7;
      const low = [-6.6, -5.4, -6.3, -2.6, -6.8][(i + (s > 0 ? 0 : 2)) % 5];
      strut(arm, i % 2 ? web : dusk, [x, top, -.8 - i * .06], [x * .92 + s * .3, low, -1.3 - i * .06], 1.9, .22);
      if (i % 2 === 0) strut(arm, vein, [x, top - .6, -.6], [x * .94 + s * .3, low + .6, -1.05], .28, .2);
    }
    const hand = joint(arm, ...wrist);
    box(hand, shade, 0, 0, 0, 1.2, 1.3, 1.2, s * .6);
    bend(hand, [shade, bone, bone], [0, .3, .2], [-s * .2, 2.6, .6], [s * 1.2, 3.5, 1.8], .85, .36, 3);
    const tips: Spot[] = [[s * 8.3, 1.8, -1.6], [s * 7.6, -5, -1.6], [s * 3.2, -9.6, -1.2], [-s * .9, -9.4, -.9]];
    tips.forEach((tip, i) => {
      if (i === 3) return;
      const knee: Spot = [tip[0] * .55 + s * .5, tip[1] * .48 + 1, tip[2] * .4];
      strut(hand, i === 1 ? bone : fur, [0, 0, 0], knee, .72 - i * .08, .75);
      box(hand, shade, ...knee, .85, .85, .85, s * .4);
      strut(hand, i === 1 ? shade : fur, knee, tip, .5, .55);
      strut(hand, bone, tip, [tip[0] * 1.1, tip[1] * 1.13 - .5, tip[2] + .5], .36, .4);
    });
    sheet(hand, [s * .3, .1, -.3], tips[0], tips[1], 4, 2.9, 2);
    sheet(hand, [s * .2, -.1, -.3], tips[1], tips[2], 3, 3, 3);
    sheet(hand, [0, -.2, -.3], tips[2], tips[3], 2, 2.9, 9);

    const leg = joint(body, s * 1.2, -4.9, -2);
    strut(leg, fur, [0, .4, 0], [s * .6, -2.1, 1.6], 1.3, 1.4);
    strut(leg, shade, [s * .6, -1.9, 1.5], [s * .5, -4, .2], .8, .95);
    box(leg, hide, s * .5, -4.1, .5, 1.1, .7, 1.2);
    for (let i = -1; i <= 1; i++) bend(leg, [shade, bone], [s * .5 + i * .4, -4.1, .8], [s * .5 + i * .8, -4, 2.2], [s * .5 + i * .65, -5.5, 2.1], .42, .25, 2);
    return { s, quills, arm, hand, leg };
  });

  // Carried by the hair in its left foot.
  const prize = joint(wings[0].leg, -.5, -5, 1);
  for (const x of [-.4, .1, .5]) strut(prize, pit, [x * .3, .3, 0], [x, -1.9, x * .4], .3, .3);
  strut(prize, pit, [0, .5, -.1], [0, -2.9, -.9], 1.25, .4);
  box(prize, shade, 0, -2.5, -.1, 2, 1.9, 2.3, .12);
  box(prize, bone, .05, -3.2, .6, 1.6, 1.5, 1.3, .1);
  for (const x of [-.42, .48]) box(prize, pit, x, -2.9, 1.15, .58, .55, .4, x);
  box(prize, pit, .05, -3.8, 1.05, .9, .5, .5, .1);
  strut(prize, raw, [0, -3.4, -.4], [.2, -5.3, -.6], .55, .5);

  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    const pace = t * 7.7 + run * stride * .12;
    const beat = Math.sin(pace), after = Math.sin(pace - 1.1);
    const calm = (1 - load) * (1 - strike) * (1 - stun);
    body.position.y = 7 + .4 * breathe - .8 * beat * calm + 1.6 * load - 1.2 * strike - 2.4 * stun;
    body.position.z = -1.6 * load + 2 * strike;
    body.rotation.x = .12 + .3 * run - .38 * load + .85 * strike + .3 * stun - .45 * flinch;
    body.rotation.z = .07 * Math.sin(t * 1.7) + .35 * flinch + .24 * stun + .12 * run * Math.sin(stride * .2);
    head.rotation.x = -body.rotation.x * .75 + .05 * beat * calm + .45 * stun;
    head.rotation.y = .2 * Math.sin(t * 2.1) * calm + .5 * twitch(t);
    head.rotation.z = .3 * twitch(t + .3) + .16 * Math.sin(t * 1.3);
    jaw.rotation.x = .3 + .08 * breathe + .45 * load + .6 * strike + .2 * twitch(t);
    prize.rotation.x = -.3 * run + .2 * Math.sin(t * 3.1) - .8 * strike - body.rotation.x * .6;
    prize.rotation.z = .22 * Math.sin(t * 2.4);
    prize.rotation.y = .5 * Math.sin(t * .8);
    for (const { s, quills, arm, hand, leg } of wings) {
      quills.rotation.x = -.5 + .75 * load + .3 * strike + .06 * twitch(t * 1.3);
      quills.scale.setScalar(1 + .3 * load);
      arm.rotation.z = s * (.1 + .42 * beat * calm + .5 * load + .25 * strike - .75 * stun);
      arm.rotation.y = s * (.16 + .12 * run - .22 * load + .75 * strike + .3 * stun);
      hand.rotation.z = s * (.04 + .36 * after * calm + .22 * load - .5 * strike - .5 * stun);
      hand.rotation.y = s * (.2 + .1 * after * calm - .3 * load + .7 * strike + .35 * stun);
      leg.rotation.x = .25 + .5 * run + .12 * Math.sin(t * 2 + s) - .5 * load - 1.15 * strike;
      leg.rotation.z = s * (.06 + .2 * strike);
    }
  };
};
