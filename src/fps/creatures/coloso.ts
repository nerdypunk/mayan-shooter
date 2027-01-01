import { bone, bronze, glass, gold, joint, muscle, pit, raw, shade, sides, slate, stone, twitch, type Sculpt } from "./rig";

export const coloso: Sculpt = model => {
  const box = model.box.bind(model);
  const jade = 0x1b2021, scale = 0x22161e, fire = 0x861505, hot = 0x935008, soul = 0x08614a;
  const body = joint(model.root, 0, 22, 0);
  box(body, glass, 0, -6, 0, 14, 15, 11);
  box(body, slate, 0, 1, 0, 21, 13, 14);
  box(body, scale, 0, 5, -1, 24, 9, 13);
  box(body, glass, 0, 8, -2, 17, 8, 12);
  box(body, bronze, 0, -8.6, 0, 17, 3, 13);
  box(body, gold, 0, -7.3, 0, 17.5, .55, 13.6);
  box(body, muscle, -.7, -9, 6.9, 6.7, 6.7, 1.1, .31);
  box(body, pit, 0, -9, 7.61, 4.64, 6.64, .87, -.21);
  for (let i = 0; i < 5; i++) {
    const h = 6 + Math.sin(i * 8.13) * 2.67;
    box(body, i % 2 ? bronze : muscle, (i - 2) * 1.18, -9 - h * .39, 8.16, 1.31, h, 1.31, .23 * Math.sin(i * 2), .19);
    box(body, i % 2 ? raw : shade, (i - 2) * 1.21, -10 - h * .33, 8.83, .61, h * .66, 1.19, .41 * Math.cos(i), .23);
  }
  model.leak(body, -1.74, -13.2, 9.1, 8);
  model.leak(body, 6.83, 11.38, -3.1, 12.4, true);
  model.leak(body, -5.71, 10.14, -2.1, 10.41, true);
  const skull = joint(body, 0, 10.1, 4.15);
  box(skull, glass, 0, .51, 0, 11, 9, 8.41);
  box(skull, slate, 0, 2.37, 1, 12, 6, 6.21, .13);
  box(skull, pit, 0, -2.29, 3.31, 9, 6.8, 4.4);
  box(skull, muscle, 0, -3.33, 5.53, 6.9, 4.1, .69, .26);
  box(skull, fire, -.36, -3.94, 5.91, 2.21, 4.2, .71, -.28, 0, true);
  box(skull, hot, .72, -3.63, 6.31, .72, 3.67, .41, .29, 0, true);
  box(skull, glass, 0, -.61, 5.96, 4.46, 3.11, 2.45, .08);
  box(skull, shade, -.74, -.39, 7.14, 1.47, 2.61, .72, -.37);
  box(skull, raw, .74, -1.72, 7.12, 3.62, 1.02, 1.21, .24);
  const jaw = joint(skull, 0, -4.96, 2.2);
  box(jaw, glass, 0, 0, 2.72, 9, 2.21, 7.51, -.12);
  box(jaw, muscle, 0, .65, 5.24, 7.9, 1.47, 2.89, -.11);
  box(jaw, raw, -1.4, .61, 6.49, 2.38, 1.18, 3.53, .14, .29);
  box(jaw, muscle, -2.02, -.82, 8.49, 1.58, 3.5, 1.12, -.42, -.37);
  model.leak(jaw, -2.54, -2.16, 8.78, 13.4);
  for (let i = -3; i <= 3; i++) {
    const fang = 1.52 + Math.sin(i * 4.31) * .93;
    if (i !== -1) box(skull, bone, i * .98, -1.81 - fang * .48, 7.18, .71, fang, 1.32, i * .12, .21);
    if (i !== 1) box(jaw, shade, i * 1.09, 1.35, 5.82, .83, 3.42 - fang, .95, -i * .12, -.19);
  }
  model.weakPoint = joint(skull, 0, 1.84, 5);
  model.secondPoint = joint(body, 0, -.1, 10.1);
  const brow = joint(skull, 0, 2.5, 5.52);
  const heart = joint(body, 0, -.1, 8.7);
  for (const { pivot, size } of [{ pivot: brow, size: 3.29 }, { pivot: heart, size: 6.9 }]) {
    box(pivot, pit, 0, 0, -1, size * 1.26, size * 1.26, 2, .785);
    box(pivot, fire, 0, 0, -.16, size * .48, size * .83, 1.4, .46, 0, true);
    box(pivot, hot, 0, 0, .73, size * .25, size * .65, .77, -.27, 0, true);
    box(pivot, 0xa66622, 0, 0, 1.15, size * .12, size * .42, .62, .11, 0, true);
    box(pivot, muscle, size * -.35, size * .12, 1.21, size * .21, size * .74, .94, -.51);
    box(pivot, raw, size * .31, size * -.11, 1.21, size * .18, size * .83, .92, -.36);
  }
  const halo = joint(body, 0, 9.1, -5.4);
  const motes = Array.from({ length: 14 }, (_, i) => {
    const spark = joint(body, 0, 0, 0);
    box(spark, i % 2 ? fire : hot, 0, 0, 0, 1.27, 1.27, 1.27, .72, .54, true);
    return spark;
  });
  const rays = Array.from({ length: 17 }, (_, i) => {
    const spoke = joint(halo, 0, 0, 0);
    spoke.rotation.z = Math.PI * (i - 8) / 14;
    const ray = joint(spoke, 0, 11, 0);
    box(ray, bronze, 0, -.86, 0, 2.56, 4.9, 2.41);
    box(ray, i % 2 ? glass : jade, 0, -.62, .96, 2.25, 4.25, 1.93);
    box(ray, shade, 0, 1.53, .61, 1.36, 3.8, 2.1, .31);
    box(ray, i % 2 ? fire : soul, 0, .45, 2.08, .26, 1.88, .44, .24, 0, true);
    if (!(i % 2)) box(ray, bone, -1, 3.32, .44, .72, 2.33, 1.27, .69);
    return ray;
  });
  const limbs = sides.map(s => {
    box(skull, pit, s * 3.52, .59, 4.91, 4.13, 2.71, 2.05, s * .46);
    box(skull, soul, s * 3.94, .37, 6.41, 1.19, .31, .58, s * .57, 0, true);
    box(skull, glass, s * 4.31, 1.81, 5.96, 5.12, 1.86, 2.41, s * .51);
    box(skull, slate, s * 5.16, -.87, 4.92, 2.6, 2.32, 2.71, s * .39);
    box(skull, shade, s * 4.46, -2.11, 6.24, 2, 2.11, 2.51, -s * .19);
    box(skull, bone, s * 4.26, -4.51, 7.38, 1.43, 5.2, 1.72, s * .09, -.21);
    box(skull, s > 0 ? bone : raw, s * 4.24, -7.42, 7.71, .82, s > 0 ? 3.21 : 1.38, 1, -s * .39, .51);
    box(skull, bronze, s * 6.11, 2.5, 1, 2.6, 5.91, 5.71, -s * .28);
    box(skull, glass, s * 7.96, 4.69, 1.3, 3.41, 6.34, 3.41, -s * .63, -.27);
    box(skull, jade, s * 9.47, 6.73, .71, 3.88, 1.21, 3.97, -s * .63, -.27);
    box(skull, bone, s * 10.34, 8.68, .12, 2.31, 5, 2.45, -s * .27, -.28);
    if (s > 0) box(skull, bone, s * 10.46, 11.8, -.92, 1.2, 2.91, 1.48, s * .26, -.49);
    else box(skull, muscle, -10.74, 10.63, -.41, 1.84, 1.34, 1.96, -.45, -.31);
    const lid = joint(skull, s * 1.61, 2.46, 7.5);
    box(lid, glass, 0, 0, 0, 3.22, 4.95, 1.34);
    box(lid, bronze, s * .03, 0, .67, 2.64, 4.42, .8);
    box(lid, slate, s * .26, -.19, 1.23, 1.85, 4.43, .86, .41 * s);
    box(lid, muscle, -s * .88, .16, 1.61, .56, 4.83, .74, .29 * s);
    const cage = joint(body, s * 3.6, -.1, 10.36);
    box(cage, glass, 0, 0, -.24, 7.18, 10.51, 1.47);
    for (let i = 0; i < 4; i++) {
      const y = 3.82 - i * 2.56;
      box(cage, i % 2 ? scale : slate, s * .26, y, .12, 7.54, 2.3, 2.1);
      box(cage, shade, s * 1.74, y, 1.14, 6.78, 1.31, 1.87, s * (.53 - i * .09));
      box(cage, bone, -s * 2.24, y - .71, 1.86, s < 0 && i === 1 ? 1.43 : 3.53, .97, 1.59, s * .15);
      box(cage, fire, s * .34, y + .51, 1.49, 2.17, .23, .66, s * .44, 0, true);
      box(cage, muscle, s * 3.4, y - .46, 2.13, 1.21, 3.67, 1.1, s * .16);
      box(body, jade, s * (7.6 + i * .31), -5 + i * 3, -5.5, 5.4, 2.5, 5.64, s * .32);
      box(body, bronze, s * 5.77, -8.71 - i * 1.46, 6.45, 3.89, 1.41, 2, s * .21);
    }
    const leg = joint(model.root, s * 5.51, 11, .1);
    box(leg, glass, 0, -2, 0, 7.15, 10.6, 8, s * .15);
    box(leg, slate, s * .86, -5.51, .17, 7.44, 7.84, 9);
    box(leg, scale, s * .86, -6.6, .17, 7.88, 3.88, 9.39);
    box(leg, gold, s * .86, -7.73, .17, 8.19, .76, 9.73);
    box(leg, stone, s * .43, -3.71, 4.11, 5.31, 5.31, 2, .785);
    box(leg, glass, s * .43, -3.71, 5.11, 3.56, 3.56, 1.41, .785);
    box(leg, hot, s * .43, -3.71, 6, 1.31, 1.31, .65, .785, 0, true);
    box(leg, glass, s * 1.14, -9.54, 1, 8.59, 3.34, 12.35);
    const arm = joint(body, s * 11, 4.7, 0);
    box(arm, glass, s * 3.33, -5, 0, 7.5, 14, 8, s * .29);
    box(arm, bronze, s * 2.14, 1, 0, 10.21, 7.3, 12.26, s * .26);
    box(arm, scale, s * 2.14, 2.7, 0, 10.87, 6.83, 13.25, s * .26);
    box(arm, gold, s * 2.14, 1.14, 0, 11.24, .86, 13.77, s * .26);
    box(arm, glass, s * 2.14, 4.62, 0, 11.19, 3.22, 13.7, s * .26);
    box(arm, muscle, s * 2.14, 2.4, 7, 5.23, 6.23, 1.51, s * .53);
    box(arm, pit, s * 2.14, 2.4, 7.92, 3.2, 6.2, .92, s * .48);
    box(arm, soul, s * 2.14, 2.4, 8.55, .4, 4.55, .52, s * .54, 0, true);
    box(arm, soul, s * 3.97, 2.83, 8.49, .29, 2.51, .37, s * .21, 0, true);
    box(arm, shade, s * 2.51, 2.81, 8.81, 4.73, .72, .98, s * .24);
    model.leak(arm, s * 2.46, -.48, 8.53, 12);
    const fist = joint(arm, s * 5.52, -10, -.6);
    box(fist, slate, 0, -4, 0, 8.2, 11.1, 9.74);
    box(fist, jade, 0, -4, .84, 8.61, 6.52, 9.52);
    for (const y of [-1.21, -7.22]) {
      box(fist, bronze, 0, y, .33, 9.44, 2.11, 11);
      box(fist, gold, 0, y + .45, .33, 9.58, .51, 11.22);
    }
    box(fist, glass, 0, -10, .41, 9.61, 5.74, 10.17);
    box(fist, stone, -s * 4.79, -10.61, 3, 3.45, 6.33, 4.7, -s * .25);
    for (let i = -1; i <= 1; i++) {
      box(leg, shade, s * 1.14 + i * 2.82, -9.8, 7.33, 2.42, 2.65, 3.8, 0, .22);
      box(arm, stone, s * 5, 7, i * 4.74, 3.9, 5.77, 3.54, -s * .69);
      box(arm, glass, s * 7.4, 9.81, i * 4.74, 2.2, 4.23, 2.25, -s * .74);
      box(fist, glass, i * 2.48, -4, 5.48, 1.8, 4.37, 1.67);
      box(fist, i ? fire : hot, i * 2.48, -4, 6.42, .29, 2.82 + i * .7, .55, s * (.31 + i * .17), 0, true);
      box(fist, stone, i * 3.18, -12.35, 3.81, 2.86, 6.96, 5.44, i * -.14, -.19);
      box(fist, shade, i * 3.53, -14.61, 6.22, 1.88, 4.57, 2.91, i * .15, .31);
      box(fist, bone, i * 3.36, -16.08, 5.12, .91, 3.74 - i * .7, 1.29, i * .23, .94);
    }
    return { s, arm, fist, leg, cage, lid };
  });
  return ({ t, run, stride, breathe, load, strike, flinch, stun, phase, exposed, move }) => {
    const wave = move === 1, rain = move === 2, summon = move === 3;
    const step = stride * (.41 + .047 * phase);
    const browOpen = exposed?.[0] ?? (phase >= 2 || load > 0 || !!stun);
    const heartOpen = exposed?.[1] ?? (phase === 3 || (phase === 2 && load > 0) || !!stun);
    const rage = (phase - 1) * .5;
    body.position.y = 22 + .34 * breathe + run * Math.abs(Math.sin(step)) * .78 - strike * 2.7 - stun * 2.4;
    body.rotation.z = .055 * run * Math.cos(step) - flinch * .069;
    body.rotation.x = -.09 * load + strike * .19 - .04 * flinch;
    skull.rotation.x = .08 + .061 * breathe - .27 * load + .14 * strike + stun * .09;
    skull.rotation.z = -.08 + .12 * twitch(t * .67);
    skull.rotation.y = .09 * Math.sin(t * 1.62) - .16 * twitch(t);
    jaw.rotation.x = .27 + .09 * breathe + rage * .17 + load * .51 + strike * .41;
    jaw.rotation.z = .11 * twitch(t + .21);
    halo.rotation.z = Math.sin(t * (1 + rage)) * .12 + rage * .21;
    motes.forEach((spark, i) => {
      spark.visible = (rain || summon) && load > 0;
      if (!spark.visible) return;
      const arc = t * 3.8 + i * Math.PI / 7;
      const radius = summon ? 18 - 10 * load : 13;
      spark.position.set(radius * Math.cos(arc), (summon ? -19 + load * 17 : 18 + load * 6) + 1.4 * Math.sin(arc * 3),
        5 + radius * Math.sin(arc));
      spark.scale.setScalar(load * (1 + i % 3 * .34));
      spark.rotation.y = arc;
    });
    rays.forEach((ray, i) => {
      ray.position.y = 10.1 + 1.5 * rage + load + .42 * Math.sin(t * 3.1 + i);
      ray.rotation.x = rage * .36 + .36 * strike;
    });
    for (const { s, arm, fist, leg, cage, lid } of limbs) {
      lid.position.x = s * (1.61 + (browOpen ? 3.24 : 0));
      lid.position.y = 2.46 + (browOpen ? 2.04 : 0);
      lid.rotation.z = browOpen ? s * .55 : 0;
      cage.position.x = s * (3.6 + (heartOpen ? 4.69 : 0));
      cage.rotation.y = heartOpen ? s * .54 : 0;
      cage.rotation.z = heartOpen ? s * .22 : 0;
      leg.position.y = 11 + run * Math.max(0, s * Math.sin(step)) * 2.98;
      leg.rotation.x = s * .38 * run * Math.cos(step);
      const lift = wave ? .72 : rain ? 2.63 : summon ? .48 : 1.91;
      const spread = wave ? 1.31 : rain ? .71 : summon ? -.08 : .44;
      arm.rotation.x = -.16 - .2 * rage - .48 * s * run * Math.cos(step) - lift * load - (rain ? 1.93 : .43) * strike;
      arm.rotation.z = s * (.075 + .04 * breathe + load * spread + stun * .3 + (summon ? .82 : 0) * strike);
      fist.rotation.x = -.23 - load * .54 + strike * .39;
      fist.rotation.z = -s * (.09 + .24 * rage + .42 * strike);
    }
  };
};
