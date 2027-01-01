// The music, written here and rendered into loops. Each arena has its own track of five layers
// ("stems") that start together; music.ts decides which are heard. `calm` plays between fights.
//
// One character is a sixteenth note, 16 to a bar. A digit or letter is semitones above the root
// (a = 10, b = 11, c = 12 …). Alone it is a palm-muted chug; "-" lets it ring. "x" is a dead
// string, "." is silence. The kick drum follows the riff by itself.
import { amp, drive, filter, level, mix, noise, pluck, random, RATE, room, silence, tone, type Samples } from "./dsp";

interface Track {
  /** Samples per sixteenth: a whole number, so the loops never drift apart. */
  step: number;
  /** Lowest guitar note, Hz. */
  root: number;
  riff: string[];
  /** Long notes for the choir and the lead, an octave or more up. */
  choir: string[];
  /** Two-toned log drum under everything. */
  log: string;
  /** Step of the snare in each bar, and how often the cymbal is struck. */
  snare: number[];
  ride: number;
}

const TRACKS = {
  /** 148 BPM. Stop and go: the riff leaves holes for the guns. */
  plaza: {
    step: 3243,
    root: 61.74,
    riff: [
      "0.000.00.3-1-0.0", "0.000.00.6-5-3-1", "0.000.00.3-1-0.0", "0-..0000x.1-x.00",
      "0.000.00.3-1-0.0", "0.000.00.6-5-3-1", "0-..0000x.1-x.00", "8---7---6---5-3-",
      "0---..0.1---..1.", "0---..0.6---5---", "0---..0.1---..1.", "1-1-3-3-5-5-6-6-",
      "0.000.00.3-1-0.0", "0.000.00.6-5-3-1", "0-..0000x.1-x.00", "0000000011113333",
    ],
    choir: [
      "c---------------", "--------d-------", "c---------------", "--------8---7---",
      "c---------------", "--------f-------", "d---------------", "i-------h-------",
      "j---------------", "i---------------", "d---------------", "f-------d-------",
      "c---------------", "--------d-------", "f-------d-------", "c---------------",
    ],
    log: "0..7..0.7..0..7.",
    snare: [4, 12],
    ride: 2,
  },
  /** 160 BPM. A gallop down the alley. */
  ballcourt: {
    step: 3000,
    root: 55,
    riff: [
      "0.000.000.000.00", "0.000.00c-b-8-7-", "0.000.000.000.00", "0000111133336666",
      "0.000.000.000.00", "0.000.00c-b-8-7-", "0000111133336666", "5-5-4-4-1-1-0-0-",
      "c---b---8---7---", "6---5---3---1---", "c---b---8---7---", "3333222211110000",
      "0.000.000.000.00", "0000111133336666", "0.000.00c-b-8-7-", "0.0.0.0.66665555",
    ],
    choir: [
      "c-------j-------", "i-------h-------", "c-------j-------", "k-------i-------",
      "c-------j-------", "i-------h-------", "f-------i-------", "h-------g-------",
      "o---------------", "i-------d-------", "o---------------", "f-------c-------",
      "c-------j-------", "f-------i-------", "o-------n-------", "i-------h-------",
    ],
    log: "0.77.0.7.0.77.7.",
    snare: [4, 12],
    ride: 2,
  },
  /** 126 BPM, half time. Five-step figures that never land where you expect. */
  acropolis: {
    step: 3810,
    root: 49,
    riff: [
      "0---....0-00..1-", "00.0-00.0-00.0-0", "0---....0-00..1-", "0-00.0-00.0-6-5-",
      "0---....0-00..1-", "00.0-00.0-00.0-0", "0-00.0-00.0-6-5-", "3---1---x.x.00x0",
      "6-------5---....", "3-------1---0000", "6-------5---....", "0000x.0000x.0000",
      "0---....0-00..1-", "00.0-00.0-00.0-0", "0-00.0-00.0-6-5-", "8---7---6---3-1-",
    ],
    choir: [
      "c---------------", "----------------", "d---------------", "--------c-------",
      "c---------------", "----------------", "i---------------", "f-------d-------",
      "i---------------", "h-------f-------", "i---------------", "o---------------",
      "c---------------", "d---------------", "i---------------", "k-------j-------",
    ],
    log: "0....7..0..7.7..",
    snare: [8],
    ride: 4,
  },
} satisfies Record<string, Track>;
export type TrackName = keyof typeof TRACKS;
export const TRACK_NAMES = Object.keys(TRACKS) as TrackName[];
/** In seconds. */
export const barOf = (t: TrackName) => (TRACKS[t].step * 16) / RATE;

interface Note {
  step: number;
  steps: number;
  pitch: number;
  dead: boolean;
}
function notes(bars: string[]): Note[] {
  const out: Note[] = [];
  [...bars.join("")].forEach((c, step) => {
    if (c === "-") out[out.length - 1].steps++;
    else if (c !== ".") out.push({ step, steps: 1, pitch: c === "x" ? 0 : parseInt(c, 36), dead: c === "x" });
  });
  return out;
}
const hz = (root: number, pitch: number) => root * 2 ** (pitch / 12);
const blank = (t: Track, bars = 16): Samples => new Float32Array(bars * 16 * t.step);

/** A hollowed trunk struck on one of its two tongues. */
function logDrum(out: Samples, rand: () => number, at: number, freq: number, gain: number) {
  const s = { at, attack: 0.001, wrap: true };
  tone(out, { ...s, len: 0.5, freq: (k) => freq * (1 + 0.25 * Math.exp(-k * 40)), gain, decay: 0.1 });
  tone(out, { ...s, len: 0.2, freq: freq * 2.7, gain: gain * 0.35, decay: 0.04 });
  tone(out, { ...s, len: 0.1, freq: freq * 5.1, gain: gain * 0.18, decay: 0.015 });
  noise(out, { ...s, len: 0.03, rand, type: "band", freq: 1400, q: 1, gain: gain * 0.7, decay: 0.006 });
}

/** From the moment the arena closes: log drums, shakers and a gated low synth. */
function pulse(t: Track) {
  const rand = random(11);
  const beat = t.step / RATE;
  const out = blank(t);
  for (let bar = 0; bar < 16; bar++) {
    for (const n of notes([t.log])) logDrum(out, rand, (bar * 16 + n.step) * beat, hz(t.root * 2, n.pitch), n.step % 8 === 0 ? 1 : 0.7);
    if (bar % 4 === 3) for (let s = 12; s < 16; s++) logDrum(out, rand, (bar * 16 + s) * beat, hz(t.root * 2, 12 - (s - 12) * 3), 0.9);
    for (let s = 0; s < 16; s++)
      noise(out, { at: (bar * 16 + s) * beat, len: 0.07, rand, type: "high", freq: 5600, gain: s % 4 === 2 ? 0.2 : 0.09, attack: 0.01, decay: 0.016, wrap: true });
  }
  mix(out, room(out, 1.1, { loop: true, spread: 1.2 }), 0.35);
  const synth = blank(t);
  for (let s = 0; s < 256; s++) {
    if (s % 16 === 15 || s % 8 === 5) continue;
    const f = hz(t.root, [0, 0, 1, 0][Math.floor(s / 64)]);
    const sweep = 300 + 900 * (0.5 - 0.5 * Math.cos((s / 128) * Math.PI * 2));
    const note = silence(beat * 0.9);
    tone(note, { len: beat * 0.9, freq: f, wave: "saw", gain: 0.5, decay: 0.12 });
    tone(note, { len: beat * 0.9, freq: f * 1.007, wave: "square", gain: 0.3, decay: 0.12 });
    filter(note, "low", [sweep * 2, sweep * 0.5], 2.5);
    mix(synth, note, s % 4 === 0 ? 1 : 0.7, s * beat);
  }
  return [mix(out, amp(synth, 1.6), 0.45)];
}

function drums(t: Track) {
  const rand = random(23);
  const beat = t.step / RATE;
  const kick = blank(t);
  const skins = blank(t);
  const metal = blank(t);
  const hit = (s: number, gain: number) => {
    const at = s * beat + rand() * 0.002;
    const g = gain * (0.92 + rand() * 0.16);
    tone(kick, { at, len: 0.3, freq: (k) => 47 + 120 * Math.exp(-k * 26) + 900 * Math.exp(-k * 220), gain: g * 0.8, decay: 0.05, wrap: true });
    noise(kick, { at, len: 0.02, rand, type: "band", freq: 3800, q: 0.9, gain: g * 3, decay: 0.006, wrap: true });
  };
  const snare = (s: number, gain: number) => {
    const at = s * beat + rand() * 0.003;
    const o = { at, attack: 0.0006, wrap: true };
    tone(skins, { ...o, len: 0.2, freq: [236, 188], gain: gain * 0.9, decay: 0.05 });
    tone(skins, { ...o, len: 0.12, freq: 331, gain: gain * 0.45, decay: 0.03 });
    noise(skins, { ...o, len: 0.02, rand, type: "band", freq: 4200, q: 0.6, gain: gain * 2.4, decay: 0.004 });
    noise(skins, { ...o, len: 0.28, rand, type: "band", freq: [3400, 1900], q: 0.45, gain: gain * 2.6, decay: 0.07 });
  };
  const tom = (s: number, freq: number) => {
    const at = s * beat;
    tone(skins, { at, len: 0.4, freq: (k) => freq * (1 + 0.7 * Math.exp(-k * 30)), gain: 1.1, decay: 0.1, wrap: true });
    noise(skins, { at, len: 0.04, rand, type: "band", freq: 2400, q: 0.8, gain: 0.7, decay: 0.008, wrap: true });
  };
  /** Cymbal: partials that fit no scale, under hiss. */
  const cymbal = (s: number, len: number, gain: number, base: number) => {
    const at = s * beat + rand() * 0.003;
    for (const r of [1, 1.34, 1.71, 2.13, 2.57, 3.19]) tone(metal, { at, len: len * 3, freq: base * r, wave: "square", gain: gain * 0.09, decay: len * 0.8, phase: rand(), wrap: true });
    noise(metal, { at, len: len * 4, rand, type: "high", freq: 6200, gain: gain * 0.8, decay: len, wrap: true });
  };

  t.riff.forEach((bar, b) => {
    const fill = b % 4 === 3;
    for (const n of notes([bar])) if (!n.dead) hit(b * 16 + n.step, n.step % 4 === 0 ? 1 : 0.8);
    for (const s of t.snare) if (!(fill && s >= 12)) snare(b * 16 + s, 1);
    if (rand() < 0.5 && !fill) snare(b * 16 + [7, 9, 15][Math.floor(rand() * 3)], 0.22);
    if (fill) {
      if (b % 8 === 3) [12, 13, 14, 15].forEach((s, i) => snare(b * 16 + s, 0.7 + i * 0.1));
      else [[8, 170], [9, 170], [10, 130], [11, 130], [12, 98], [13, 98], [14, 74], [15, 74]].forEach(([s, f]) => tom(b * 16 + s, f));
    }
    if (b % 4 === 0) cymbal(b * 16, 0.5, 1, 410);
    for (let s = t.ride; s < 16; s += t.ride) cymbal(b * 16 + s, s % 4 === 0 ? 0.05 : 0.025, s % 4 === 0 ? 0.55 : 0.35, 560);
  });
  const shell = room(skins, 0.55, { loop: true, spread: 1.3, damp: 0.25 });
  const body = blank(t);
  mix(body, kick, 1);
  mix(body, skins, 0.95);
  mix(body, shell, 0.7);
  drive(body, 1.9);
  // Cymbals and the room on either side; kick and snare in the middle.
  return [0, 1].map((side) => {
    const out = body.slice();
    mix(out, filter(metal.slice(), "high", side ? 3000 : 2600, 0.7, true), 1.1);
    return mix(out, room(skins, 0.8, { loop: true, spread: side ? 1.7 : 1.5 }), 0.3);
  });
}

/** Strings, sub and dirt, locked to the kick. */
function bass(t: Track) {
  const rand = random(67);
  const beat = t.step / RATE;
  const out = blank(t);
  const sub = blank(t);
  for (const n of notes(t.riff)) {
    if (n.dead) continue;
    const f = hz(t.root, n.pitch);
    const at = n.step * beat;
    const len = n.steps * beat * 0.95;
    pluck(out, { at, len, freq: f, gain: 1, rand, ring: n.steps > 1 ? 2.5 : 0.5, bright: 0.75, pick: 0.09, wrap: true });
    // An octave under while it fits in a speaker.
    tone(sub, { at, len, freq: f < 62 ? f : f / 2, gain: 0.5, attack: 0.004, wrap: true });
  }
  const dirt = amp(filter(out.slice(), "high", 180, 0.7, true), 6);
  filter(dirt, "low", 3200, 0.8, true);
  mix(sub, filter(out, "low", 400, 0.7, true), 0.9);
  return [drive(mix(sub, dirt, 1.5), 1.5)];
}

/** What the microphone hears: a boxy low end, a bite near 2.6 kHz, and nothing above 5. */
function cabinet(x: Samples) {
  filter(x, "high", 82, 0.9, true);
  const thump = filter(x.slice(), "band", 118, 1.6, true);
  const box = filter(x.slice(), "band", 430, 0.9, true);
  const bite = filter(x.slice(), "band", 2600, 1.1, true);
  mix(x, thump, 0.5);
  mix(x, box, -0.55);
  mix(x, bite, 0.8);
  filter(x, "low", 4700, 0.9, true);
  return filter(x, "low", 5600, 0.7, true);
}

/** Four performances of the riff through loud amplifiers, two in each ear. */
function guitars(t: Track) {
  const beat = t.step / RATE;
  return [0, 1].map((side) => {
    const out = blank(t);
    for (const take of [0, 1]) {
      const rand = random(31 + side * 2 + take);
      const di = blank(t);
      const tune = 1 + (side ? 1 : -1) * (take ? 0.0035 : 0.0012);
      for (const n of notes(t.riff)) {
        const at = n.step * beat + rand() * 0.007;
        const f = hz(t.root, n.pitch) * tune;
        const open = n.steps > 1;
        const len = Math.max(0.03, n.steps * beat * (open ? 0.97 : 0.8));
        const o = { at, rand, wrap: true, pick: 0.11 + rand() * 0.05 };
        if (n.dead) {
          pluck(di, { ...o, len: beat * 0.5, freq: f * 2, gain: 0.8, ring: 0.03, bright: 0.5 });
          continue;
        }
        const ring = open ? 5 : 0.22;
        const bright = open ? 0.93 : 0.62 + rand() * 0.1;
        pluck(di, { ...o, len, freq: f, gain: 1, ring, bright });
        pluck(di, { ...o, len, freq: f * 1.4983, gain: open ? 0.8 : 0.45, ring, bright });
        if (open) pluck(di, { ...o, len, freq: f * 2, gain: 0.6, ring, bright });
      }
      // A tight pedal in front: less mud, more edge.
      filter(di, "high", 130, 0.7, true);
      mix(di, filter(di.slice(), "band", 900, 0.8, true), 1.2);
      mix(out, cabinet(amp(di, take ? 9 : 14)), take ? 0.7 : 1);
    }
    return out;
  });
}

/** When it gets bad: low voices, a lead picked as fast as it goes, and conch blasts. */
function choir(t: Track) {
  const beat = t.step / RATE;
  const long = notes(t.choir);
  return [0, 1].map((side) => {
    const rand = random(83 + side);
    const sung = blank(t);
    for (const n of long)
      for (let v = 0; v < 5; v++) {
        const f = hz(t.root * (v < 3 ? 1 : 2), n.pitch) * (1 + (rand() - 0.5) * 0.014);
        const secs = n.steps * beat;
        const rate = 4.6 + rand() * 1.4;
        tone(sung, { at: n.step * beat + rand() * 0.03, len: secs, attack: 0.07 + rand() * 0.06, freq: (k) => f * (1 + 0.006 * Math.sin(k * secs * rate * 6.28 + v)), wave: "saw", gain: 0.25, phase: rand(), wrap: true });
      }
    noise(sung, { len: sung.length / RATE, rand, gain: 0.05, type: "band", freq: 1800, q: 0.5 });
    // "Oh", from a big chest.
    const voice = filter(sung.slice(), "band", 420, 2.2, true);
    mix(voice, filter(sung.slice(), "band", 780, 3, true), 0.8);
    mix(voice, filter(sung, "band", 2500, 4, true), 0.3);
    drive(voice, 1.3);

    const lead = blank(t);
    for (const n of long)
      for (let s = 0; s < n.steps; s++)
        pluck(lead, { at: (n.step + s) * beat + rand() * 0.004, len: beat * 0.98, freq: hz(t.root * 4, n.pitch) * (side ? 1.003 : 0.998), gain: 0.9, rand, ring: 1.2, bright: 0.85, wrap: true });
    cabinet(amp(filter(lead, "high", 300, 0.7, true), 7));
    mix(voice, room(voice, 1.9, { loop: true, spread: side ? 1.5 : 1.3 }), 0.8);
    mix(voice, lead, 0.32);
    return mix(voice, room(lead, 1, { loop: true, spread: side ? 1.3 : 1.15 }), 0.2);
  });
}

const OCARINA = [
  "c-----d-c-------", "................", "7-----8-7---5---", "................",
  "f-----d-c-------", "--------a---8---", "7---------------", "................",
  "................", "c-----d-f-------", "--------d-------", "c---------------",
  "7-----8-a-------", "--------8---7---", "5-------1-------", "0---------------",
];
/** Between fights: a drone, a far ocarina, grains falling. */
function calm(): Samples[] {
  const rand = random(47);
  const STEP = 4000 / RATE;
  const D1 = 36.71;
  const dry: Samples = new Float32Array(16 * 16 * 4000);
  const len = dry.length / RATE;
  // Whole cycles in the loop, so the drone has no seam.
  const whole = (f: number) => Math.round(f * len) / len;
  const drone = silence(len);
  for (const [f, gain] of [[D1, 0.5], [D1 * 2, 0.35], [D1 * 3, 0.16], [D1 * 2 * 1.0595, 0.05]])
    for (let i = 0; i < drone.length; i++) {
      const t = i / RATE;
      drone[i] += gain * Math.sin(2 * Math.PI * whole(f) * t) * (0.75 + 0.25 * Math.sin((2 * Math.PI * t * 3) / len + f));
    }
  const pipe: Samples = new Float32Array(dry.length);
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
  for (let b = 0; b < 16; b += 2) logDrum(dry, rand, b * 16 * STEP, D1 * 2, 0.5);
  return [0, 1].map((side) => {
    const out = mix(drone.slice(), dry, 0.8);
    return mix(out, room(dry, 2.4, { loop: true, spread: side ? 1.45 : 1.3, damp: 0.5 }), 0.8);
  });
}

/** The moment the whole band comes in: a crash, a sub falling away, and a slammed door of stone. */
export function bakeDrop(): Samples[] {
  return [0, 1].map((side) => {
    const rand = random(101 + side);
    const out = silence(3.2);
    tone(out, { len: 2, freq: (k) => 31 + 75 * Math.exp(-k * 7), gain: 1, decay: 0.5 });
    noise(out, { len: 0.5, rand, freq: [5000, 150], gain: 1.2, decay: 0.07 });
    for (const r of [1, 1.31, 1.73, 2.09, 2.61, 3.3]) tone(out, { len: 2.5, freq: 395 * r * (side ? 1.01 : 1), wave: "square", gain: 0.06, decay: 0.5, phase: rand() });
    noise(out, { len: 3, rand, type: "high", freq: 4800, gain: 0.5, decay: 0.7 });
    drive(out, 1.6);
    return level(mix(out, room(out, 1.8, { spread: side ? 1.6 : 1.45 }), 0.35), -13);
  });
}

/** Loudest 50 ms of each stem, in dB. */
const STEMS = {
  pulse: { db: -19, make: pulse },
  drums: { db: -14, make: drums },
  bass: { db: -18, make: bass },
  guitars: { db: -18, make: guitars },
  choir: { db: -21, make: choir },
};
export type Stem = keyof typeof STEMS;
export const STEM_NAMES = Object.keys(STEMS) as Stem[];

/** One array for mono, two for left and right. */
export function bakeStem(track: TrackName, name: Stem): Samples[] {
  const { db, make } = STEMS[name];
  return make(TRACKS[track]).map((x) => level(filter(x, "high", 28, 0.7, true), db));
}
export const bakeCalm = () => calm().map((x) => level(filter(x, "high", 28, 0.7, true), -24));
