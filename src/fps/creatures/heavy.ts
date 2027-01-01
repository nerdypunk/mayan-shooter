import { bone, clot, glass, joint, muscle, pit, raw, shade, sides, twitch, type Sculpt } from "./rig";
import { ash, strokes, tooth } from "./heavyStrokes";

// A skinless giant used as an incense burner: the crater in its back smokes, and its ribs are the
// grate over the fire. Its right arm has set into rock; it wears the heads of those it caught.
export const heavy: Sculpt = model => {
  const { box, bar, curve, brawn } = strokes(model);
  const basalt = 0x17120f, rock = 0x2b2320, scab = 0x3a1a18, lava = 0xa83409, core = 0xc86c14;
  const meat = [muscle, 0x3f1216, clot, 0x521b1b];
  const body = joint(model.root, 0, 13, 0);

  box(body, pit, 0, -4, -.6, 9, 7, 6.4);
  box(body, pit, 0, 1.6, -1, 12, 9, 7.6, 0, .12);
  box(body, clot, 0, 5.6, -2.4, 14.5, 6, 7.6, 0, .25);

  // The furnace, behind a crust that has split.
  model.weakPoint = joint(body, 0, 0, 7.1);
  box(body, pit, 0, -.2, 3.6, 8, 8.4, 2, .785);
  box(body, lava, -.2, -.3, 4.9, 4, 6.2, 1.4, -.25, 0, true);
  box(body, core, .3, .1, 5.7, 2, 4, 1, .3, 0, true);
  bar(body, basalt, [-2.2, 2.2, 5.9], [.8, -.3, 6.5], .9, .8);
  bar(body, basalt, [1.9, 2.5, 5.8], [1, -2.9, 6], .7, .8);
  bar(body, basalt, [-2.1, -1.6, 5.8], [1.6, -2.2, 6.1], .75, .8);
  model.leak(body, -.5, -3.4, 6.4, 8.5);
  model.leak(body, -1, 11, -4, 9, true);

  // The crater: shards of basalt pushed up through the back, tallest behind.
  for (let i = 0; i < 11; i++) {
    const a = (i - 5) / 11 * Math.PI * 2 + Math.PI, back = .5 - .5 * Math.cos(a);
    const x = Math.sin(a), z = Math.cos(a), h = 1.2 + back * 3.6 + 4.4 * Math.abs(Math.sin(i * 2.1 + .6)) * (.35 + back * .65);
    const lean = .9 * Math.sin(i * 3.7);
    curve(body, i % 3 ? basalt : rock, [[x * 4.4, 5.8, -3.6 + z * 3.2], [x * 5.3, 7.4 + h * .35, -3.9 + z * 4],
      [x * 6 + lean * .4, 7.6 + h * .72, -4.1 + z * 4.9], [x * 6.5 + lean, 7.8 + h * 1.15, -4.3 + z * 6]], 3.5, 1.15, .7);
    if (i % 3 === 1) bar(body, lava, [x * 3.7, 7.4, -3.6 + z * 2.8], [x * 4, 8.6 + h * .3, -3.7 + z * 3], .5, .5, true);
  }
  box(body, pit, 0, 8.4, -3.8, 7, 1.6, 5.6);
  box(body, lava, .4, 9.2, -3.9, 3.6, .5, 2.6, .1, .15, true);

  // Spine and the slabs grown over it.
  for (let i = 0; i < 6; i++) {
    const y = 5.4 - i * 2.1, z = -6.8 + i * .62;
    box(body, i % 2 ? shade : ash, .25 * Math.sin(i * 2), y, z, 2.2, 1.5, 2, .12 * Math.sin(i * 3), .2);
    curve(body, ash, [[0, y + .2, z - .6], [.3 * Math.sin(i), y - .5, z - 2.1 - .6 * (i % 2)]], 1, .8);
  }

  const skull = joint(body, 0, 5.9, 5.5);
  box(skull, pit, 0, .8, .6, 5, 4, 4.4);
  box(skull, ash, .2, 3.3, -.4, 3.5, 2.2, 4.6, .06, .22);
  box(skull, shade, 1.9, 2.8, -.7, 2.6, 2.3, 4.3, -.62, .12);
  box(skull, ash, -1.9, 2.7, -.8, 2.5, 2.3, 4.4, .7, .1);
  box(skull, shade, 0, 2, -2.4, 4.6, 3, 2, 0, .5);
  box(skull, rock, -.9, 4, -1.4, 2, 1.1, 3, .3, .3);
  bar(skull, pit, [1.5, 4.6, .4], [.6, 2.6, 2.6], .5, .5);
  bar(skull, lava, [1.45, 4.5, .6], [.9, 3.2, 2.2], .2, .36, true);
  box(skull, shade, 0, -.3, 2.6, 3.9, 1.3, 2.4, .05, -.1);
  bar(skull, ash, [0, 2.1, 2.9], [0, .9, 3.9], 1.1, 1);
  for (const s of sides) bar(skull, pit, [s * .45, .9, 3.7], [s * .8, -.1, 3.8], .7, .6);
  for (let i = -2; i <= 2; i++) if (i !== 1)
    curve(skull, i % 2 ? tooth : bone, [[i * .8, -.6, 3.5], [i * .82, -1.5, 3.9], [i * .8, -2.1 - .5 * (i & 1), 3.7]], .72, .42);
  const jaw = joint(skull, 0, -.6, -.4);
  curve(jaw, shade, [[-3.1, .7, .3], [-2.8, -1.8, 1.4], [-1.7, -2.5, 4.3], [0, -2.6, 4.9]], 1.7, 1.5);
  curve(jaw, ash, [[3.1, .7, .3], [2.8, -1.8, 1.4], [1.7, -2.5, 4.3], [0, -2.6, 4.9]], 1.7, 1.5);
  box(jaw, pit, 0, -1.9, 2.6, 3.8, 1, 3.6);
  bar(jaw, raw, [.2, -1.3, 1.4], [-.4, -1.5, 4.2], 1.5, .6);
  for (let i = -1; i <= 1; i++) curve(jaw, tooth, [[i * .9, -2, 4.9], [i * .95, -1, 5.3], [i * .9, -.5, 5.1]], .7, .4);

  const heads: { knot: ReturnType<typeof joint>; s: number }[] = [];
  const limbs = sides.map(s => {
    curve(skull, ash, [[0, 1.9, 3.1], [s * 1.7, 2.1, 3.1], [s * 3.4, 3.3, 1.5]], 1.5, 1.3);
    box(skull, core, s * 1.5, 1.05, 2.75, .8, .34, .4, s * .42, 0, true);
    curve(skull, ash, [[s * .9, .1, 3.3], [s * 2.5, .2, 2.5], [s * 3.3, 1.3, .2]], 1.1, 1.1);
    brawn(skull, meat, [s * 2.9, 2.2, -.2], [s * 2.6, -2, 1.3], 1.3, 3);
    // Tusks: the right one broke long ago.
    curve(jaw, bone, [[s * 2, -2.3, 4], [s * 3.3, -1, 5.5], ...(s < 0 ? [[-3.9, 1.5, 6], [-3.4, 3.4, 5.5]] as const : [[3.5, .2, 5.8]] as const)], 1.35, .7);
    // Ear spool, and the torn lobe where the other was.
    if (s < 0) {
      for (const roll of [0, .785]) box(skull, 0x26302c, -4, .8, -.1, 1.1, 3, 3, 0, roll);
      box(skull, pit, -4.5, .8, -.1, .5, 1.3, 1.3, 0, .4);
    } else bar(skull, raw, [3.4, 1.4, -.4], [3.9, -1, -.6], .7, .8);

    // Neck and shoulders swallow the head.
    brawn(body, meat, [s * 1.4, 6.2, 3], [s * 7.4, 6.6, -1], 3.4, 4);
    brawn(body, meat, [s * 1.8, 8, -4], [s * 8, 5.4, -1.6], 4, 4);
    brawn(body, meat, [s * 7.6, 5, 1], [s * 1.8, 3.4, 4.8], 3.8, 4);
    brawn(body, meat, [s * 7.2, 4, -2.4], [s * 2.6, -5, -2.8], 3.8, 3);
    brawn(body, meat, [s * 4.2, -1, 2.4], [s * 2.6, -6.6, 2.6], 2.6, 3);
    for (let i = 0; i < 4; i++) {
      const y = 3 - i * 1.95, w = 1 - i * .09, short = s > 0 && i === 1;
      curve(body, i % 2 ? ash : shade, [[s * 6.6 * w, y + 1.3, -.4], [s * 6.5 * w, y + .5, 3.2], [s * 4.5 * w, y - .2, 5.9],
        ...(short ? [] : [[s * 2.1 * w, y - .7, 7.1]] as const)], 1.35, .9);
      if (!short) curve(body, bone, [[s * 2.4 * w, y - .6, 7], [s * 1.4 * w, y - 1.3 + .2 * i, 7.5]], .9, .7);
      bar(body, scab, [s * 6.3 * w, y - .5, 1.6], [s * 4 * w, y - 1.2, 5.1], 1, .8);
    }
    for (let i = 0; i < 4; i++) {
      const y = 4.4 - i * 2.4;
      box(body, i % 2 ? basalt : rock, s * (3.7 - i * .3), y, -5.9 + i * .5, 4.3, 3.3, 1.9, s * (.3 - i * .22), .25);
    }
    bar(body, lava, [s * 2, 3.4, -6.4], [s * 4.8, 1.2, -6], .3, .7, true);

    // Rope belt and trophy heads, hung by the hair.
    for (let i = 0; i < 5; i++) {
      const a = i * .62 + .05, b = a + .6;
      const on = (u: number, y: number) => [s * Math.sin(u) * 5.6, y, Math.cos(u) * 4.6 - .4] as const;
      bar(body, 0x4a3526, on(a, -5.6), on(b, -6.4), .8, .9);
      bar(body, 0x35241b, on(a, -6.5), on(b, -5.7), .8, .9);
    }
    for (const [x, z, size] of s < 0 ? [[-3.9, 4, 1], [-5.7, -.4, .85]] : [[1.3, 5, .9], [5.5, 1.6, 1]]) {
      const knot = joint(body, x, -6.4, z);
      knot.rotation.y = Math.atan2(x, z) * .8;
      heads.push({ knot, s });
      const head = joint(knot, 0, -2.3, .3);
      head.scale.setScalar(size);
      bar(knot, 0x0d0908, [0, .3, 0], [0, -1.4, .2], .7, .8);
      box(head, ash, 0, .5, 0, 2.3, 1.8, 2.5, .1, .1);
      box(head, shade, 0, -.7, .5, 1.6, 1.3, 1.6, .1);
      for (const e of sides) box(head, pit, e * .58, .3, 1.2, .72, .7, .4, e * .3);
      box(head, pit, 0, -.85, 1.25, 1.1, .5, .3, .1);
      box(head, tooth, 0, -.6, 1.35, 1.1, .3, .22, .1);
    }
    for (let i = 0; i < 2; i++) bar(body, i ? scab : clot, [s * (1.2 + i * 2), -6, 3.6 - i], [s * (1 + i * 2.2), -11 + i * 1.8, 3.9 - i], 1.7, .4);

    const leg = joint(model.root, s * 3.7, 8, -.4);
    brawn(leg, meat, [0, .6, 0], [s * 1.5, -3.1, 2], 4.6, 4);
    bar(leg, pit, [0, 0, -.6], [s * 1.4, -3, 1.2], 3.4);
    const shin = joint(leg, s * 1.5, -3.1, 1.7);
    box(shin, rock, 0, .2, 1, 3.3, 2.8, 1.9, s * .15, -.3);
    bar(shin, shade, [0, 1.4, 1.8], [0, -.6, 2.1], 1.2);
    brawn(shin, meat, [0, .2, 0], [0, -3.6, -1.8], 3.4, 3);
    bar(shin, basalt, [s * .6, -.6, 1], [s * .2, -3.9, -.2], 2, 1.4);
    box(shin, pit, 0, -4.1, -.2, 4.2, 1.7, 5, 0, .16);
    for (let i = -1; i <= 1; i++) curve(shin, i ? shade : ash, [[i * 1.4, -3.7, 1.6], [i * 1.8, -3.9, 3.5], [i * 1.9, -4.8, 4.9]], 1.5, .8);

    const arm = joint(body, s * 7.9, 4.8, -.6);
    const stoneArm = s > 0;
    brawn(arm, meat, [-s * 1.2, 1.4, -.4], [s * 2.2, -4, .4], 5.6, 5);
    brawn(arm, meat, [s * .4, -1, .4], [s * 2.6, -7.4, .2], 4.2, 4);
    bar(arm, pit, [0, 0, 0], [s * 2.4, -7, 0], 3.2);
    for (let i = 0; i < 3; i++) {
      box(arm, i % 2 ? rock : basalt, s * (.6 + i * 1.15), 3.1 - i * 1.5, -.4 + .7 * Math.sin(i * 2), 4.8 - i * .5, 1.8, 6 - i * .7, -s * (.35 + i * .25), .1 - i * .1);
      const h = (stoneArm ? [4.4, 2.2, 3.1] : [2, 3.4, 1.4])[i];
      curve(arm, stoneArm ? basalt : ash, [[s * (.9 + i * 1.2), 3.4 - i * 1.4, -1.6 + i * 1.3], [s * (1.9 + i * 1.5), 3.6 + h * .7 - i * 1.3, -2 + i * 1.3],
        [s * (2.3 + i * 1.9), 3.8 + h - i * 1.4, -3 + i * 1.3], [s * (2.2 + i * 2), 4.3 + h * 1.35 - i * 1.4, -4.2 + i * 1.3]], 2, .7);
    }
    const elbow = joint(arm, s * 2.6, -7, 0);
    curve(elbow, ash, [[0, .8, -1], [s * .4, .2, -2.9], [s * .6, 1.3, -4.3]], 1.9, .9);
    if (stoneArm) {
      brawn(elbow, meat, [0, .8, 0], [.3, -4, 1], 4.2, 3);
      bar(elbow, basalt, [0, -.6, .2], [.5, -8.6, 1.6], 5, 5.2);
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4, y = -1.6 - i * .72, r = 2.4 + i * .05, w = 2 + .8 * Math.sin(i * 1.9);
        const flare = 1 + 1.3 * Math.abs(Math.sin(i * 2.3));
        bar(elbow, i % 3 ? rock : basalt, [Math.sin(a) * r + .2, y + 2.3, Math.cos(a) * r + .6],
          [Math.sin(a) * (r + flare) + .5, y - 1.5 - flare * .5, Math.cos(a) * (r + flare) + 1.5], w, 1.5);
      }
      for (const [a, y] of [[.5, -4.2], [-.7, -6.5], [2, -6], [1.3, -8]]) bar(elbow, lava,
        [Math.sin(a) * 3.9 + .4, y + 1.1, Math.cos(a) * 3.9 + 1.2], [Math.sin(a + .25) * 3.9 + .4, y - 1, Math.cos(a + .25) * 3.9 + 1.4], .32, .5, true);
      for (let i = 0; i < 4; i++) curve(elbow, i % 2 ? glass : basalt, [[-1.8 + i * 1.5, -7.6, 3], [-2.3 + i * 1.7, -9.3, 4.8], [-2.6 + i * 1.9, -9.9 - .3 * (i % 2), 6.6], [-2.6 + i * 1.9, -9.4, 8 + .6 * (i % 2)]], 2.2, .75);
      curve(elbow, glass, [[2.6, -4.4, 1], [5, -5, 1.2], [6.2, -6.6, 1.5]], 1.9, .9);
      curve(elbow, basalt, [[2.8, -7, .6], [5, -8.2, .8], [5.6, -9.6, 1.4]], 1.8, .9);
    } else {
      brawn(elbow, meat, [0, 1, 0], [-.2, -6.4, 1.4], 4.8, 5);
      bar(elbow, pit, [0, 0, 0], [-.2, -6, 1.2], 2.6);
      bar(elbow, ash, [-1.3, -.6, 1.3], [-.9, -6.2, 2.6], .9, .8);
      box(elbow, clot, -.2, -7.3, 1.9, 4.2, 3, 3.4, .1, -.25);
      for (let i = 0; i < 3; i++) bar(elbow, i % 2 ? scab : muscle, [-1.5 + i * 1.3, -5.8, 2.8], [-1.9 + i * 1.5, -8.2, 3.9], 1.1, .9);
      for (let i = 0; i < 4; i++) {
        const x = -1.9 + i * 1.3, n = i === 2 ? .55 : 1;
        bar(elbow, i % 2 ? muscle : clot, [x, -8, 2.7], [x * 1.25, -9.9, 4.3], 1.25, 1.3);
        curve(elbow, i % 2 ? tooth : bone, [[x * 1.25, -9.5, 4.2], [x * 1.35, -9.5 - 1.2 * n, 4.2 + 1.9 * n], [x * 1.35, -9.5 - 2.9 * n, 4.2 + 2.4 * n]], 1.05, .5);
      }
      curve(elbow, bone, [[1.9, -7, 2.6], [3, -8.3, 4], [2.6, -9.8, 4.8]], 1.3, .6);
      for (let i = 0; i < 2; i++) bar(elbow, 0x4a3526, [-2.4, -4.6 - i, .1], [2, -5 - i * .8, 3], .7, 1);
    }
    return { s, leg, shin, arm, elbow };
  });

  return ({ t, stride, run, breathe, load, strike, flinch, stun }) => {
    const stomp = stride * .71;
    body.position.y = 13 + .27 * breathe + .75 * run * Math.abs(Math.cos(stomp)) + .9 * load - 2.3 * strike - 3.6 * stun;
    body.position.z = -1.2 * load + 1.4 * strike;
    body.rotation.x = .1 - .3 * load + .36 * strike - .2 * flinch + .26 * stun;
    body.rotation.y = .09 * run * Math.sin(stomp);
    body.rotation.z = .19 * flinch + .06 * run * Math.sin(stomp);
    skull.rotation.x = .02 - .08 * breathe - .1 * load - .2 * strike + .3 * stun;
    skull.rotation.z = -.08 + stun * Math.sin(t * 3) * .2 + .16 * twitch(t);
    skull.rotation.y = .13 * Math.sin(t * 1.3) - .2 * twitch(t);
    jaw.rotation.x = .07 + .05 * breathe + .42 * load + .34 * strike + .22 * stun + .12 * twitch(t);
    for (const { knot, s } of heads) {
      knot.rotation.x = .07 * Math.sin(t * 1.9 + s) + run * .3 * Math.sin(stomp * 2 + s) - .3 * load + .35 * strike;
    }
    for (const { s, leg, shin, arm, elbow } of limbs) {
      const step = Math.max(0, s * Math.sin(stomp)) * run, swing = s * Math.cos(stomp) * run;
      leg.position.y = 8 + step * 2.2 - 1.6 * stun;
      leg.rotation.x = .5 * swing - .25 * strike - .35 * stun;
      shin.rotation.x = .45 * step - .2 * swing + .25 * strike + .45 * stun;
      arm.rotation.x = -.1 + .07 * breathe - .4 * swing - load * 2.5 - .7 * strike + .1 * stun;
      arm.rotation.z = s * (.1 + load * .3 - .16 * strike + .22 * stun);
      arm.position.y = 4.8 + 1.2 * load + 3 * stun;
      elbow.rotation.x = -.34 - .1 * breathe - .25 * step - .35 * load + .2 * strike - .25 * stun;
    }
  };
};
