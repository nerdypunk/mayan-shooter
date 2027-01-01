// Every sound effect, as a recipe. Each is baked a few times with different seeds so repeats differ.
// `db` is how loud its loudest moment is: the whole mix is decided in this one column.
import { crush, drive, filter, level, mix, noise, random, room, silence, tone, type Curve, type Samples } from "./dsp";

interface Recipe {
  db: number;
  len: number;
  /** Different takes to choose from (default 1). */
  takes?: number;
  make(out: Samples, rand: () => number, take: number): void;
}

/** A throat: a buzzing source with breath, shaped by two resonances that move. */
interface Voice {
  len: number;
  pitch: Curve;
  /** Mouth resonances (Hz). */
  f1: Curve;
  f2: Curve;
  /** 0 clean … 1 torn. */
  rough: number;
  breath: number;
  attack?: number;
  decay?: number;
}
function throat(out: Samples, rand: () => number, v: Voice, at = 0) {
  const src = silence(v.len);
  const bend = 0.94 + rand() * 0.12;
  const pitch = typeof v.pitch === "function" ? v.pitch : typeof v.pitch === "number" ? () => v.pitch as number : (k: number) => (v.pitch as number[])[0] * ((v.pitch as number[])[1] / (v.pitch as number[])[0]) ** k;
  // The pitch trembles: a slow random walk on top of a fast flutter.
  let drift = 0;
  const wobble = (k: number) => {
    drift = drift * 0.995 + (rand() - 0.5) * 0.02 * v.rough;
    return pitch(k) * bend * (1 + drift + 0.06 * v.rough * Math.sin(k * v.len * 170));
  };
  const shape = { len: v.len, attack: v.attack ?? 0.02, decay: v.decay };
  tone(src, { ...shape, freq: wobble, wave: "saw", gain: 0.6, fm: { ratio: 0.5, depth: v.rough * 0.9 } });
  noise(src, { ...shape, rand, freq: 5000, gain: v.breath });
  const a = filter(src.slice(), "band", v.f1, 3);
  const b = filter(src.slice(), "band", v.f2, 4);
  const low = filter(src, "low", 260);
  const all = silence(v.len);
  mix(all, a, 1.6);
  mix(all, b, 1.1);
  mix(all, low, 0.5);
  mix(out, drive(all, 1 + v.rough * 3), 0.7, at);
}

const ring = (out: Samples, gain: number, seconds: number, spread = 1) => mix(out, room(out, seconds, { spread }), gain);

/** Stone, obsidian and jade knocking together. */
function clack(out: Samples, rand: () => number, at: number, freq: number, gain: number) {
  tone(out, { at, len: 0.05, freq: [freq, freq * 0.8], gain, decay: 0.012, fm: { ratio: 2.76, depth: [1.6, 0.2] } });
  noise(out, { at, len: 0.03, rand, type: "band", freq: freq * 1.7, q: 1.5, gain: gain * 0.9, decay: 0.008 });
}
/** A struck bar or bell of jade. */
function chime(out: Samples, at: number, freq: number, gain: number, decay: number) {
  tone(out, { at, len: decay * 4, freq, gain, decay });
  tone(out, { at, len: decay * 2, freq: freq * 2.76, gain: gain * 0.35, decay: decay * 0.4 });
  tone(out, { at, len: decay, freq: freq * 5.4, gain: gain * 0.15, decay: decay * 0.15 });
}
/** Conch trumpet: a breathy note that bends up into pitch. */
function conch(out: Samples, rand: () => number, at: number, len: number, freq: number, gain: number) {
  const c = silence(len);
  const bend = (f: number) => (k: number) => f * (1 - 0.12 * Math.exp(-k * len * 14)) * (1 + 0.006 * Math.sin(k * len * 34));
  tone(c, { len, freq: bend(freq), wave: "saw", gain: 0.5, attack: 0.07 });
  tone(c, { len, freq: bend(freq * 1.005), wave: "square", gain: 0.25, attack: 0.09, phase: 0.3 });
  noise(c, { len, rand, type: "band", freq: freq * 3, q: 1, gain: 0.35, attack: 0.05 });
  filter(c, "low", (k) => freq * (2 + 4 * Math.min(1, k * 5) * (1 - k * 0.5)), 1.2);
  mix(out, c, gain, at);
}
/** Something very heavy landing. */
function slam(out: Samples, rand: () => number, at: number, gain: number, from = 130) {
  tone(out, { at, len: 0.7, freq: (k) => 34 + (from - 34) * Math.exp(-k * 14), gain, decay: 0.2 });
  noise(out, { at, len: 0.5, rand, freq: [2400, 120], gain: gain * 0.8, decay: 0.09 });
}

const ENEMY_DB = -17;

const kinds: Record<string, Recipe> = {
  // ASCUA, the rusher: a hound of embers. Rasp, snap and crackle.
  "ascua.spawn": { db: ENEMY_DB, len: 0.9, make: (o, r) => {
    noise(o, { len: 0.8, rand: r, type: "band", freq: [300, 2600], q: 1.2, gain: 0.5, attack: 0.15, decay: 0.3 });
    throat(o, r, { len: 0.6, pitch: [90, 180], f1: [400, 900], f2: [1300, 2100], rough: 0.8, breath: 0.4 }, 0.15);
    ring(o, 0.5, 0.7);
  } },
  "ascua.idle": { db: -25, len: 0.45, takes: 3, make: (o, r) => throat(o, r, { len: 0.4, pitch: [120, 85], f1: [500, 380], f2: [1500, 1200], rough: 0.9, breath: 0.3, attack: 0.05 }) },
  "ascua.windup": { db: -16, len: 0.5, takes: 2, make: (o, r) => throat(o, r, { len: 0.45, pitch: [130, 340], f1: [450, 1100], f2: [1400, 2600], rough: 0.7, breath: 0.35, attack: 0.08 }) },
  "ascua.attack": { db: -15, len: 0.4, takes: 2, make: (o, r) => {
    throat(o, r, { len: 0.28, pitch: [330, 130], f1: [1200, 500], f2: [2600, 1300], rough: 1, breath: 0.6, attack: 0.005, decay: 0.14 });
    clack(o, r, 0.09, 1150, 0.8);
  } },
  "ascua.hurt": { db: -19, len: 0.22, takes: 3, make: (o, r) => throat(o, r, { len: 0.2, pitch: [380, 210], f1: [1000, 700], f2: [2300, 1700], rough: 0.7, breath: 0.4, attack: 0.004, decay: 0.08 }) },
  "ascua.stagger": { db: -15, len: 0.9, make: (o, r) => throat(o, r, { len: 0.8, pitch: (k) => 300 - 190 * k + 30 * Math.sin(k * 40), f1: [900, 450], f2: [2200, 1200], rough: 0.9, breath: 0.4, decay: 0.45 }) },
  "ascua.death": { db: -14, len: 1.1, takes: 2, make: (o, r) => {
    throat(o, r, { len: 0.5, pitch: [420, 70], f1: [1100, 350], f2: [2500, 900], rough: 1, breath: 0.6, attack: 0.004, decay: 0.25 });
    noise(o, { at: 0.08, len: 0.5, rand: r, freq: [5200, 300], gain: 0.7, decay: 0.12, hold: 3 });
    for (let i = 0; i < 9; i++) clack(o, r, 0.15 + r() * 0.5, 700 + r() * 1400, 0.25 * r());
    ring(o, 0.3, 0.6);
  } },

  // ASTILLA, the shooter: a jade serpent. Hiss, rattle and glass.
  "astilla.spawn": { db: ENEMY_DB, len: 1, make: (o, r) => {
    noise(o, { len: 0.8, rand: r, type: "band", freq: [900, 5200], q: 1, gain: 0.5, attack: 0.2, decay: 0.3 });
    [0.1, 0.2, 0.3].forEach((at, i) => chime(o, at, [523, 740, 988][i], 0.3, 0.16));
    ring(o, 0.6, 0.9);
  } },
  "astilla.idle": { db: -26, len: 0.6, takes: 3, make: (o, r) => {
    for (let i = 0; i < 14; i++) noise(o, { at: i * 0.036, len: 0.03, rand: r, type: "band", freq: 3600 + r() * 1400, q: 2, gain: Math.sin((i / 14) * Math.PI), decay: 0.008 });
  } },
  "astilla.windup": { db: -16, len: 0.8, takes: 2, make: (o, r) => {
    noise(o, { len: 0.72, rand: r, type: "band", freq: [1500, 6500], q: 1.4, gain: 0.5, attack: 0.3 });
    tone(o, { len: 0.72, freq: [310, 1240], wave: "tri", gain: 0.35, attack: 0.4, fm: { ratio: 1.5, depth: [0.1, 0.8] } });
  } },
  "astilla.attack": { db: -14, len: 0.45, takes: 2, make: (o, r) => {
    noise(o, { len: 0.3, rand: r, type: "band", freq: [6000, 900], q: 1, gain: 0.9, decay: 0.07 });
    tone(o, { len: 0.25, freq: [1500, 260], wave: "saw", gain: 0.4, decay: 0.07 });
    chime(o, 0.01, 1180 + r() * 90, 0.3, 0.08);
  } },
  "astilla.hurt": { db: -19, len: 0.25, takes: 3, make: (o, r) => {
    chime(o, 0, 820 + r() * 500, 0.5, 0.04);
    noise(o, { len: 0.18, rand: r, type: "band", freq: [5200, 2200], q: 1.2, gain: 0.6, decay: 0.05 });
  } },
  "astilla.stagger": { db: -15, len: 0.95, make: (o, r) => {
    throat(o, r, { len: 0.8, pitch: [520, 190], f1: [1500, 800], f2: [4200, 2400], rough: 0.6, breath: 1.2, decay: 0.4 });
    for (let i = 0; i < 6; i++) chime(o, i * 0.07, 1500 - i * 130, 0.2, 0.05);
  } },
  "astilla.death": { db: -14, len: 1.3, takes: 2, make: (o, r) => {
    noise(o, { len: 0.5, rand: r, type: "band", freq: [6000, 1200], q: 0.9, gain: 0.8, decay: 0.16 });
    tone(o, { len: 0.4, freq: [700, 90], wave: "saw", gain: 0.3, decay: 0.14 });
    for (let i = 0; i < 16; i++) chime(o, 0.02 + r() ** 2 * 0.6, 700 + r() * 2600, 0.24, 0.03 + r() * 0.06);
    ring(o, 0.4, 0.8);
  } },

  // PÚAS, the flyer: a one-eyed bat. High, sharp and leathery.
  "puas.spawn": { db: ENEMY_DB, len: 0.8, make: (o, r) => {
    for (let i = 0; i < 6; i++) noise(o, { at: i * 0.075, len: 0.07, rand: r, type: "band", freq: 420 + i * 90, q: 1, gain: 0.9, attack: 0.02, decay: 0.03 });
    throat(o, r, { len: 0.35, pitch: [700, 1150], f1: [1500, 2600], f2: [3600, 5200], rough: 0.4, breath: 0.3 }, 0.35);
    ring(o, 0.4, 0.7);
  } },
  "puas.idle": { db: -26, len: 0.35, takes: 3, make: (o, r) => [0, 0.11, 0.19].forEach((at) => tone(o, { at, len: 0.07, freq: [2100 + r() * 700, 1500], wave: "square", gain: 0.4, decay: 0.03 })) },
  "puas.windup": { db: -16, len: 0.7, takes: 2, make: (o, r) => throat(o, r, { len: 0.62, pitch: [480, 1500], f1: [1300, 3100], f2: [3200, 6000], rough: 0.5, breath: 0.2, attack: 0.1 }) },
  "puas.attack": { db: -15, len: 0.5, takes: 2, make: (o, r) => {
    throat(o, r, { len: 0.32, pitch: [1500, 620], f1: [3000, 1500], f2: [5600, 3400], rough: 0.8, breath: 0.4, attack: 0.004, decay: 0.16 });
    noise(o, { len: 0.4, rand: r, type: "band", freq: (k) => 500 + 1500 * Math.sin(k * Math.PI), q: 1.4, gain: 0.6, attack: 0.08 });
  } },
  "puas.hurt": { db: -19, len: 0.2, takes: 3, make: (o, r) => throat(o, r, { len: 0.16, pitch: [1300, 850], f1: [2500, 1800], f2: [5000, 3600], rough: 0.6, breath: 0.3, attack: 0.003, decay: 0.06 }) },
  "puas.stagger": { db: -15, len: 0.9, make: (o, r) => throat(o, r, { len: 0.8, pitch: (k) => 1100 - 650 * k + 160 * Math.sin(k * 55), f1: [2400, 1300], f2: [4800, 2900], rough: 0.6, breath: 0.3, decay: 0.4 }) },
  "puas.death": { db: -14, len: 1, takes: 2, make: (o, r) => {
    throat(o, r, { len: 0.5, pitch: [1700, 240], f1: [3200, 800], f2: [5600, 2000], rough: 0.9, breath: 0.4, attack: 0.003, decay: 0.24 });
    noise(o, { at: 0.06, len: 0.4, rand: r, freq: [6000, 500], gain: 0.7, decay: 0.09, hold: 2 });
    ring(o, 0.35, 0.6);
  } },

  // CALDERA, the heavy: a furnace of stone. Low, slow and enormous.
  "caldera.spawn": { db: -13, len: 1.8, make: (o, r) => {
    slam(o, r, 0, 0.9);
    throat(o, r, { len: 1.3, pitch: [42, 66], f1: [240, 520], f2: [800, 1200], rough: 1, breath: 0.5, attack: 0.2 }, 0.25);
    ring(o, 0.5, 1.4, 1.3);
  } },
  "caldera.idle": { db: -23, len: 1, takes: 3, make: (o, r) => throat(o, r, { len: 0.9, pitch: [58, 44], f1: [300, 220], f2: [900, 650], rough: 0.9, breath: 0.5, attack: 0.2 }) },
  "caldera.windup": { db: -14, len: 1.05, takes: 2, make: (o, r) => {
    throat(o, r, { len: 0.95, pitch: [48, 120], f1: [260, 760], f2: [850, 1700], rough: 1, breath: 0.5, attack: 0.12 });
    noise(o, { len: 0.95, rand: r, type: "band", freq: [180, 900], q: 1.3, gain: 0.5, attack: 0.5 });
  } },
  "caldera.attack": { db: -11, len: 1.1, takes: 2, make: (o, r) => {
    slam(o, r, 0, 1, 170);
    throat(o, r, { len: 0.45, pitch: [130, 60], f1: [800, 300], f2: [1700, 800], rough: 1, breath: 0.6, attack: 0.004, decay: 0.2 });
    for (let i = 0; i < 8; i++) clack(o, r, 0.06 + r() * 0.35, 300 + r() * 600, 0.35 * r());
    ring(o, 0.35, 0.9, 1.2);
  } },
  "caldera.hurt": { db: -20, len: 0.25, takes: 3, make: (o, r) => {
    clack(o, r, 0, 420 + r() * 160, 0.8);
    throat(o, r, { len: 0.2, pitch: [110, 75], f1: [500, 380], f2: [1300, 1000], rough: 0.9, breath: 0.3, attack: 0.005, decay: 0.08 });
  } },
  "caldera.stagger": { db: -13, len: 1.4, make: (o, r) => {
    throat(o, r, { len: 1.1, pitch: (k) => 125 - 70 * k, f1: [700, 260], f2: [1600, 750], rough: 1, breath: 0.6, decay: 0.55 });
    slam(o, r, 0.45, 0.5, 100);
    ring(o, 0.3, 0.9, 1.2);
  } },
  "caldera.death": { db: -10, len: 2.1, make: (o, r) => {
    throat(o, r, { len: 0.9, pitch: [150, 34], f1: [800, 200], f2: [1800, 600], rough: 1, breath: 0.7, attack: 0.005, decay: 0.45 });
    slam(o, r, 0.3, 1, 160);
    noise(o, { at: 0.3, len: 1.2, rand: r, freq: [4200, 90], gain: 0.9, decay: 0.3, hold: 2 });
    for (let i = 0; i < 18; i++) clack(o, r, 0.35 + r() * 1, 260 + r() * 900, 0.4 * r());
    ring(o, 0.4, 1.4, 1.3);
  } },
};

export const SOUNDS = {
  // Weapons. JAGUAR: two barrels at once, a cough with teeth.
  "jaguar.fire": { db: -9, len: 0.9, takes: 3, make: (o, r) => {
    tone(o, { len: 0.35, freq: (k) => 42 + 170 * Math.exp(-k * 11), gain: 1, decay: 0.09 });
    noise(o, { len: 0.45, rand: r, freq: [9000, 350], gain: 1, decay: 0.06 });
    noise(o, { at: 0.012, len: 0.25, rand: r, type: "band", freq: [1900, 600], q: 0.9, gain: 0.9, decay: 0.045, hold: 2 });
    drive(o, 2.4);
    throat(o, r, { len: 0.3, pitch: [150, 70], f1: [700, 320], f2: [1500, 900], rough: 1, breath: 0.2, attack: 0.01, decay: 0.1 });
    ring(o, 0.28, 0.7, 1.2);
    clack(o, r, 0.3, 760, 0.35);
    clack(o, r, 0.37, 1020, 0.3);
  } },
  // SERPIENTE: short and dry, so ten a second stay separate; a rattle rides on top.
  "serpiente.fire": { db: -13, len: 0.2, takes: 5, make: (o, r) => {
    const bend = 0.95 + r() * 0.1;
    tone(o, { len: 0.1, freq: (k) => 75 + 190 * bend * Math.exp(-k * 8), gain: 0.8, decay: 0.03 });
    noise(o, { len: 0.12, rand: r, freq: [8500, 1100], gain: 0.9, decay: 0.018 });
    tone(o, { len: 0.07, freq: [1900 * bend, 380], wave: "saw", gain: 0.4, decay: 0.02 });
    drive(o, 2);
    noise(o, { at: 0.045, len: 0.04, rand: r, type: "band", freq: 5200, q: 2, gain: 0.25, decay: 0.01 });
    ring(o, 0.12, 0.3);
  } },
  // ECLIPSE: the air goes out, then the sun falls.
  "eclipse.fire": { db: -7, len: 1.9, takes: 2, make: (o, r) => {
    tone(o, { len: 1.1, freq: (k) => 27 + 150 * Math.exp(-k * 13), gain: 1, decay: 0.3 });
    noise(o, { len: 0.9, rand: r, freq: [11000, 160], gain: 1, decay: 0.12 });
    tone(o, { len: 0.7, freq: [880, 55], wave: "saw", gain: 0.5, decay: 0.16, fm: { ratio: 1.41, depth: [1.5, 0.1] } });
    drive(o, 2.6);
    chime(o, 0.02, 392, 0.25, 0.3);
    chime(o, 0.02, 554, 0.2, 0.35);
    ring(o, 0.4, 1.4, 1.35);
    clack(o, r, 0.62, 380, 0.4);
    clack(o, r, 0.74, 560, 0.35);
  } },
  "other.fire": { db: -12, len: 0.3, takes: 3, make: (o, r) => {
    noise(o, { len: 0.2, rand: r, freq: [6500, 400], gain: 0.9, decay: 0.04 });
    tone(o, { len: 0.15, freq: [210, 50], gain: 0.9, decay: 0.05 });
    drive(o, 2);
  } },
  "jaguar.switch": { db: -21, len: 0.25, make: (o, r) => [0, 0.06].forEach((at, i) => clack(o, r, at, 520 + i * 260, 0.8)) },
  "serpiente.switch": { db: -21, len: 0.25, make: (o, r) => [0, 0.025, 0.05, 0.075, 0.1].forEach((at, i) => clack(o, r, at, 1300 + i * 140, 0.5)) },
  "eclipse.switch": { db: -20, len: 0.5, make: (o, r) => {
    clack(o, r, 0, 300, 1);
    tone(o, { at: 0.03, len: 0.35, freq: [110, 330], wave: "tri", gain: 0.5, attack: 0.15, fm: { ratio: 2, depth: 0.4 } });
  } },
  dry: { db: -22, len: 0.12, make: (o, r) => { clack(o, r, 0, 1700, 0.9); clack(o, r, 0.045, 1250, 0.5); } },

  // Feedback: short and high, so they read through gunfire.
  "hit.enemy": { db: -18, len: 0.09, takes: 3, make: (o, r) => {
    tone(o, { len: 0.06, freq: [1750, 1250], wave: "tri", gain: 0.7, decay: 0.015 });
    noise(o, { len: 0.07, rand: r, freq: [3200, 700], gain: 0.7, decay: 0.015 });
  } },
  "hit.kill": { db: -14, len: 0.4, make: (o, r) => {
    noise(o, { len: 0.1, rand: r, freq: [4200, 500], gain: 0.8, decay: 0.02 });
    tone(o, { len: 0.2, freq: [420, 105], wave: "square", gain: 0.3, decay: 0.05 });
    chime(o, 0.035, 1318, 0.4, 0.07);
  } },
  "hit.weak": { db: -15, len: 0.35, takes: 2, make: (o, r) => {
    noise(o, { len: 0.08, rand: r, freq: [6000, 900], gain: 0.8, decay: 0.018 });
    chime(o, 0, 1760, 0.5, 0.06);
  } },
  "hit.world": { db: -26, len: 0.12, takes: 4, make: (o, r) => {
    clack(o, r, 0, 900 + r() * 1100, 0.6);
    noise(o, { len: 0.1, rand: r, type: "band", freq: [3200, 900], q: 0.8, gain: 0.5, decay: 0.022 });
  } },
  explosion: { db: -9, len: 1.7, takes: 2, make: (o, r) => {
    tone(o, { len: 1, freq: (k) => 30 + 110 * Math.exp(-k * 9), gain: 1, decay: 0.28 });
    noise(o, { len: 1.3, rand: r, freq: [6000, 70], gain: 1.1, decay: 0.22 });
    drive(o, 2.2);
    for (let i = 0; i < 10; i++) clack(o, r, 0.2 + r() * 0.8, 400 + r() * 1200, 0.16 * r());
    ring(o, 0.35, 1.2, 1.3);
  } },

  // Finisher: a breath in, then bone.
  "finisher.start": { db: -15, len: 0.3, make: (o, r) => {
    noise(o, { len: 0.24, rand: r, type: "band", freq: [500, 3800], q: 1.2, gain: 0.9, attack: 0.12 });
    clack(o, r, 0.01, 640, 0.6);
  } },
  "finisher.hit": { db: -8, len: 1.2, takes: 2, make: (o, r) => {
    slam(o, r, 0, 1, 210);
    for (let i = 0; i < 7; i++) noise(o, { at: i * 0.016 + r() * 0.01, len: 0.03, rand: r, type: "band", freq: 700 + r() * 1800, q: 1.3, gain: 0.9, decay: 0.01 });
    drive(o, 1.8);
    [146.8, 220, 293.7].forEach((f) => chime(o, 0.05, f * 2, 0.22, 0.2));
    ring(o, 0.3, 0.8);
  } },
  "melee.swing": { db: -20, len: 0.25, takes: 2, make: (o, r) => noise(o, { len: 0.22, rand: r, type: "band", freq: (k) => 500 + 1700 * Math.sin(k * Math.PI), q: 1.3, gain: 1, attack: 0.06 }) },

  // Ammo tool: a jade vessel that breaks and pours.
  "tool.use": { db: -13, len: 1, make: (o, r) => {
    noise(o, { len: 0.4, rand: r, type: "band", freq: [700, 4800], q: 1, gain: 0.8, decay: 0.14 });
    tone(o, { len: 0.35, freq: [180, 720], wave: "saw", gain: 0.3, decay: 0.16 });
    [587, 784, 988, 1175].forEach((f, i) => chime(o, 0.06 + i * 0.045, f, 0.35, 0.14));
    ring(o, 0.35, 0.7);
  } },
  "tool.ready": { db: -20, len: 0.6, make: (o) => [587, 880].forEach((f, i) => chime(o, i * 0.09, f, 0.5, 0.13)) },

  // Player.
  "player.step": { db: -31, len: 0.12, takes: 6, make: (o, r) => {
    noise(o, { len: 0.08, rand: r, freq: [900 + r() * 500, 220], gain: 1, decay: 0.018 });
    noise(o, { at: 0.02, len: 0.05, rand: r, type: "band", freq: 2600 + r() * 900, q: 1, gain: 0.25, decay: 0.012 });
  } },
  "player.jump": { db: -27, len: 0.2, takes: 2, make: (o, r) => noise(o, { len: 0.16, rand: r, type: "band", freq: [420, 1300], q: 0.9, gain: 1, attack: 0.02, decay: 0.05 }) },
  "player.airjump": { db: -22, len: 0.35, takes: 2, make: (o, r) => {
    noise(o, { len: 0.28, rand: r, type: "band", freq: [700, 3600], q: 1.1, gain: 1, attack: 0.015, decay: 0.08 });
    tone(o, { len: 0.2, freq: [190, 420], wave: "tri", gain: 0.4, decay: 0.07 });
  } },
  "player.land": { db: -21, len: 0.3, takes: 2, make: (o, r) => {
    tone(o, { len: 0.2, freq: [130, 48], gain: 1, decay: 0.05 });
    noise(o, { len: 0.2, rand: r, freq: [1500, 200], gain: 0.9, decay: 0.035 });
  } },
  "player.mantle": { db: -22, len: 0.35, make: (o, r) => {
    [0, 0.1].forEach((at) => noise(o, { at, len: 0.12, rand: r, type: "band", freq: [900, 2000], q: 0.8, gain: 1, attack: 0.02, decay: 0.03 }));
    clack(o, r, 0.01, 480, 0.4);
  } },
  "player.hurt": { db: -14, len: 0.35, takes: 3, make: (o, r) => {
    tone(o, { len: 0.2, freq: [190, 60], gain: 1, decay: 0.06 });
    noise(o, { len: 0.16, rand: r, freq: [2600, 300], gain: 0.9, decay: 0.03 });
    throat(o, r, { len: 0.26, pitch: [175, 120], f1: [750, 560], f2: [1250, 1050], rough: 0.3, breath: 0.35, attack: 0.008, decay: 0.1 });
  } },
  "player.armor": { db: -15, len: 0.35, takes: 3, make: (o, r) => {
    chime(o, 0, 620 + r() * 240, 0.6, 0.06);
    clack(o, r, 0, 980, 0.8);
    tone(o, { len: 0.16, freq: [170, 70], gain: 0.8, decay: 0.05 });
  } },
  "player.death": { db: -9, len: 2.6, make: (o, r) => {
    slam(o, r, 0, 1, 140);
    throat(o, r, { len: 0.9, pitch: [170, 62], f1: [700, 320], f2: [1150, 800], rough: 0.4, breath: 0.5, attack: 0.02, decay: 0.5 });
    [73.4, 77.8, 110].forEach((f) => tone(o, { at: 0.1, len: 2.3, freq: [f * 2, f], wave: "saw", gain: 0.16, attack: 0.05, decay: 0.8 }));
    filter(o, "low", [5000, 300]);
    ring(o, 0.5, 1.8, 1.4);
  } },
  "player.heart": { db: -21, len: 0.45, make: (o) => [0, 0.16].forEach((at, i) => {
    tone(o, { at, len: 0.18, freq: [115, 62], gain: 1 - i * 0.3, decay: 0.05 });
    tone(o, { at, len: 0.1, freq: [230, 120], wave: "tri", gain: 0.25 - i * 0.08, decay: 0.03 });
  }) },

  // Pickups: one shape, three materials.
  "pickup.health": { db: -18, len: 0.6, make: (o) => [392, 587, 784].forEach((f, i) => chime(o, i * 0.055, f, 0.5, 0.11)) },
  "pickup.armor": { db: -18, len: 0.5, make: (o, r) => {
    clack(o, r, 0, 700, 0.6);
    [440, 659].forEach((f, i) => chime(o, 0.02 + i * 0.08, f, 0.5, 0.1));
  } },
  "pickup.ammo": { db: -19, len: 0.35, make: (o, r) => [0, 0.05, 0.1].forEach((at, i) => clack(o, r, at, 900 + i * 330, 0.8)) },
  "pickup.weapon": { db: -14, len: 1.2, make: (o, r) => {
    slam(o, r, 0, 0.5, 120);
    [293.7, 440, 587, 880].forEach((f, i) => chime(o, 0.04 + i * 0.07, f, 0.4, 0.22));
    ring(o, 0.3, 0.8);
  } },

  // Arena.
  "arena.lock": { db: -10, len: 2.6, make: (o, r) => {
    slam(o, r, 0, 1, 150);
    slam(o, r, 0.16, 0.7, 120);
    noise(o, { at: 0.05, len: 1.1, rand: r, type: "band", freq: [260, 110], q: 1, gain: 0.8, decay: 0.4 });
    conch(o, r, 0.35, 1.5, 146.8, 0.6);
    conch(o, r, 0.5, 1.35, 155.6, 0.4);
    ring(o, 0.5, 1.6, 1.4);
  } },
  "arena.wave": { db: -14, len: 1.7, make: (o, r) => {
    slam(o, r, 0, 0.6, 130);
    conch(o, r, 0.02, 0.35, 146.8, 0.6);
    conch(o, r, 0.36, 0.9, 220, 0.6);
    ring(o, 0.45, 1.3, 1.3);
  } },
  "arena.clear": { db: -12, len: 2.8, make: (o, r) => {
    noise(o, { len: 1.2, rand: r, type: "band", freq: [110, 320], q: 1, gain: 0.8, attack: 0.3, decay: 0.4 });
    [0, 0.14, 0.28, 0.5].forEach((at, i) => chime(o, at, [293.7, 440, 587, 740][i], 0.5, 0.35));
    conch(o, r, 0.5, 1.2, 293.7, 0.4);
    ring(o, 0.5, 1.5, 1.3);
  } },
  victory: { db: -11, len: 4.6, make: (o, r) => {
    slam(o, r, 0, 0.8);
    [[0, 146.8], [0.45, 220], [0.9, 293.7], [1.35, 370]].forEach(([at, f], i) => conch(o, r, at, i === 3 ? 2.4 : 0.5, f, 0.55));
    [587, 740, 880, 1175].forEach((f, i) => chime(o, 1.4 + i * 0.09, f, 0.3, 0.5));
    ring(o, 0.5, 1.8, 1.4);
  } },

  "ui.move": { db: -30, len: 0.06, make: (o, r) => clack(o, r, 0, 1500, 0.6) },
  "ui.press": { db: -22, len: 0.25, make: (o, r) => { clack(o, r, 0, 520, 0.9); chime(o, 0.01, 587, 0.25, 0.05); } },

  ...kinds,
} satisfies Record<string, Recipe>;

export type SoundName = keyof typeof SOUNDS | (string & {});

const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);

/** Every take of one sound, at its level. */
export function bakeSound(name: string): Samples[] {
  const s: Recipe = (SOUNDS as Record<string, Recipe>)[name];
  return Array.from({ length: s.takes ?? 1 }, (_, take) => {
    const out = silence(s.len);
    s.make(out, random(hash(name) + take * 7919), take);
    filter(out, "high", 28);
    crush(out, 12, 1);
    const fade = Math.min(out.length, 320);
    for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
    return level(out, s.db);
  });
}
