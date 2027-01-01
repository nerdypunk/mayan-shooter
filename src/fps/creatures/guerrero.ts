import { bone, bronze, glass, joint, pit, raw, shade, sides, twitch, type Sculpt } from "./rig";

const quilt = 0x2d2422, stain = 0x1f1514, hide = 0x1f1210, thread = 0x55402c, wood = 0x2b1a12, ember = 0xb8320c;
const THIGH = 9, SHIN = 8.6, SOLE = 1.5;

/** Shoulder x, y, z, elbow, wrist x, wrist z, chest pitch, yaw, roll. */
type Arm = [number, number, number, number, number, number, number, number, number];
const GUARD: Arm = [-.62, 0, -.34, -1.25, .62, -.15, .3, -.34, .04];
const RUN: Arm = [.55, 0, -.42, -.75, .42, -.35, .56, -.12, 0];
/** Cocked, then cut: down across the body, and back up from the other side. */
const COCKED: Arm[] = [
  [-2.72, 0, -.5, -1.05, -.12, -.1, -.06, -.72, -.16],
  [-1.25, 0, .98, -1.5, .5, .5, .24, .92, .18],
];
const CUT: Arm[] = [
  [-.78, 0, .72, -.12, 1.15, .3, .62, .78, .2],
  [-1.5, 0, -1.05, -.1, 1.05, -.55, .36, -.86, -.16],
];
const AIR: Arm = [-1.5, 0, -1.1, -1, .3, -.3, .42, -.3, 0];
const LIMP: Arm = [.12, 0, -.2, -.24, 1.1, 0, .78, .1, .16];

const ease = (x: number) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);

export const guerrero: Sculpt = model => {
  const box = model.box.bind(model);
  /** A piece whose long side goes from one point to the other. */
  const span = (part: Parameters<typeof box>[0], color: number, a: number[], b: number[], w: number, d = w) => {
    const [x, y, z] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len = Math.hypot(x, y, z);
    box(part, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, len + Math.min(w, d) * .45, d,
      Math.asin(-x / len), Math.atan2(z, y));
  };

  const hips = joint(model.root, 0, 17, 0);
  box(hips, shade, 0, .9, -1.5, 2.3, 3, 1.5, 0, .2);
  box(hips, pit, 0, .8, -.7, 1.1, 1.5, .5);
  for (const s of sides) {
    box(hips, bone, s * 2.3, 1.9, -.9, 2.7, 3.1, .8, s * .5, .35);
    box(hips, shade, s * 3.3, 2.5, .2, .9, 2.2, 2.7, s * .25, .2);
    span(hips, bone, [s * 2.9, .2, .5], [s * .5, -1.5, 1.5], .95);
    span(hips, shade, [s * 2, -.6, -.6], [s * 1, -2.1, .8], .8);
  }
  box(hips, hide, .2, 2.9, .2, 7.2, 1.1, 4.9, .05);
  box(hips, thread, -.3, 3.2, .2, 7.5, .42, 5.2, -.06);
  box(hips, bone, 1.2, 2.7, 2.9, 1.1, 1.4, .8, .2);
  const rags = [[-.9, 2.5, 7.4, 2.1], [.9, 2.35, 5.2, 1.7], [-.5, -2.5, 8.1, 2.6], [1.7, -2.3, 5.6, 1.9], [-3.6, .3, 4.7, 1.8]].map(([x, z, len, w], i) => {
    const rag = joint(hips, x, 2.6, z);
    box(rag, i % 2 ? quilt : stain, 0, -len * .3, 0, w, len * .6, .36, .03);
    box(rag, i % 2 ? stain : hide, .2, -len * .74, .1, w * .74, len * .46, .3, -.07, .06);
    box(rag, hide, -w * .22, -len * .98, .1, w * .24, len * .3, .22, .1);
    return rag;
  });

  const chest = joint(hips, 0, 2, -1);
  for (let i = 0; i < 9; i++) {
    const y = i * 1.52 + .5, z = -.25 - Math.sin(i / 8 * Math.PI) * 1.25;
    box(chest, i % 2 ? shade : bone, 0, y, z, 1.75, 1.12, 1.5);
    box(chest, shade, 0, y - .1, z - 1.2, .5, .85, 1.3, 0, .55);
    if (i < 4) span(chest, shade, [-1.7, y, z - .2], [1.7, y, z - .2], .42, .5);
  }
  span(chest, hide, [.7, .6, .4], [1.1, 5.4, .3], .5);
  span(chest, hide, [-.8, .2, .2], [-.5, 4.9, .6], .38);
  // Ribs: back, side and front of each, with nothing between them.
  const width = [2.9, 3.9, 4.5, 4.75, 4.6, 4.1, 3.4];
  for (const s of sides) for (let i = 0; i < 7; i++) {
    const y = 12.6 - i * 1.34, w = width[i], back = -1.5 - Math.sin((8 - i) / 8 * Math.PI) * .6;
    const color = (i + (s > 0 ? 1 : 0)) % 3 ? bone : shade;
    const snapped = s > 0 && i === 3;
    span(chest, shade, [s * .7, y, back], [s * w * .74, y - .3, back - .7], .5, .6);
    span(chest, color, [s * w * .74, y - .3, back - .7], [s * w, y - 1.25, .2], .5, .62);
    if (snapped) continue;
    span(chest, color, [s * w, y - 1.25, .2], [s * w * .82, y - 2.3, 2.5], .5, .62);
    if (i < 5) span(chest, shade, [s * w * .82, y - 2.3, 2.5], [s * .75, y - 1.9 + i * .12, 3.5 - i * .06], .46, .58);
  }
  span(chest, bone, [0, 11.9, 3.1], [0, 6, 3.7], 1.35, .6);
  span(chest, hide, [-3.1, 9.3, 2.9], [-.6, 7.2, 3.7], .42, .3);
  span(chest, hide, [3.5, 7.2, 1.9], [2.2, 3.4, 2.2], .5, .22);
  for (const s of sides) {
    span(chest, bone, [s * .7, 12.6, 3.1], [s * 4.8, 13.5, .4], .68);
    box(chest, shade, s * 3.2, 10.6, -2.8, 3.1, 4.3, .5, s * .24, .1);
    span(chest, bone, [s * 1.9, 12, -3.2], [s * 5, 13.3, -1.2], .6);
  }

  // What is left of the quilted cotton: one shoulder, one side, and a back panel hanging from its cords.
  for (let i = 0; i < 5; i++) {
    const y = 11.6 - i * 2.05;
    box(chest, i % 2 ? stain : quilt, -3.55 - (i > 2 ? .3 : 0), y, 3.15 - i * .1, 2.9 - (i === 4 ? 1.1 : 0), 1.85, 1, .1 + i * .03, .05);
    if (i) box(chest, i % 2 ? quilt : stain, -5.05, y - .2, .5, .95, 1.8, 4.7 - (i === 3 ? 1.6 : 0), -.05);
    box(chest, i % 2 ? quilt : stain, -3.3 + (i % 2) * .25, y, -3.7, 3 - i * .2, 1.85, .95, .04 * (i - 2));
    box(chest, thread, -3.5, y - 1.02, 3.55 - i * .1, 2.7, .2, .5, .1 + i * .03);
  }
  box(chest, quilt, -3.7, 13.9, .1, 3.6, 1.1, 5.6, -.14);
  box(chest, stain, -5.6, 13.1, 0, 2.3, 1.1, 5, .62);
  box(chest, hide, -6.6, 11.6, .1, 1, 2.6, 4.1, -.12);
  span(chest, thread, [-2.2, 13.9, 2.7], [3.9, 6, 2.9], .42, .3);
  span(chest, thread, [3.9, 6, 2.9], [3.6, 6.2, -3], .36, .3);

  const neck = joint(chest, 0, 13.3, .1);
  for (let i = 0; i < 3; i++) box(neck, i % 2 ? shade : bone, 0, .6 + i * 1.05, .1 + i * .42, 1.5, .84, 1.4, 0, .35);
  span(neck, hide, [-1.5, -.8, 1.9], [-.9, 3.2, 1.7], .42);
  span(neck, hide, [1.2, -.6, .6], [1.1, 3, 1.3], .36);

  const head = joint(neck, 0, 3.5, 1.3);
  model.weakPoint = joint(head, 0, 1.7, 1.5);
  // The man: brow, sockets, cheekbones, a nose that is only a hole, and teeth with gaps.
  box(head, shade, 0, 2.1, -.9, 4.3, 3.9, 4.2);
  box(head, bone, 0, 3.15, 1.65, 4, 1, 1, 0, -.12);
  box(head, pit, 0, 1.75, .9, 3.5, 2, 1.3);
  box(head, bone, 0, 1.75, 2, .6, 1.5, .6, 0, -.2);
  box(head, pit, 0, .5, 2.02, 1, 1.25, .5);
  box(head, shade, 0, -.5, 1.75, 2.5, .9, 1.25);
  const jaw = joint(head, 0, -.3, -.3);
  box(jaw, bone, 0, -2.5, 2.3, 1.9, 1, .75);
  box(jaw, pit, 0, -1.6, 1, 1.9, .4, 1.9);
  for (const s of sides) {
    box(head, pit, s * 1.08, 1.72, 1.62, 1.5, 1.5, .7, s * .2);
    box(head, ember, s * 1.02, 1.62, 1.98, .56, .27, .3, s * .3, 0, true);
    box(head, bone, s * 1.18, 2.75, 2.1, 1.8, .55, .75, -s * .26);
    box(head, bone, s * 2.05, 1.7, 1.15, .5, 2, .8, s * .1);
    box(head, bone, s * 1.5, .6, 1.95, 1.35, .75, .8, s * .42);
    span(head, bone, [s * 1.9, .85, 1.7], [s * 2.45, 1.05, -.9], .55, .62);
    box(head, shade, s * .98, .1, 1.95, .7, 1.2, .8, s * .12);
    span(jaw, shade, [s * 2.05, .7, -.3], [s * 1.9, -1.8, .1], .55, 1.1);
    span(jaw, bone, [s * 1.9, -1.8, .1], [s * .8, -2.4, 2.4], .65, .8);
    for (let i = 0; i < 3; i++) {
      if (s < 0 || i !== 1) box(head, bone, s * (.24 + i * .44), -1.2, 2.34 - i * .24, .34, .85, .36);
      if (s > 0 || i !== 2) box(jaw, bone, s * (.24 + i * .42), -1.75, 2.5 - i * .3, .32, .75, .34);
    }
  }
  // The jaguar: its skull swallows his down to the brow, fangs at both cheeks.
  const cat = joint(head, 0, 3.6, -.1);
  cat.rotation.x = -.2;
  box(cat, bone, 0, 1.5, -1.6, 4.3, 1.9, 3.6, 0, .18);
  box(cat, shade, 0, 2.35, -2.4, .55, .8, 3, 0, .34);
  box(cat, bone, 0, 1.3, .8, 4.3, 1.9, 2.5, 0, .22);
  box(cat, shade, 0, 1.15, 3.1, 1.9, 1, 3.4, 0, .24);
  box(cat, bone, 0, .35, 4, 2.9, .95, 2.9, 0, .12);
  box(cat, pit, 0, .95, 5.3, 1.25, .95, .5);
  box(cat, bone, 0, 1.5, 4.5, .7, .4, 1.9, 0, .26);
  box(cat, hide, 0, .4, -3.8, 4.8, 3.4, .7, 0, -.14);
  for (const s of sides) {
    box(cat, pit, s * 1.5, 1.25, 1.95, 1.15, .95, .8, s * .3, .2);
    span(cat, bone, [s * .9, 1.75, 2.35], [s * 2.25, 2.1, 1.6], .5, .6);
    span(cat, bone, [s * 1.45, .2, 2.9], [s * 3.1, .1, 1], .7, .8);
    span(cat, shade, [s * 3.1, .1, 1], [s * 2.5, .5, -2], .6, .85);
    span(cat, bone, [s * 1.3, .1, 4.9], [s * 1.5, -1.9, 5.2], .82, .86);
    span(cat, bone, [s * 1.5, -1.9, 5.2], [s * 1.42, s > 0 ? -2.7 : -3.9, 4.6], .48, .52);
    for (let i = 0; i < 3; i++) box(cat, i === 1 ? shade : bone, s * (1.45 + i * .22), -.55, 3.7 - i * .95, .46, .95 - i * .1, .75);
    for (let i = 0; i < 2; i++) box(cat, shade, s * (.28 + i * .42), -.4, 5.2, .34, .7, .4);
    span(cat, hide, [s * 2, 1.9, -1.9], [s * 3, s > 0 ? 3.7 : 2.9, -2.7], 1.3, .28);
    span(cat, hide, [s * 2.3, .6, -2.6], [s * 2.7, s > 0 ? -5.4 : -3.2, -2.9], 1.7, .4);
  }
  const mane = [-1.7, -.5, .7, 1.7].map((x, i) => {
    const lock = joint(cat, x, -.6, -3.7);
    box(lock, i % 2 ? hide : pit, 0, -2.6, 0, .85, 5.6 - i % 3, .5, x * .03);
    return lock;
  });

  function bones(part: Parameters<typeof box>[0], len: number, s: number, girth: number) {
    span(part, bone, [s * .25, -.5, 0], [s * .25, -len + .4, 0], girth * .82, girth * .9);
    box(part, shade, s * .2, -len + .35, 0, girth * 1.55, 1, girth * 1.4);
  }
  const arms = sides.map(s => {
    const arm = joint(chest, s * 5.3, 13.1, -.5);
    box(arm, shade, 0, 0, 0, 1.6, 1.6, 1.6);
    bones(arm, 7.2, 0, 1.12);
    span(arm, hide, [s * .2, .2, .7], [0, -4.6, .75], .6, .42);
    const fore = joint(arm, 0, -7.3, 0);
    box(fore, bone, 0, .1, -.5, 1, 1.5, .9);
    span(fore, bone, [s * .5, -.2, 0], [s * .55, -6.2, .2], .62, .7);
    span(fore, shade, [-s * .5, -.2, -.1], [-s * .42, -6.2, .1], .5, .58);
    for (let i = 0; i < 3; i++) box(fore, i % 2 ? hide : thread, 0, -3.5 - i * .85, .05, 1.9, .66, 1.5, s * (.1 - i * .09));
    span(fore, hide, [s * .6, -4, -.7], [s * .8, -7.6 + (s > 0 ? 0 : 1), -1], .5, .22);
    const hand = joint(fore, 0, -6.7, .1);
    box(hand, shade, 0, -.6, 0, 1.55, 1.2, .75);
    return { s, arm, fore, hand };
  });
  const [right, left] = arms;
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * .5;
    span(left.hand, bone, [x, -1.1, .1], [x * 1.5, -2.6, .7], .38);
    span(left.hand, shade, [x * 1.5, -2.6, .7], [x * 1.6, -3.9, 1.8], .28);
    span(right.hand, bone, [-.7 + i * .02, -1.3, x * 1.1 + .1], [.75, -1.9, x * 1.1 + .2], .4);
  }
  span(left.hand, bone, [-.8, -.6, .3], [-1.2, -1.7, 1.5], .36);

  const sword = joint(right.hand, 0, -1.55, .2);
  box(sword, wood, 0, 0, 1.4, .95, .95, 9);
  box(sword, hide, 0, 0, .2, 1.15, 1.15, 3.6);
  box(sword, thread, 0, 0, -2.6, 1.35, 1.35, .9);
  box(sword, thread, 0, 0, 2.5, 1.25, 1.25, .5);
  box(sword, wood, 0, 0, 11.6, .75, 2.1, 14);
  box(sword, 0x3a2418, 0, .1, 9.4, .95, 1.1, 8.6);
  box(sword, hide, 0, 0, 6.9, 1.02, 2.3, .7);
  box(sword, hide, 0, 0, 13.4, 1.02, 2.3, .6, .1);
  for (const s of sides) for (let i = 0; i < 7; i++) {
    if (s > 0 && i === 4) continue;
    const reach = [1, 1.35, 1.1, 1.45, .8, 1.25, .95][s > 0 ? i : 6 - i];
    box(sword, i === 2 && s < 0 ? raw : glass, 0, s * (1 + reach * .42), 5.5 + i * 1.95, .3, reach, 1.98, 0, s * (i % 2 ? .13 : -.17));
    box(sword, 0x4c4650, 0, s * (.98 + reach * .9), 5.6 + i * 1.95, .2, .3, 1.3, 0, s * (i % 2 ? .1 : -.14));
  }
  box(sword, glass, 0, .2, 18.9, .34, 1.9, 1.5, 0, .5);
  box(sword, bronze, 0, 0, 17.9, .9, 2, .6);

  const legs = sides.map(s => {
    const leg = joint(hips, s * 2.7, 0, 0);
    box(leg, bone, -s * .1, .1, 0, 1.5, 1.5, 1.5);
    span(leg, bone, [s * .7, -.5, 0], [0, -THIGH + .6, .1], 1.15, 1.25);
    box(leg, shade, 0, -THIGH + .3, .1, 2.2, 1.3, 1.9);
    span(leg, hide, [s * 1, -.8, -.7], [s * .5, -6.4, -.9], .8, .5);
    if (s < 0) for (let i = 0; i < 2; i++) box(leg, i ? stain : quilt, s * .5, -1.9 - i * 1.9, .3, 2.5, 1.8, 2.4, .08);
    const shin = joint(leg, 0, -THIGH, 0);
    box(shin, bone, 0, .2, 1.15, 1.25, 1.35, .7);
    span(shin, bone, [-s * .25, -.5, .2], [-s * .1, -SHIN + .4, 0], 1, 1.15);
    span(shin, shade, [s * .85, -.7, -.35], [s * .7, -SHIN + .3, -.2], .48);
    for (let i = 0; i < 3; i++) box(shin, i % 2 ? thread : hide, s * .15, -5 - i * .95, 0, 2, .6, 1.75, s * (.08 - i * .07));
    span(shin, hide, [s * .2, -1, -1], [0, -6.6, -.9], .6, .34);
    const foot = joint(shin, 0, -SHIN, 0);
    box(foot, shade, 0, -.35, -.5, 1.4, 1.5, 2.3, 0, -.15);
    for (let i = -1; i <= 1; i++) {
      span(foot, i ? bone : shade, [i * .4, -.4, .4], [i * .68, -1.05, 2.9], .5, .55);
      span(foot, shade, [i * .68, -1.05, 2.9], [i * .8, -1.2, 4], .4, .42);
    }
    box(foot, hide, 0, -1.3, .9, 2, .32, 4.7);
    return { s, leg, shin, foot };
  });

  const pose: number[] = [...GUARD];
  const toward = (to: Arm, k: number) => { for (let i = 0; i < pose.length; i++) pose[i] += (to[i] - pose[i]) * k; };

  return ({ t, stride, run, breathe, load, strike, flinch, stun, move = 0 }) => {
    const second = move === 1 ? 1 : 0;
    const air = move === 3 ? ease(t * 9) * (1 - stun) : 0;
    const shake = twitch(t);
    for (let i = 0; i < pose.length; i++) pose[i] = GUARD[i];
    toward(RUN, run);
    toward(AIR, air);
    toward(COCKED[second], load);
    toward(CUT[second], strike);
    toward(LIMP, stun);

    const { arm, fore, hand } = right;
    arm.rotation.set(pose[0] + .05 * breathe + run * .16 * Math.sin(stride), 0, pose[2]);
    fore.rotation.x = pose[3];
    hand.rotation.set(pose[4], 0, pose[5] + .08 * shake);
    const sway = Math.sin(stride + Math.PI / 2);
    left.arm.rotation.set(-.55 + run * (.75 * sway + .2) - 1.05 * load + 1.35 * strike - air * .5 + .5 * stun, 0,
      .34 + .3 * load + .5 * strike + air * .8 - .2 * stun);
    left.fore.rotation.x = -1.15 - .3 * run + .75 * strike + .9 * stun;
    left.hand.rotation.x = -.3 + .2 * shake + .5 * load;

    chest.rotation.set(pose[6] + .03 * breathe - .4 * flinch, pose[7] + .12 * run * sway, pose[8] + .05 * run * Math.sin(stride) + .2 * flinch);
    neck.rotation.set(.16 - pose[6] * .55 + .3 * stun, -pose[7] * .5, 0);
    head.rotation.set(-pose[6] * .3 - .1 + .04 * breathe - .3 * strike + .3 * stun, -pose[7] * .42 + .2 * shake, .1 * Math.sin(t * 1.3) + .2 * shake + .4 * flinch);
    jaw.rotation.x = .16 + .05 * breathe + .42 * load + .55 * strike + .3 * stun + .1 * shake;

    // Hips as high as the longest leg allows, so a foot is always on the ground.
    let reach = 0;
    for (const { s, leg, shin, foot } of legs) {
      const step = stride + (s > 0 ? 0 : Math.PI);
      const front = s > 0 ? 1 : 0;
      let thigh = front ? -.72 : .1, knee = front ? .98 : .62;
      thigh += (-.38 + .88 * Math.sin(step) - thigh) * run;
      knee += (.38 + 1.15 * Math.max(0, Math.cos(step)) - knee) * run;
      thigh += load * (front ? -.3 : -.05) + strike * (front ? -.5 : .55) - air * (front ? .5 : .25) - stun * .2;
      knee += load * (front ? .45 : .5) + strike * (front ? .1 : -.2) + air * (front ? .5 : 1.1) + stun * .55;
      leg.rotation.set(thigh, 0, s * (.13 + .08 * load));
      shin.rotation.x = knee;
      const lift = run * Math.max(0, Math.cos(step));
      foot.rotation.x = -(thigh + knee) + .5 * lift + (front ? 0 : .18 * (1 - run));
      reach = Math.max(reach, THIGH * Math.cos(thigh) + SHIN * Math.cos(thigh + knee) + SOLE);
    }
    hips.position.y = reach + run * .7 * Math.abs(Math.cos(stride)) + air * 2;
    hips.position.z = strike * 2.4 - load * 1.6 - flinch * 1.6;
    hips.rotation.y = pose[7] * .25;
    rags.forEach((rag, i) => {
      rag.rotation.x = (i === 2 || i === 3 ? .1 : -.08) + run * (.5 + .2 * Math.sin(stride * 2 + i)) + .07 * Math.sin(t * 2.3 + i) + strike * .5 - load * .2;
      rag.rotation.z = .07 * Math.sin(t * 1.7 + i * 2) + strike * .2;
    });
    mane.forEach((lock, i) => {
      lock.rotation.x = .2 + run * (.5 + .14 * Math.sin(stride * 2 + i)) + .06 * Math.sin(t * 2.1 + i) + .5 * strike;
    });
  };
};
