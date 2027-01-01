import { joint, pit, sides, twitch, type Sculpt } from "./rig";

type At = [number, number, number];

/** Built at 5 cm a unit, half the usual, so the bones can be thin and still keep their gaps. */
export const sacerdote: Sculpt = model => {
  const box = model.box.bind(model);
  const old = 0xbfa377, stained = 0x92734a, grave = 0x553f2b, sinew = 0x2c0c0e, hide = 0x24140f;
  const cloth = 0x1b1012, rot = 0x2b1512, quill = 0x120d0f, rust = 0x4a1410, ash = 0x6a5c4c, coal = 0xb0560f;
  let n = 0;
  /** Bone, whatever its shade: dry and porous, never like meat. */
  const dry = (part: ReturnType<typeof joint>, color: number, ...rest: [number, number, number, number, number, number, number?, number?]) => {
    box(part, color, ...rest);
    model.blocks[model.blocks.length - 1].finish = .63;
  };
  /** Feather and rag: black and dull, with none of the blood the skin gives to meat. */
  const dull = (part: ReturnType<typeof joint>, color: number, ...rest: [number, number, number, number, number, number, number?, number?]) => {
    box(part, color, ...rest);
    model.blocks[model.blocks.length - 1].finish = .18;
  };
  const strut = (part: ReturnType<typeof joint>, color: number, a: At, b: At, w: number, d: number, fleshy = false) => {
    const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], h = Math.hypot(x, y, z);
    (fleshy ? box : dry)(part, color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, h, d,
      -Math.asin(x / h), Math.atan2(z, y));
  };
  const tone = () => [old, stained, old, stained, grave][n++ % 5];

  const hips = joint(model.root, 0, 25, 0);
  dry(hips, stained, 0, .6, -1.5, 3.2, 3.6, 1.7, 0, .2);
  dry(hips, grave, 0, -1.8, -1.9, 1.5, 2.6, 1.1, 0, -.35);
  for (const s of sides) {
    dry(hips, old, s * 2.7, 1.7, -.7, 3.4, 1.5, 2.3, s * .5);
    dry(hips, stained, s * 3.7, .5, .2, 1.3, 3.1, 2.4, -s * .25);
    strut(hips, grave, [s * 3.2, -.9, .6], [s * .5, -2, 1.5], 1, 1.1);
  }
  const waist = joint(hips, 0, 2, -1);
  strut(waist, sinew, [.5, -.5, .9], [.9, 7, 1], .9, .7, true);
  for (let i = 0; i < 4; i++) {
    dry(waist, i % 2 ? stained : old, 0, .9 + i * 1.6, 0, 1.9, 1.15, 1.9);
    dry(waist, grave, 0, .7 + i * 1.6, -1.3, .7, 1, 1.5, 0, .4);
    dry(waist, grave, 0, .9 + i * 1.6, -.2, 3.3, .55, .8);
  }
  const chest = joint(waist, 0, 7.1, 0);
  strut(chest, grave, [0, -.4, -.3], [0, 10.4, -.9], 1.5, 1.6);
  for (let i = 0; i < 6; i++) dry(chest, i % 2 ? old : stained, 0, .5 + i * 1.75, -1.7, .8, 1.2, 1.7, 0, .5);
  strut(chest, stained, [.1, 4.2, 4], [0, 9.2, 3.1], 1.15, .7);
  for (const s of sides) {
    for (let i = 0; i < 7; i++) {
      const y = 9.7 - i * 1.55, wide = [3, 3.9, 4.5, 4.9, 5, 4.8, 4.3][i], color = tone();
      // Some were broken long ago.
      const gone = (s < 0 && (i === 3 || i === 5)) || (s > 0 && i === 6);
      const side: At = [s * wide, y - .9, .3];
      strut(chest, color, [s * .6, y + .3, -1.4], side, .78, 1.05);
      if (gone) strut(chest, color, side, [s * (wide - .1), y - 1.5, 1.7], .7, .9);
      else if (i < 5) {
        const bend: At = [s * wide * .68, y - 1.6, 3.2];
        strut(chest, color, side, bend, .74, .7);
        strut(chest, grave, bend, [s * .7, y - 1.2, 3.8], .5, .55);
      } else strut(chest, color, side, [s * wide * .62, y - 2, 2.9], .95, .7);
    }
    strut(chest, old, [s * .6, 10.1, 2.9], [s * 5.6, 10.9, .4], .9, .95);
    dry(chest, stained, s * 3.4, 7.8, -2.5, 3, 4.6, .6, s * .2, .12);
    strut(chest, grave, [s * 1.8, 9.9, -2.7], [s * 5.4, 10.6, -1.5], .8, .9);
    // What is left of the meat: dried cords from the neck and a flap of hide over the shoulder.
    strut(chest, sinew, [s * .8, 13, .2], [s * 2.9, 10.6, 1.5], .55, .6, true);
    strut(chest, hide, [s * 4.6, 11.2, -.4], [s * 5.5, 6.2 + s, -1.9], 1.9, .5, true);
  }
  strut(chest, sinew, [-3.6, 7.2, 2.2], [-1.6, 1.4, 2.8], .5, .5, true);
  strut(chest, sinew, [3.5, 4.2, 2.1], [2.4, -1.6, 1.4], .8, .35, true);

  // Coals where the heart was.
  const heart = joint(chest, 0, 5.3, .9);
  box(heart, 0x120a09, 0, 0, 0, 2.6, 3.7, 2.1, .4);
  box(heart, sinew, .2, 1.9, -.2, 1, 3.4, .9, -.25);
  box(heart, sinew, -.9, -1.6, -.3, .8, 3, .7, .5);
  box(heart, coal, .1, -.1, .6, 1.3, 2.2, 1.2, .5, .2, true);
  box(heart, coal, -.7, .9, .75, .7, 1, .6, .2, .5, true);
  box(heart, coal, .9, -1, .5, .6, 1.1, .7, -.5, .1, true);
  model.weakPoint = joint(chest, 0, 5.3, 2.2);

  const neck = joint(chest, 0, 10.8, -.6);
  for (let i = 0; i < 3; i++) dry(neck, i % 2 ? old : grave, 0, .4 + i * 1.15, i * .35, 1.6, .85, 1.7, 0, .2);
  const skull = joint(neck, 0, 4, 1);
  // The long, sloping forehead of a noble, bound from birth.
  dry(skull, old, 0, 2.6, -.4, 5, 3.8, 5.6, 0, -.28);
  dry(skull, stained, 0, 4.5, -1.6, 4, 2.3, 4.6, 0, -.5);
  dry(skull, old, 0, 1.2, -1.9, 4.4, 3, 3.1, 0, .2);
  box(skull, pit, 0, .9, .7, 3.9, 3.2, 2.9);
  dry(skull, stained, 0, 2.5, 2.35, 4.6, 1, 1.3, 0, -.2);
  strut(skull, old, [0, 2.3, 2.7], [0, 1, 3.1], .75, .7);
  box(skull, pit, 0, .1, 2.5, 1, 1.5, .9);
  dry(skull, old, 0, -1.3, 2.05, 2.8, 1.1, 1.9);
  box(skull, sinew, 1.8, .1, 1.3, 1, 3.3, 1.9, -.2);
  for (const s of sides) {
    dry(skull, old, s * 2.2, 1, 1.5, .7, 2.4, 1.5, -s * .12);
    dry(skull, stained, s * 1.75, -.15, 2.35, 1.6, .85, 1.2, s * .3);
    dry(skull, grave, s * 1.1, 2.15, 2.9, 1.9, .7, .75, s * .28);
    box(skull, pit, s * 1.15, 1.2, 1.95, 1.5, 1.5, .8);
    box(skull, coal, s * 1.15, 1.15, 2.2, .42, .36, .4, s * .3, 0, true);
    for (let i = 0; i < 3; i++) if (s > 0 || i !== 1)
      dry(skull, i % 2 ? grave : stained, s * (.35 + i * .48), -2.15 - .1 * (i % 2), 2.8 - i * .3, .4, 1, .5, s * .05);
  }
  const jaw = joint(skull, 0, -.9, -.2);
  dry(jaw, old, 0, -2.5, 2.4, 2.4, 1, 1.1, 0, .1);
  for (const s of sides) {
    strut(jaw, stained, [s * 2, .2, .1], [s * 1.9, -2.1, .4], .6, 1.2);
    strut(jaw, old, [s * 1.9, -2.2, .2], [s * 1.1, -2.6, 2.4], .65, .95);
    for (let i = 0; i < 3; i++) dry(jaw, i % 2 ? stained : grave, s * (.3 + i * .47), -1.75, 2.6 - i * .28, .36, .8, .42);
  }

  // Headdress: a rotten band and long feathers, some of them snapped.
  dull(skull, cloth, 0, 3.7, -.1, 5.9, 1.7, 6.5, 0, -.34);
  box(skull, rust, .3, 4.1, 2.75, 4.6, .7, .6, .06, -.3);
  for (let i = 0; i < 7; i++) {
    const k = i - 3, h = 3.6 + 1.1 * Math.sin(i * 4.4);
    dull(skull, i % 3 ? quill : hide, k * .82, 4.7 + h * .4 - Math.abs(k) * .2, 1.7 - Math.abs(k) * .35, 1.25, h, .35, -k * .13 + .1 * Math.sin(i * 7), -.45);
  }
  const fan = joint(skull, 0, 4.2, -1.7);
  const plumes = Array.from({ length: 17 }, (_, i) => {
    const k = (i - 8) * .76, near = i % 2;
    const spread = joint(fan, k * .33, Math.abs(k) * -.18, near * -.7);
    spread.rotation.z = -k * .225 + .06 * Math.sin(i * 5.1);
    const snapped = i === 3 || i === 10 || i === 14;
    const h = (13.4 - Math.abs(k) * .7 + 1.5 * Math.sin(i * 2.7) - near * 2.2) * (snapped ? .55 : 1);
    const wide = 2.25 + .3 * Math.sin(i * 3.3);
    dry(spread, grave, 0, h * .42, .2, .3, h * .86, .35);
    dull(spread, i % 3 ? quill : hide, -.3, h * .24, 0, wide * .5, h * .46, .26, .07);
    dull(spread, quill, .32, h * .3, .03, wide * .5, h * .44, .24, -.07);
    dull(spread, i % 4 ? quill : rust, -.34, h * .58, -.03, wide * .62, h * .4, .25, .04);
    dull(spread, i % 5 ? hide : rust, .4, h * .62, .02, wide * .58, h * .36, .24, -.06);
    const tip = joint(spread, 0, h * .76, 0);
    if (snapped) {
      tip.rotation.set(-1.9, 0, .7 * (k < 0 ? 1 : -1));
      dull(tip, quill, 0, 2, 0, wide * .8, 4.4, .28, .1);
    } else {
      const end = near ? rust : ash;
      dull(tip, end, -.25, h * .07, .02, wide * .58, h * .24, .25, .1);
      dull(tip, end, .3, h * .1, -.02, wide * .5, h * .25, .24, -.08);
      dull(tip, near ? quill : ash, .05, h * .24, 0, wide * .3, h * .17, .22, .05);
    }
    return { spread, tip, snapped, lean: spread.rotation.z, k };
  });

  // Beads of finger bone on strings, and rags: they all hang and swing.
  const hanging: { part: ReturnType<typeof joint>; i: number; lag: number }[] = [];
  const string = (parent: ReturnType<typeof joint>, x: number, y: number, z: number, count: number) => {
    const part = joint(parent, x, y, z), i = hanging.length;
    box(part, hide, 0, -count * .62, 0, .28, count * 1.25, .3);
    for (let j = 0; j < count; j++)
      dry(part, j % 3 === 2 ? grave : j % 2 ? stained : old, 0, -.9 - j * 1.24, 0, j % 3 === 2 ? 1.1 : .8, j % 3 === 2 ? .7 : 1, .85, .2 * Math.sin(j * 4 + i));
    dry(part, old, 0, -count * 1.25 - 1, 0, .6, 1.9, .5, .15);
    hanging.push({ part, i, lag: 1 });
  };
  for (const [x, z, count] of [[-3.1, 3.3, 4], [2.9, 3.4, 6]]) string(chest, x, 9.6, z, count);
  for (const s of sides) string(skull, s * 2.9, 3.1, 1, s > 0 ? 5 : 4);
  dull(hips, cloth, 0, 1.9, 0, 8.1, 1.3, 4.6, .05);
  for (const s of sides) string(hips, s * 3.3, 1.3, 2.3, 5);
  for (let i = 0; i < 9; i++) {
    const back = i > 4, part = joint(hips, back ? (i - 6.5) * 2 : (i - 2) * 1.15, 1.6, back ? -2.5 : 2.4);
    const h = (back ? 15 : 12.5) + 3.4 * Math.sin(i * 2.3), w = back ? 2.3 : 1.35;
    dull(part, i % 2 ? rot : cloth, 0, -h * .3, 0, w, h * .62, .42, .03 * (i % 3 - 1));
    dull(part, i % 3 ? cloth : rust, .2, -h * .72, .1, w * .72, h * .46, .36, .07 * (i % 2 ? 1 : -1));
    dull(part, rot, -.25, -h * .98, .05, w * .34, h * .22, .3, .12);
    hanging.push({ part, i, lag: .7 });
  }
  for (let i = 0; i < 5; i++) {
    const part = joint(chest, (i - 2) * 2.3, 10.4, -2.9), h = 17 + 4 * Math.sin(i * 2.9);
    dull(part, i % 2 ? cloth : rot, 0, -h * .28, 0, 2.5, h * .58, .45, .03 * (i - 2));
    dull(part, i % 2 ? hide : cloth, .3, -h * .72, -.1, 1.7, h * .5, .38, -.06 * (i - 2));
    hanging.push({ part, i: i + 3, lag: .8 });
  }

  const legs = sides.map(s => {
    const thigh = joint(hips, s * 3.3, -.9, 0);
    strut(thigh, old, [0, .3, 0], [-s * .4, -11.2, .5], 1.15, 1.2);
    dry(thigh, stained, s * .35, .1, 0, 1.7, 1.6, 1.8);
    dry(thigh, stained, -s * .4, -11.2, .4, 2.1, 1.5, 1.9);
    strut(thigh, sinew, [s * .5, -1, -.8], [-s * .1, -8, -.6], .8, .6, true);
    const shin = joint(thigh, -s * .4, -12, .4);
    dry(shin, old, 0, .5, 1.1, 1.3, 1.4, .7);
    strut(shin, stained, [-s * .3, -.2, .1], [-s * .2, -10.6, -.1], 1.05, 1.1);
    strut(shin, grave, [s * .9, -.6, -.5], [s * .55, -10.4, -.5], .55, .6);
    strut(shin, hide, [s * .2, -2, -.8], [s * .2, -7, -.7], .8, .4, true);
    const foot = joint(shin, 0, -11, 0);
    dry(foot, stained, 0, -.1, -.5, 1.7, 1.4, 2.5);
    for (let i = -1; i <= 1; i++) {
      strut(foot, i ? old : stained, [i * .5, 0, .6], [i * .85, -.7, 3.3], .5, .6);
      dry(foot, grave, i * .95, -.8, 4, .5, .5, 1.3);
    }
    return { thigh, shin, foot, s };
  });
  const arms = sides.map(s => {
    const shoulder = joint(chest, s * 5.9, 10.3, -.3);
    dry(shoulder, stained, 0, 0, 0, 1.8, 1.8, 1.9);
    strut(shoulder, old, [0, 0, 0], [s * .2, -8.6, 0], 1, 1.05);
    strut(shoulder, sinew, [-s * .3, -.6, .8], [0, -6.3, .6], .7, .45, true);
    const elbow = joint(shoulder, s * .2, -9, 0);
    dry(elbow, stained, 0, .1, -.1, 1.7, 1.2, 1.6);
    strut(elbow, old, [-s * .5, 0, .2], [-s * .35, -8, .3], .7, .75);
    strut(elbow, stained, [s * .5, -.2, -.3], [s * .4, -7.9, -.2], .6, .65);
    box(elbow, cloth, 0, -5.9, 0, 2.1, 1.9, 1.9, s * .1);
    string(elbow, s * .5, -6.4, -.9, 3);
    const hand = joint(elbow, 0, -8.5, 0);
    dry(hand, stained, 0, -.9, 0, 2, 1.8, .9);
    const claws = [-1.2, -.4, .4, 1.2].map((x, i) => {
      const finger = joint(hand, x * .8, -1.6, 0);
      const h = 2.1 + (i === 1 || i === 2 ? .5 : 0);
      strut(finger, old, [0, 0, 0], [x * .3, -h, .3], .48, .52);
      const end = joint(finger, x * .3, -h, .3);
      strut(end, grave, [0, 0, 0], [0, -2.5, .7], .36, .42);
      return { finger, end, x };
    });
    strut(hand, old, [-s * .9, -.6, .3], [-s * 1.9, -2.3, 1.2], .5, .5);
    const spell = joint(hand, 0, -2.6, 1.5);
    box(spell, coal, 0, 0, 0, 1.5, 1.5, 1.5, .6, .5, true);
    box(spell, coal, 0, 0, 0, 1.1, 2.3, 1, -.4, .9, true);
    return { shoulder, elbow, hand, claws, spell, s };
  });

  return ({ t, stride, run, breathe, load, strike, flinch, stun, move }) => {
    const raising = move === 1, pace = stride * .58;
    const draw = raising ? 0 : load, hurl = raising ? 0 : strike;
    // It bends to the ground first, then hauls the dead up with both arms, and holds them there.
    const call = raising ? 3.4 * load * (1 - load) : 0, lift = raising ? Math.max(load ** 1.6, strike) : 0;
    const swing = Math.sin(pace) * run;
    hips.position.y = 25 - .5 * run * (1 - Math.cos(pace * 2)) - call * 5.2 + lift * .6 - stun * 10 + .12 * breathe;
    hips.position.z = draw * -1.6 + hurl * 2.4 - flinch * 1.6;
    hips.rotation.y = .16 * swing + .32 * draw - .35 * hurl;
    hips.rotation.z = .05 * swing;
    waist.rotation.x = .2 + .08 * run + .34 * call - .3 * lift - .12 * draw + .34 * hurl + .3 * stun - .2 * flinch;
    waist.rotation.z = -.07 + .03 * Math.sin(t * 1.3);
    chest.rotation.x = .17 + .022 * breathe + .22 * call - .42 * lift - .1 * draw + .22 * hurl + .22 * stun;
    chest.rotation.y = -.2 * swing + .28 * draw - .42 * hurl;
    neck.rotation.x = .1;
    skull.rotation.x = -.3 - .02 * breathe - .3 * call - .2 * lift + .5 * stun + .25 * hurl;
    skull.rotation.y = .16 * Math.sin(t * .9) - .25 * draw + .16 * twitch(t);
    skull.rotation.z = .11 + .17 * twitch(t + .3) + .3 * flinch;
    jaw.rotation.x = .1 + .05 * breathe + .42 * load + .55 * strike + .3 * stun + .2 * Math.max(0, twitch(t * .8));
    heart.scale.setScalar(.92 + .07 * Math.sin(t * 5.3) + .3 * load + .3 * strike);
    for (const { spread, tip, snapped, lean, k } of plumes) {
      spread.rotation.z = lean * (1 + .18 * lift - .1 * call) + .025 * Math.sin(t * 2.3 + k);
      spread.rotation.x = -.34 - .1 * Math.abs(k) * .3 - .14 * run + .05 * Math.sin(t * 1.9 + k * .8) + .18 * hurl;
      if (!snapped) tip.rotation.x = -.16 - .1 * run + .09 * Math.sin(t * 2.6 + k);
      else tip.rotation.x = -1.9 + .2 * Math.sin(t * 3.1 + k);
    }
    for (const { part, i, lag } of hanging) {
      part.rotation.x = .07 * Math.sin(t * 2.1 + i * 1.3) * lag + .14 * run * Math.sin(pace * 2 + i) - .1 * (1 - lag) * run
        - .3 * call * lag + .24 * lift + (part.parent === chest || part.parent === skull ? -.18 - .2 * stun : .12 * run);
      part.rotation.z = .06 * Math.sin(t * 1.7 + i * 2.1) + .1 * swing * lag;
    }
    for (const { thigh, shin, foot, s } of legs) {
      const step = Math.sin(pace + (s > 0 ? 0 : Math.PI)), rise = Math.max(0, Math.cos(pace + (s > 0 ? 0 : Math.PI)));
      const bend = call * .74;
      // Beaten, it goes down on one knee.
      thigh.rotation.x = -.06 - .5 * step * run - bend + (s > 0 ? -.25 : .25) * (draw * .6 + hurl) + stun * (s > 0 ? -1.27 : .12);
      thigh.rotation.z = s * (.05 + .1 * call);
      shin.rotation.x = .12 + run * (.12 + .75 * rise) + bend * 1.9 + .2 * (draw + hurl) + stun * (s > 0 ? 1.2 : 1.36);
      foot.rotation.x = -thigh.rotation.x - shin.rotation.x;
    }
    for (const { shoulder, elbow, hand, claws, spell, s } of arms) {
      const main = s > 0;
      shoulder.rotation.x = -.24 + .3 * step(s, pace) * run + .05 * breathe - call * .25 - lift * 2.5
        - (main ? draw * 2.7 : draw * .9) - hurl * (main ? 1.15 : -.3) + .3 * stun;
      shoulder.rotation.z = s * (.17 + .5 * call + .42 * lift + (main ? .35 * draw : .25 * draw) + .35 * flinch);
      elbow.rotation.x = -.62 - .08 * breathe - .2 * call + .2 * lift - (main ? .7 * draw - .45 * hurl : .2 * draw);
      elbow.rotation.z = -s * .12;
      hand.rotation.x = -.1 - .5 * call - .7 * lift + (main ? -.5 * draw + .5 * hurl : 0);
      hand.rotation.z = s * .1 * Math.sin(t * 1.6 + s);
      for (const { finger, end, x } of claws) {
        finger.rotation.z = x * (.1 + .24 * (load + strike));
        finger.rotation.x = -.18 - .12 * Math.sin(t * 2.2 + x * 2) - .25 * load;
        end.rotation.x = -.45 + .1 * Math.sin(t * 2.7 + x) - .3 * load + .4 * strike;
      }
      const power = (main ? draw : 0) + (raising ? load * .7 : 0);
      spell.visible = power > .04;
      spell.scale.setScalar(Math.max(.01, power * (1.05 + .18 * Math.sin(t * 31))));
      spell.rotation.set(t * 5, t * 7, 0);
    }
  };
};

const step = (s: number, pace: number) => Math.sin(pace + (s > 0 ? Math.PI : 0));
