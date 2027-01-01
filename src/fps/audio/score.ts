// The combat music, written here and rendered into loops ("stems") that all start together.
// 141 BPM in D, on a flattened second: D E♭ F G A♭ A B♭ C. music.ts decides which stems are heard.
//
// One character is a sixteenth note, 16 to a bar. A digit or letter is semitones above the root
// (a = 10, b = 11, c = 12 …), "-" holds the note, "." is silence.
import { drive, filter, level, mix, noise, random, RATE, room, silence, tone, type Samples } from "./dsp";

/** A whole number of samples, so the loops never drift apart. */
const STEP_SAMPLES = 3400;
const STEP = STEP_SAMPLES / RATE;
export const BAR_SECONDS = STEP * 16;

const rows = (...r: string[]) => r.join("");
const RIFF = rows(
  "0.00.00.0.003-1-", "0.00.00.0.006-5-", "0.00.00.0.003-1-", "0.00.00.8---7---",
  "0.00.00.0.003-1-", "0.00.00.0.006-5-", "0.00.00.0.00c-b-", "8---7---5---3-1-",
  "1--1--1-0--0--0-", "1--1--1-3--3--5-", "1--1--1-0--0--0-", "6-----5-----3---",
  "0.00.00.0.003-1-", "0.00.00.0.006-5-", "0.0.0.0.1.1.3.3.", "6-6-5-5-3-3-1-1-",
);
const CHOIR = rows(
  "c---------------", "----------------", "d-------c-------", "--------f-------",
  "j---------------", "------------i---", "f-------d-------", "c---------------",
  "d---------------", "--------f-------", "d-------c-------", "i-------h---f---",
  "c---------------", "--------d-------", "c-------d-------", "f-------d-------",
);
const ARPEGGIO = rows("0c7c3c7c0c7c3c7c", "0c7c3c7c0c7c3c6c", "1d8d5d8d1d8d5d8d", "0c7c3c7c0c7c1d8d");
const OCARINA = rows(
  "c-----d-c-------", "................", "7-----8-7---5---", "................",
  "f-----d-c-------", "--------a---8---", "7---------------", "................",
  "................", "c-----d-f-------", "--------d-------", "c---------------",
  "7-----8-a-------", "--------8---7---", "5-------1-------", "0---------------",
);
const LOW_DRUM = rows("0..3..0...5.0...", "0..3..0...5.7.5.", "0..3..0...5.0...", "0..3..7.5.3.0.0.");
const KICK = rows("x..x..x.x..x..x.", "x..x..x.x..x.xx.", "x..x..x.x..x..x.", "x.xx..x.x.x.x...");
const SNARE = rows("....x.......x...", "....x.......x..x", "....x.......x...", "....x...x.x.xxxx");
const HAT = "x.xxx.xxx.xxx.xx";

interface Note {
  step: number;
  steps: number;
  pitch: number;
}
function notes(pattern: string): Note[] {
  const out: Note[] = [];
  [...pattern].forEach((c, step) => {
    if (c === "-") out[out.length - 1].steps++;
    else if (c !== ".") out.push({ step, steps: 1, pitch: parseInt(c, 36) });
  });
  return out;
}
const hz = (root: number, pitch: number) => root * 2 ** (pitch / 12);
const bars = (n: number): Samples => new Float32Array(n * 16 * STEP_SAMPLES);
const D1 = 36.71;

function drumHit(out: Samples, at: number, freq: number, gain: number, decay: number) {
  tone(out, { at, len: decay * 5, freq: (k) => freq * (1 + 0.9 * Math.exp(-k * 30)), gain, decay, wrap: true });
}

/** Log drum and shaker: the pulse under everything from the moment the arena closes. */
function pulse() {
  const rand = random(11);
  const out = bars(4);
  for (const n of notes(LOW_DRUM)) {
    const at = n.step * STEP;
    const f = hz(D1 * 2, n.pitch);
    drumHit(out, at, f, 0.9, 0.14);
    tone(out, { at, len: 0.12, freq: f * 3.9, gain: 0.18, decay: 0.03, wrap: true });
    noise(out, { at, len: 0.04, rand, type: "band", freq: 900, q: 1, gain: 0.5, decay: 0.01, wrap: true });
  }
  for (let s = 0; s < 64; s++)
    noise(out, { at: s * STEP, len: 0.08, rand, type: "high", freq: 5200, gain: s % 4 === 0 ? 0.16 : 0.07, attack: 0.012, decay: 0.02, wrap: true });
  mix(out, room(out, 0.9, { loop: true }), 0.3);
  return [out];
}

function drums() {
  const rand = random(23);
  const out = bars(4);
  const skins = bars(4);
  [...KICK].forEach((c, s) => {
    if (c !== "x") return;
    tone(out, { at: s * STEP, len: 0.25, freq: (k) => 48 + 150 * Math.exp(-k * 22), gain: 1, decay: 0.07, wrap: true });
    noise(out, { at: s * STEP, len: 0.02, rand, type: "band", freq: 3200, q: 1, gain: 0.6, decay: 0.005, wrap: true });
  });
  [...SNARE].forEach((c, s) => {
    if (c !== "x") return;
    const gain = s % 8 === 4 ? 1 : 0.6;
    tone(skins, { at: s * STEP, len: 0.15, freq: [260, 175], wave: "tri", gain: gain * 0.7, decay: 0.05, wrap: true });
    noise(skins, { at: s * STEP, len: 0.22, rand, type: "band", freq: 2600, q: 0.5, gain: gain * 1.3, decay: 0.055, wrap: true });
  });
  mix(out, skins);
  mix(out, room(skins, 0.7, { loop: true, spread: 1.2 }), 0.5);
  for (let s = 0; s < 64; s++)
    if (HAT[s % 16] === "x") noise(out, { at: s * STEP, len: 0.06, rand, type: "high", freq: 7500, gain: s % 4 === 2 ? 0.3 : 0.16, decay: s % 8 === 6 ? 0.03 : 0.011, wrap: true });
  noise(out, { at: 0, len: 1.6, rand, type: "high", freq: 4200, gain: 0.35, decay: 0.45, wrap: true });
  return [drive(out, 1.5)];
}

function bass() {
  const out = bars(16);
  for (const n of notes(RIFF)) {
    const f = hz(D1, n.pitch);
    const s = { at: n.step * STEP, len: n.steps * STEP * 0.96, attack: 0.003, wrap: true };
    tone(out, { ...s, freq: f, wave: "saw", gain: 0.5, decay: 0.35 });
    tone(out, { ...s, freq: f * 2.003, wave: "square", gain: 0.25, decay: 0.2 });
    tone(out, { ...s, freq: f, gain: 0.7 });
  }
  filter(out, "low", 900, 0.8, true);
  return [drive(out, 2.2)];
}

/** Two takes of the same riff, a little out of tune with each other, one in each ear. */
function guitars() {
  return [0, 1].map((side) => {
    const rand = random(31 + side);
    const out = bars(16);
    for (const n of notes(RIFF)) {
      const f = hz(D1 * 2, n.pitch) * (side ? 1.004 : 0.997);
      const muted = n.steps === 1;
      const late = rand() * 0.006;
      const s = { at: n.step * STEP + late, len: n.steps * STEP * (muted ? 0.85 : 0.97), attack: 0.002, decay: muted ? 0.045 : 0.6, wrap: true };
      for (const [ratio, gain] of [[1, 0.5], [1.4983, muted ? 0.15 : 0.4], [2, 0.25]])
        tone(out, { ...s, freq: f * ratio, wave: "saw", gain, phase: rand() });
      noise(out, { ...s, len: 0.02, decay: 0.006, rand, type: "band", freq: 2200, q: 1, gain: 0.5 });
    }
    filter(out, "high", 110, 0.7, true);
    drive(out, 7);
    // The speaker: no fizz on top, a dip in the middle.
    filter(out, "low", 3800, 0.9, true);
    const middle = filter(out.slice(), "band", 620, 1, true);
    mix(out, middle, -0.45);
    return filter(out, "high", 95, 0.7, true);
  });
}

/** The last wave: a choir of saws and a chip arpeggio on top. */
function choir() {
  return [0, 1].map((side) => {
    const out = bars(16);
    for (const n of notes(CHOIR))
      for (const [i, detune] of [0.994, 1.001, 1.007].entries()) {
        const f = hz(D1 * 4, n.pitch) * detune * (side ? 1.002 : 0.999);
        const s = { at: n.step * STEP, len: n.steps * STEP, attack: 0.09, wrap: true, phase: (i * 0.37 + side * 0.2) % 1 };
        tone(out, { ...s, freq: (k) => f * (1 + 0.004 * Math.sin(k * n.steps * STEP * 33 + i)), wave: "saw", gain: 0.3 });
        tone(out, { ...s, freq: f / 1.4983, wave: "saw", gain: 0.16 });
      }
    const ah = filter(out.slice(), "band", 820, 2, true);
    mix(ah, filter(out.slice(), "band", 1250, 3, true), 0.8);
    mix(ah, filter(out, "low", 420, 0.7, true), 0.5);
    const chip = bars(16);
    for (let b = 0; b < 4; b++)
      for (const n of notes(ARPEGGIO))
        if (n.step % 2 === side) tone(chip, { at: (b * 64 + n.step) * STEP, len: STEP * 1.5, freq: hz(D1 * 8, n.pitch), wave: "square", gain: 0.11, decay: 0.07, wrap: true });
    mix(ah, filter(chip, "low", 3600, 0.7, true));
    return mix(ah, room(ah, 1.6, { loop: true, spread: side ? 1.25 : 1.1 }), 0.55);
  });
}

/** Between fights: a drone, a far ocarina, grains falling. */
function calm() {
  const rand = random(47);
  const dry = bars(16);
  const len = dry.length / RATE;
  // Whole cycles in the loop, so the drone has no seam.
  const whole = (f: number) => Math.round(f * len) / len;
  const drone = silence(len);
  for (const [f, gain] of [[D1, 0.5], [D1 * 2, 0.35], [D1 * 3, 0.16], [D1 * 2 * 1.0595, 0.05]])
    for (let i = 0; i < drone.length; i++) {
      const t = i / RATE;
      drone[i] += gain * Math.sin(2 * Math.PI * whole(f) * t) * (0.75 + 0.25 * Math.sin((2 * Math.PI * t * 3) / len + f));
    }
  const pipe = bars(16);
  for (const n of notes(OCARINA)) {
    const f = hz(D1 * 8, n.pitch);
    const s = { at: n.step * STEP, len: n.steps * STEP * 1.05, attack: 0.08, wrap: true };
    tone(pipe, { ...s, freq: (k) => f * (1 + 0.007 * Math.sin(k * n.steps * STEP * 30) * Math.min(1, k * 2)), gain: 0.4 });
    tone(pipe, { ...s, freq: f * 2, gain: 0.05 });
    noise(pipe, { ...s, rand, type: "band", freq: f * 2, q: 3, gain: 0.16 });
  }
  mix(dry, pipe, 0.5);
  for (let i = 0; i < 90; i++) {
    const at = (((i * 0.61803) % 1) ** 1.4) * 9 + (i % 2) * len * 0.5;
    noise(dry, { at, len: 0.02, rand, type: "band", freq: 3000 + rand() * 3500, q: 4, gain: 0.12 + rand() * 0.12, decay: 0.005, wrap: true });
  }
  for (let b = 0; b < 16; b += 2) drumHit(dry, b * BAR_SECONDS, D1 * 2, 0.5, 0.22);
  return [0, 1].map((side) => {
    const out = mix(drone.slice(), dry, 0.8);
    return mix(out, room(dry, 2.4, { loop: true, spread: side ? 1.45 : 1.3, damp: 0.5 }), 0.8);
  });
}

/** Loudest 50 ms of each stem, in dB. */
const STEMS = {
  calm: { db: -24, make: calm },
  pulse: { db: -20, make: pulse },
  drums: { db: -17, make: drums },
  bass: { db: -20, make: bass },
  guitars: { db: -21, make: guitars },
  choir: { db: -24, make: choir },
};
export type Stem = keyof typeof STEMS;
export const STEM_NAMES = Object.keys(STEMS) as Stem[];

/** One array for mono, two for left and right. */
export function bakeStem(name: Stem): Samples[] {
  const { db, make } = STEMS[name];
  return make().map((x) => level(filter(x, "high", 28, 0.7, true), db));
}
