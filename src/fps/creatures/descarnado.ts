import type { Object3D } from "three";
import { bone, joint, muscle, pit, raw, shade, sides, twitch, type Sculpt } from "./rig";

type Point = [number, number, number];
const THIGH = 9, SHIN = 8.3, ANKLE = 1.3;
/** Seconds of falling down, and of getting up again (RISE_TIME in enemies/descarnado.ts). */
const FALL = .42, RISE = .9;
const ease = (a: number, b: number, x: number) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** Three bodies, in turn, so a group is never the same one repeated. */
let made = 0;

export const descarnado: Sculpt = model => {
  const box = model.box.bind(model);
  const kind = made++ % 3;
  const [lordly, flayed] = [kind === 1, kind === 2];
  const hide = 0x331b14, sinew = 0x3d1a16, cotton = 0x54463a, rag = 0x33291f, jade = 0x1f5446, shell = 0x8a7565, hair = 0x0d090a;
  const ember = 0xb0330c, cinnabar = 0x4a0f0c, clotted = 0x230a0c;

  /** A bone from one point to another. `keep` = how long it lasts with damage and distance. */
  const strut = (part: Object3D, color: number, a: Point, b: Point, w: number, d = w, keep = 3.3) => {
    const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
    const length = Math.hypot(x, y, z);
    box(part, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, length, d,
      Math.asin(Math.max(-1, Math.min(1, -x / length))), Math.atan2(z, y));
    model.blocks[model.blocks.length - 1].size = keep;
  };

  const body = joint(model.root, 0, 18.5, 0);
  // Pelvis: two flared wings with a hole between them.
  box(body, shade, 0, .9, -1.1, 1.7, 2.6, 1.1, 0, .25);
  box(body, pit, 0, -.5, -1.5, .8, 1.5, .6, 0, -.3);
  for (const s of sides) {
    strut(body, bone, [s * .8, 1.3, -1.2], [s * 2.5, 2.2, .2], 1.5, .55);
    strut(body, shade, [s * 2.5, 2.4, .1], [s * 1.9, .1, .7], .9, .8);
    strut(body, shade, [s * 1.9, -.1, .6], [s * .3, -.9, 1.3], .7, .6);
    strut(body, shade, [s * 1.5, -.5, -.2], [s * .7, -1.9, .1], .6, .6, 2.4);
  }
  for (let i = 0; i < 4; i++) {
    box(body, i % 2 ? shade : bone, 0, 2.5 + i * 1.02, -.9 + i * .1, 1.25, .76, 1.15);
    box(body, shade, 0, 2.3 + i * 1.02, -1.8 + i * .1, .32, .6, 1.1, 0, -.4);
    box(body, shade, 0, 2.5 + i * 1.02, -1.1 + i * .1, 2.3 - i * .1, .28, .4);
  }
  strut(body, sinew, [.8, 2.2, -.6], [.5, 7, -.4], .5, .45, 2.5);
  if (!flayed) strut(body, hide, [-1, 1.6, -.4], [-.7, 6.6, .3], .6, .35, 2.5);

  const chest = joint(body, 0, 6.3, -.5);
  for (let i = 0; i < 8; i++) {
    box(chest, i % 3 ? shade : bone, 0, .2 + i, -.5 - .9 * Math.sin(i * .42), 1.1, .74, 1);
    box(chest, shade, 0, i, -1.55 - .9 * Math.sin(i * .42), .32, .55, 1.3, 0, -.65);
  }
  const wide = [1.6, 2.4, 2.85, 3.1, 3.2, 3.1, 2.85, 2.4];
  const deep = [1.5, 2.1, 2.5, 2.8, 2.9, 2.8, 2.3, 1.5];
  for (const s of sides) for (let i = 0; i < 8; i++) {
    const y = 7.5 - i * 1.02, w = wide[i], z = deep[i], back = -.9 - .7 * Math.sin((7 - i) * .42);
    const snapped = (s > 0 && i === 3 + kind) || (s < 0 && i === 6 - kind * 2);
    const c = (i + kind) % 3 ? shade : bone;
    strut(chest, c, [s * .4, y, back], [s * w * .8, y - .1, back + .1], .36, .42, 2.4);
    strut(chest, c, [s * w * .8, y - .05, back], [s * w, y - .75, .35], .42, .38, 3.3);
    if (snapped) { strut(chest, bone, [s * w, y - .7, .3], [s * (w + .35), y - 1.25, 1.2], .36, .36, 2); continue; }
    strut(chest, c, [s * w, y - .7, .25], [s * w * .74, y - 1.4, z * .8], .4, .42, 3.3);
    if (i < 6) strut(chest, shade, [s * w * .76, y - 1.38, z * .78], [s * .45, y - 1.15, z], .34, .42, 2);
  }
  strut(chest, shade, [0, 6.7, 1.5], [0, 1.9, 2.95], 1, .4, 3.3);
  // Dried skin still stretched over some of the ribs.
  const side = kind === 1 ? -1 : 1;
  for (let i = 0; i < (flayed ? 4 : 2); i++) {
    box(chest, hide, side * (2.75 - i * .1), 4.9 - i * 1.15, .5 + i * .25, .22, 1.5, 2.3 - i * .3, side * .1, .25 + i * .1);
    box(chest, sinew, -side * (2.5 - i * .3), 1.2 + i * 2.1, -.8, .5, 1.9, .3, -side * .3, .2);
  }
  box(chest, hide, side * 1.5, 7, 1, 2.5, 1, .35, -side * .4, -.5);
  // What still burns inside.
  const heart = joint(chest, -.2, 3.6, .5);
  box(heart, 0x1b0b0b, 0, 0, 0, 1.9, 2.4, 1.5, .3);
  box(heart, ember, .1, .1, .5, 1.2, 1.8, .9, .3, 0, true);
  box(heart, ember, -.5, -.5, -.5, .7, .9, .6, -.5, .3, true);
  strut(chest, clotted, [0, 2.6, .4], [.4, -.6, .5], .7, .6, 2.2);
  strut(chest, clotted, [-.5, 5, .3], [.2, 7.5, -.2], .5, .5, 2.2);

  const neck = joint(chest, 0, 8, -1);
  for (let i = 0; i < 4; i++) box(neck, i % 2 ? bone : shade, 0, .3 + i * .72, .25 + i * .42, .95, .6, .95, 0, .45);
  for (const s of sides) strut(neck, s === side ? sinew : hide, [s * 1, -.5, 1], [s * .7, 2.9, 1.7], .32, .32, 2.2);
  const head = joint(neck, 0, 3, 1.9);
  model.weakPoint = joint(head, 0, 1.7, .9);
  const dome = flayed ? shade : bone;
  box(head, dome, 0, 2.75, -.2, 3.05, 1.9, 3.1);
  box(head, bone, 0, 2.85, -.2, 2.25, 2.25, 3.5, Math.PI / 4);
  box(head, dome, 0, 2.8, -.35, 1.9, 2.7, 2.7, 0, Math.PI / 4);
  for (const s of sides) {
    box(head, s > 0 ? dome : bone, s * .55, 2.9, -.25, 1.9, 2.3, 3, -s * .42, .1);
    box(head, bone, s * .5, 2.85, -.3, 1.7, 2.3, 2.6, -s * .3, .75);
  }
  box(head, shade, 0, 1.75, -1.3, 2.1, 1.3, 1.5, 0, .5);
  box(head, bone, 0, 3.05, 1.25, 2.35, 1.3, 1, 0, -.42);
  if (lordly) {
    // The long skull of the nobility, pressed back since the cradle.
    for (let i = 0; i < 4; i++) for (const s of sides) {
      const size = 1.75 - i * .24;
      box(head, (i + s) % 3 ? bone : shade, s * (.42 - i * .07), 3.35 + i * .42, -.9 - i * .78, size, size * 1.15, 2.1, -s * .36, -.95);
    }
    box(head, cinnabar, .3, 4.15, -.5, 1, .5, 2, -.2, .5);
  }
  if (flayed) {
    box(head, pit, .75, 3.9, .1, 1.25, .8, 1.5, -.4);
    strut(head, bone, [.1, 4.15, .9], [1.3, 3.75, 1], .35, .3, 2);
    box(head, hide, -1.45, 2.4, .1, .3, 2.1, 2.4, -.1);
    box(head, muscle, -1.25, 1.1, 1.5, .5, 1.7, 1.1, .2);
  }
  box(head, pit, 0, 1.6, 1.2, 2.1, 1.9, 1.7);
  box(head, bone, 0, 1.85, 2.15, .4, 1, .6, 0, -.15);
  box(head, pit, 0, 1, 2.16, .56, .7, .5);
  box(head, shade, 0, .42, 1.7, 1.75, .6, 1.3);
  for (const s of sides) {
    box(head, pit, s * .76, 1.82, 1.85, 1, .86, .5, s * .1);
    if (!(flayed && s < 0)) box(head, ember, s * .74, 1.74, 2.06, .27, .23, .2, 0, 0, true);
    box(head, bone, s * .8, 2.46, 2, 1.45, .46, .85, -s * .2, .1);
    box(head, shade, s * 1.42, 1.75, 1.6, .4, 1.2, .6, s * .12);
    box(head, bone, s * 1.08, 1.12, 1.9, 1, .5, .75, s * .35);
    strut(head, shade, [s * 1.45, 1.2, 1.6], [s * 1.55, 1.3, -.2], .32, .42, 2);
    for (let i = 0; i < 3; i++) {
      if (s > 0 && i === kind) continue;
      box(head, i === 1 ? shade : bone, s * (.16 + i * .29), -.02 - (i === 2 ? .1 : 0), 2.3 - i * i * .1, .23, i === 2 ? .72 : .5, .28);
    }
    for (let i = 0; i < 2; i++) box(head, shade, s * .8, 0, 1.75 - i * .42, .28, .4, .36);
  }
  // One ear ornament left.
  box(head, jade, -side * 1.75, .9, -.1, .35, .95, .95, 0, .4);
  box(head, shell, -side * 1.95, .9, -.1, .2, .4, .4, 0, .4);
  const locks = [0, 1, 2, 3, 4].slice(flayed ? 3 : 0).map(i => {
    const lock = joint(head, (i - 2) * .6, 3.2 + (lordly ? .5 : 0) - Math.abs(i - 2) * .3, -2 - (lordly ? 1.2 : 0));
    strut(lock, hair, [0, 0, 0], [(i - 2) * .22, -3.4 - (i * 7) % 3, -.5], .42, .2, 2.6);
    strut(lock, hair, [(i - 2) * .2, -3, -.5], [(i - 2) * .35, -5.6 - (i * 5) % 3, -.2], .26, .16, 1.9);
    return lock;
  });
  const jaw = joint(head, 0, .95, .2);
  for (const s of sides) {
    strut(jaw, shade, [s * 1.3, 0, 0], [s * 1.15, -1.6, .5], .36, .75, 3);
    strut(jaw, bone, [s * 1.15, -1.5, .4], [s * .35, -1.75, 2.1], .5, .62, 3);
    for (let i = 0; i < 4; i++) if (i !== (s > 0 ? 1 : 2) - +flayed) box(jaw, i % 2 ? bone : shade, s * (.14 + i * .25), -1.25 - (i % 2) * .05, 2.1 - i * i * .12, .21, .46, .25);
    strut(head, s === side ? sinew : raw, [s * 1.25, 1, 1], [s * 1.15, -.5, 1], .2, .3, 1.8);
  }
  box(jaw, bone, 0, -1.75, 2.15, 1, .6, .5);
  box(jaw, muscle, .2, -1.2, 1.3, .8, .25, 1.5, .2, .15);

  // What is left of a collar: a few jade tubes and split shells on a string.
  for (let i = 0; i < 9; i++) {
    if (i === 2 + kind || i === 6 || (lordly && i === 7)) continue;
    const a = (i - 4) * .36;
    box(chest, i % 3 === 1 ? shell : jade, Math.sin(a) * 2.5, 6.9 - Math.cos(a) * 1.5, 1.5 + Math.cos(a) * .9, .4, i % 3 === 1 ? .95 : .75, .36, a * .7, .2);
  }

  const arms = sides.map(s => {
    strut(chest, bone, [s * .4, 7, 1.2], [s * 3.4, 7.7, -.1], .5, .45);
    strut(chest, shade, [s * 1.4, 7, -2.1], [s * 2.5, 4.3, -2], 2, .35);
    strut(chest, bone, [s * 1.5, 6.9, -2.3], [s * 3.6, 7.6, -.9], .5, .5);
    const shoulder = joint(chest, s * 3.8, 7.2, -.4);
    const hang = (part: Object3D) => {
      box(part, bone, -s * .1, 0, 0, 1.15, 1.15, 1.15);
      strut(part, bone, [0, -.2, 0], [s * .2, -6.5, 0], .72, .72);
      box(part, shade, s * .2, -6.6, 0, 1.3, .8, .85);
    };
    hang(shoulder);
    strut(shoulder, s === side ? sinew : hide, [s * .35, -.4, .2], [s * .35, -4.6, .3], .42, .5, 2.7);
    if (flayed) strut(shoulder, muscle, [-s * .3, -1, -.3], [0, -6, -.3], .7, .6, 2.7);
    const elbow = joint(shoulder, s * .2, -6.9, 0);
    const fingers: Object3D[] = [];
    const stump = lordly && s > 0;
    const forearm = (part: Object3D, cut: boolean) => {
      strut(part, bone, [s * .35, 0, .1], [s * .3, cut ? -2.6 : -5.6, .3], .46, .5);
      strut(part, shade, [-s * .35, .3, -.2], [-s * .2, cut ? -3.7 : -5.6, .1], .42, .46);
    };
    forearm(elbow, stump);
    if (stump) strut(elbow, raw, [0, -1.5, .1], [0, -3.1, .2], .36, .3, 2);
    else {
      strut(elbow, hide, [0, -.3, .3], [s * .1, -3.4, .5], .5, .4, 2.4);
      const wrist = joint(elbow, 0, -5.8, .2);
      box(wrist, shade, 0, -.3, 0, 1.1, .6, .7);
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * .42;
        strut(wrist, i % 2 ? bone : shade, [x * .6, -.5, 0], [x, -2, -.1], .28, .3, 2.5);
        const finger = joint(wrist, x, -2, -.1);
        strut(finger, i % 2 ? shade : bone, [0, 0, 0], [x * .25, -1.5, -.2], .25, .26, 2.5);
        strut(finger, shade, [x * .25, -1.45, -.2], [x * .3, -2.6, -.95], .2, .22, 2.3);
        fingers.push(finger);
      }
      strut(wrist, bone, [-s * .5, -.5, 0], [-s * 1.2, -1.9, -.8], .28, .28, 2.3);
      if (s === side) {
        box(elbow, jade, 0, -4.9, .15, 1.25, .5, 1.05, .1);
        box(elbow, rag, 0, -4.4, .15, 1.15, .4, .95, -.1);
      }
    }
    return { s, shoulder, elbow, fingers };
  });
  // The arm it leaves on the ground when it gets up again.
  const fallen = joint(model.root, lordly ? 6.5 : -6.5, .55, -6);
  fallen.rotation.y = .7;
  const loser = lordly ? 1 : -1;
  strut(fallen, bone, [0, 0, 0], [6.4, .1, 0], .75, .75);
  strut(fallen, bone, [6.6, .1, .2], [10.4, 0, 3.6], .5, .5);
  strut(fallen, shade, [6.9, .1, -.3], [10.8, 0, 3.2], .45, .45);
  strut(fallen, sinew, [.4, .4, .2], [4.6, .3, .3], .6, .5);
  if (!lordly) for (let i = 0; i < 4; i++) strut(fallen, i % 2 ? shade : bone, [10.7 + i * .2, 0, 3.8 - i * .3], [12.2 + i * .5, .2, 6.4 - i * .8], .3, .3);

  const legs = sides.map(s => {
    const hip = joint(body, s * 2.1, -.4, .3);
    box(hip, bone, -s * .1, 0, 0, 1.2, 1.2, 1.2);
    strut(hip, shade, [s * .1, .1, 0], [s * .9, -1, 0], .8, .8);
    strut(hip, bone, [s * .8, -.7, 0], [0, -THIGH + .5, 0], .9, .95);
    box(hip, shade, 0, -THIGH + .4, 0, 1.7, 1.1, 1.3);
    strut(hip, s === side ? hide : sinew, [s * .8, -1.2, .45], [s * .1, -7.6, .45], .5, .45, 2.9);
    if (flayed) {
      strut(hip, muscle, [s * .2, -.8, -.5], [-s * .1, -7.6, -.5], 1.3, 1, 3.2);
      strut(hip, hide, [s * 1, -1.6, .1], [s * .4, -7, .1], .5, 1.3, 3.2);
    }
    const knee = joint(hip, 0, -THIGH, 0);
    box(knee, bone, 0, .2, .75, .95, 1, .5);
    box(knee, shade, 0, -.5, 0, 1.6, .7, 1.2);
    strut(knee, bone, [-s * .1, -.5, .2], [-s * .1, -SHIN, 0], .76, .84);
    strut(knee, shade, [s * .75, -.7, -.3], [s * .55, -SHIN + .1, -.2], .34, .36, 2.6);
    strut(knee, s === side ? sinew : hide, [0, -.8, -.5], [0, -5.8, -.55], .75, .55, 2.7);
    const foot = joint(knee, 0, -SHIN, 0);
    box(foot, shade, 0, -.4, -.7, 1, 1.1, 1.3);
    box(foot, bone, 0, -.35, .6, 1.15, .7, 1.6, 0, .3);
    for (let i = 0; i < 4; i++) {
      if (s === side && i === 3) continue;
      strut(foot, i % 2 ? shade : bone, [(i - 1.5) * .28, -.55, 1.1], [(i - 1.5) * .46, -1, 3.1 - Math.abs(i - 1) * .2], .36, .36, 2.5);
    }
    if (s !== side) for (let i = 0; i < 2; i++) box(foot, rag, 0, .9 + i * .55, 0, 1.3, .42, 1.25, .12 - i * .2);
    return { s, hip, knee, foot };
  });

  // Torn cotton: a twisted belt, and strips that hang and swing.
  box(body, cotton, 0, 1.7, 1, 4.9, .8, .7, .06);
  box(body, rag, 0, 1.6, -1.6, 4.5, .9, .6, -.07);
  for (const s of sides) box(body, cotton, s * 2.6, 1.7, -.3, .6, .8, 2.9, s * .1);
  box(body, shell, side * 1.3, 1.6, 1.5, .8, 1.05, .3, .3);
  const strips = [-1, 1].flatMap(front => [-2, -1, 0, 1, 2].map(i => {
    const cloth = joint(body, i * .78, 1.4, front > 0 ? 1.35 : -1.75);
    const long = (front > 0 ? [2.1, 5.2, 7.4, 6.1, 3] : [4.6, 3, 6.6, 5.6, 2.3])[(i + 2 + kind * 2) % 5];
    box(cloth, (i + kind) % 2 ? cotton : rag, 0, -long * .3, 0, .95, long * .6, .22, i * .03);
    const end = joint(cloth, 0, -long * .6, 0);
    box(end, i % 2 ? cotton : rag, i * .05, -long * .2, 0, .72, long * .44, .18, -i * .05);
    return { cloth, end, i, front };
  }));
  const shroud = flayed ? [0, 1, 2].map(i => {
    const fold = joint(chest, -1.2 - i * .95, 7.9 - i * .15, -1.2);
    box(fold, i % 2 ? rag : cotton, 0, .05, .6, 1, .4, 3);
    box(fold, i % 2 ? cotton : rag, 0, -2.5 - i, -1.1, 1, 5.2 + i * 2, .25, .06 * i);
    if (i < 2) box(fold, rag, 0, -1, 2.2, .9, 2.4 + i, .25, -.1);
    return fold;
  }) : [];

  // Drier and paler than the bones of the living ones.
  for (const b of model.blocks) if (b.finish === .63) b.color.set(b.color.getHex() === bone ? 0xdcc8a6 : 0xa0856a);

  const lost: Object3D[] = [];
  arms.find(a => a.s === loser)!.shoulder.traverse(part => void lost.push(part));
  const lame = kind === 1 ? 1 : -1;

  return ({ t, stride, run, breathe, load, strike, flinch, stun, phase }) => {
    for (const part of lost) part.visible = phase < 2;
    fallen.visible = phase === 2 || phase === 3;
    fallen.userData.dissolve = phase === 3 ? ease(.3, .9, t / RISE) : 0;
    const flat = phase === 2 ? Math.min(1, (t / FALL) ** 2) : phase === 3 ? 1 - ease(.3, 1, t / RISE) : 0;
    // It sits up first, and then the legs follow.
    const sit = phase === 3 ? ease(0, .35, t / RISE) * (1 - ease(.5, 1, t / RISE)) : 0;
    const jolt = phase === 2 ? Math.exp(-Math.max(0, t - FALL) * 9) * ease(FALL, FALL + .05, t) : 0;
    const alive = 1 - flat;
    const step = stride * .82;

    let stand = 0;
    for (const { s, hip, knee, foot } of legs) {
      const dragged = s === lame;
      const swing = Math.sin(step + (s > 0 ? 0 : Math.PI));
      const lift = Math.max(0, Math.cos(step + (s > 0 ? 0 : Math.PI)));
      const thigh = run * (-swing * (dragged ? .34 : .62) + (dragged ? .12 : -.1)) - (s > 0 ? .2 : .04) * (1 - run);
      const bend = .22 + run * lift * (dragged ? .28 : 1.05);
      hip.rotation.x = (thigh - load * .75 + strike * s * .5) * (1 - stun) * alive - stun * .12 - flat * (s > 0 ? .5 : .06) - sit * .5;
      knee.rotation.x = (bend + load * 1.1 + strike * .3) * (1 - stun) * alive + stun * 1.62 + flat * (s > 0 ? .95 : .2) + sit * .6;
      hip.rotation.z = s * (.05 + .06 * load + .12 * flat + .12 * stun);
      foot.rotation.x = -(hip.rotation.x + knee.rotation.x) * (.75 - .9 * stun) * alive - (dragged ? -.3 * run : 0) + flat * .4;
      foot.rotation.y = s * (dragged ? .6 : .16);
      stand = Math.max(stand, THIGH * Math.cos(hip.rotation.x) + (SHIN + ANKLE) * Math.max(.06, Math.cos(hip.rotation.x + knee.rotation.x)));
    }
    body.position.y = (stand + .3) * alive + flat * (1.7 + jolt * 1.4) + strike * 1.2;
    body.position.z = strike * 3.4 - load * 1.6 - flinch * 1.6 - flat * 1.5;
    body.position.x = run * .7 * Math.sin(step) * alive;
    body.rotation.x = (.16 + .12 * run + .22 * load + .34 * strike - .2 * flinch) * alive - flat * 1.5;
    body.rotation.z = (.13 * run * Math.sin(step) - .05 * lame + .2 * flinch * lame) * alive;
    body.rotation.y = .2 * run * Math.cos(step) * alive + .3 * flinch;
    chest.rotation.x = (.52 + .035 * breathe + .28 * load - .26 * strike - .45 * flinch + .3 * stun) * alive - .06 * flat + 1.15 * sit;
    chest.rotation.z = (.09 * lame - .1 * run * Math.sin(step) + .1 * stun * Math.sin(t * 2.3)) * alive + .1 * flat;
    chest.rotation.y = (-.24 * run * Math.cos(step) + .12 * twitch(t)) * alive;
    neck.rotation.x = .2 + .12 * load + .25 * strike - .3 * flinch + .38 * stun - .15 * flat;
    head.rotation.x = (-.68 + .03 * breathe - .28 * load - .3 * strike - .2 * flinch + .5 * stun) * alive - .1 * flat;
    head.rotation.z = lame * (.24 + .1 * Math.sin(t * 1.3)) + .12 * run * Math.sin(step + .8) + .4 * twitch(t * .8) + .4 * flinch + .3 * flat;
    head.rotation.y = .14 * Math.sin(t * .9) + .35 * twitch(t + .6) + flat * .5;
    jaw.rotation.x = .24 + .07 * breathe + .12 * run * Math.abs(Math.sin(step)) + .55 * load + .5 * strike + .2 * flinch + .25 * stun + .2 * flat;
    jaw.rotation.z = (flayed ? .3 : .1) + .06 * Math.sin(t * 2.1);
    heart.scale.setScalar((.94 + .06 * Math.sin(t * 2.4) + .3 * load) * (1 - .8 * flat));
    for (const { s, shoulder, elbow, fingers } of arms) {
      const reaching = s !== lame;
      const sway = Math.sin(step + (s > 0 ? Math.PI : 0) - .5) * run;
      // Arms hang straight down from a stooped back, and one of them already gropes forward.
      const rest = -.58 + sway * .32 - (reaching ? .55 + .3 * run : 0);
      shoulder.rotation.x = (rest + load * (reaching ? 1.3 : 1) - strike * 1.35 + .5 * flinch) * (1 - stun) * alive - stun * .7 + flat * .1;
      shoulder.rotation.z = s * (.13 + .25 * load - .1 * strike + .35 * flinch + .95 * flat + .1 * stun) + .04 * breathe;
      elbow.rotation.x = -(.3 + (reaching ? .55 : .1) + .9 * load - .5 * strike + .15 * sway) * (1 - .7 * stun) * alive - .25 * flat;
      for (const [i, finger] of fingers.entries()) finger.rotation.x = .12 + .1 * i * (1 - strike) + .4 * load - .3 * strike + .16 * Math.sin(t * 2.7 + i);
    }
    const pitch = body.rotation.x;
    for (const { cloth, end, i, front } of strips) {
      const swing = run * .3 * Math.sin(step + i * .5) + .05 * Math.sin(t * 1.7 + i);
      cloth.rotation.x = (front > 0 ? Math.min(-.06, swing - pitch - .16 * run) : Math.max(.04, swing - pitch + .2 * run)) * alive;
      cloth.rotation.z = -body.rotation.z + .05 * i;
      end.rotation.x = .2 * Math.sin(step + i - 1) * run + .05 * Math.sin(t * 2 + i);
    }
    const nod = pitch + chest.rotation.x + neck.rotation.x + head.rotation.x;
    for (const [i, lock] of locks.entries()) lock.rotation.x = (-nod + .1 + .12 * run * Math.sin(step + i)) * alive;
    for (const [i, fold] of shroud.entries()) fold.rotation.x = .1 * run * Math.sin(step + i);
  };
};
