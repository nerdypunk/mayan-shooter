// Plain-number synthesis: oscillators, noise, filters and room, written into sample arrays.
// Nothing here needs a browser, so a worker bakes the sounds and a script can measure them.

export const RATE = 32000;
export type Samples = Float32Array<ArrayBuffer>;
export const silence = (seconds: number): Samples => new Float32Array(Math.ceil(seconds * RATE));

/** Seeded, so every bake gives the same sounds. */
export function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A value, a glide [from, to], or any function of 0..1 through the note. */
export type Curve = number | [number, number] | ((k: number) => number);
function curve(c: Curve): (k: number) => number {
  if (typeof c === "number") return () => c;
  if (typeof c === "function") return c;
  const [a, b] = c;
  return a > 0 && b > 0 ? (k) => a * (b / a) ** k : (k) => a + (b - a) * k;
}

interface Shape {
  /** Seconds. */
  at?: number;
  len: number;
  gain: number;
  attack?: number;
  /** Seconds to fall to 37%. Omit to hold until the end. */
  decay?: number;
}
function envelope(s: Shape) {
  const attack = s.attack ?? 0.001;
  const release = Math.min(0.02, s.len * 0.25);
  return (t: number) =>
    s.gain * Math.min(1, t / attack) * (s.decay ? Math.exp(-Math.max(0, t - attack) / s.decay) : 1) * Math.min(1, (s.len - t) / release);
}

/** Softens the corner of a saw or square so it doesn't alias. */
function blep(p: number, dp: number) {
  if (p < dp) return p / dp + p / dp - (p / dp) ** 2 - 1;
  if (p > 1 - dp) return ((p - 1) / dp) ** 2 + 2 * ((p - 1) / dp) + 1;
  return 0;
}

export type Wave = "sine" | "tri" | "saw" | "square";
export interface ToneSpec extends Shape {
  freq: Curve;
  wave?: Wave;
  /** Frequency modulation: bells, metal, growls. Depth is in multiples of the note's frequency. */
  fm?: { ratio: number; depth: Curve };
  /** Start of the cycle (0..1), to keep layers from lining up. */
  phase?: number;
  /** Writing past the end continues at the start: for loops. */
  wrap?: boolean;
}

export function tone(out: Samples, s: ToneSpec) {
  const freq = curve(s.freq);
  const depth = s.fm && curve(s.fm.depth);
  const env = envelope(s);
  const start = Math.round((s.at ?? 0) * RATE);
  const n = Math.round(s.len * RATE);
  const wave = s.wave ?? "sine";
  let p = s.phase ?? 0;
  let m = 0;
  for (let i = 0; i < n; i++) {
    const k = i / n;
    let f = freq(k);
    if (s.fm && depth) {
      m += (f * s.fm.ratio) / RATE;
      f += f * depth(k) * Math.sin(m * Math.PI * 2);
    }
    const dp = Math.min(0.5, Math.abs(f) / RATE);
    p += f / RATE;
    p -= Math.floor(p);
    let v: number;
    if (wave === "sine") v = Math.sin(p * Math.PI * 2);
    else if (wave === "tri") v = 1 - 4 * Math.abs(p - 0.5);
    else if (wave === "saw") v = 2 * p - 1 - blep(p, dp);
    else v = (p < 0.5 ? 1 : -1) + blep(p, dp) - blep((p + 0.5) % 1, dp);
    const j = start + i;
    if (j < out.length) out[j] += v * env(i / RATE);
    else if (s.wrap) out[j % out.length] += v * env(i / RATE);
    else break;
  }
}

export type FilterType = "low" | "high" | "band";
/** State-variable filter: stays stable while its frequency sweeps. */
function makeFilter(type: FilterType, q: number) {
  let a = 0;
  let b = 0;
  const k = 1 / q;
  return (x: number, freq: number) => {
    const g = Math.tan((Math.PI * Math.min(freq, RATE * 0.47)) / RATE);
    const h = 1 / (1 + g * (g + k));
    const v3 = x - b;
    const v1 = h * a + g * h * v3;
    const v2 = b + g * v1;
    a = 2 * v1 - a;
    b = 2 * v2 - b;
    return type === "low" ? v2 : type === "band" ? v1 * k : x - k * v1 - v2;
  };
}

export interface NoiseSpec extends Shape {
  rand: () => number;
  type?: FilterType;
  freq: Curve;
  q?: number;
  /** Hold each random value for this many samples: coarse, 8-bit grit. */
  hold?: number;
  wrap?: boolean;
}
export function noise(out: Samples, s: NoiseSpec) {
  const freq = curve(s.freq);
  const env = envelope(s);
  const filter = makeFilter(s.type ?? "low", s.q ?? 0.7);
  const start = Math.round((s.at ?? 0) * RATE);
  const n = Math.round(s.len * RATE);
  const hold = s.hold ?? 1;
  let v = 0;
  for (let i = 0; i < n; i++) {
    if (i % hold === 0) v = s.rand() * 2 - 1;
    const j = start + i;
    const y = filter(v, freq(i / n)) * env(i / RATE);
    if (j < out.length) out[j] += y;
    else if (s.wrap) out[j % out.length] += y;
    else break;
  }
}

/** Filters a whole array in place. On a loop, `loop` runs it twice so the seam matches. */
export function filter(x: Samples, type: FilterType, freq: Curve, q = 0.7, loop = false) {
  const f = makeFilter(type, q);
  const c = curve(freq);
  if (loop) for (let i = 0; i < x.length; i++) f(x[i], c(i / x.length));
  for (let i = 0; i < x.length; i++) x[i] = f(x[i], c(i / x.length));
  return x;
}

/** Saturation: louder, thicker, and never above 1. */
export function drive(x: Samples, amount: number) {
  const top = Math.tanh(amount);
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * amount) / top;
  return x;
}

/** Fewer bits and a lower sample rate. */
export function crush(x: Samples, bits: number, hold: number) {
  const steps = 2 ** (bits - 1);
  let v = 0;
  for (let i = 0; i < x.length; i++) {
    if (i % hold === 0) v = Math.round(x[i] * steps) / steps;
    x[i] = v;
  }
  return x;
}

export function mix(out: Samples, x: Samples, gain = 1, at = 0) {
  const start = Math.round(at * RATE);
  for (let i = 0; i < x.length && start + i < out.length; i++) out[start + i] += x[i] * gain;
  return out;
}

const COMBS = [0.0297, 0.0371, 0.0411, 0.0437];
/** Stone courtyard: four combs and two all-passes. Returns only the echo. */
export function room(x: Samples, seconds: number, { damp = 0.35, spread = 1, loop = false } = {}): Samples {
  const out: Samples = new Float32Array(x.length);
  const passes = loop ? 2 : 1;
  for (const c of COMBS) {
    const d = Math.round(c * spread * RATE);
    const fb = 10 ** ((-3 * c * spread) / seconds);
    const line = new Float32Array(d);
    let low = 0;
    for (let pass = 0; pass < passes; pass++)
      for (let i = 0; i < x.length; i++) {
        const j = (pass * x.length + i) % d;
        const v = line[j];
        low = v * (1 - damp) + low * damp;
        line[j] = x[i] + low * fb;
        if (pass === passes - 1) out[i] += v * 0.25;
      }
  }
  for (const c of [0.005, 0.0017]) {
    const d = Math.round(c * spread * RATE);
    const line = new Float32Array(d);
    for (let i = 0; i < out.length; i++) {
      const v = line[i % d];
      const y = v - 0.7 * out[i];
      line[i % d] = out[i] + 0.7 * y;
      out[i] = y;
    }
  }
  return out;
}

/** Loudest 50 ms, in dB relative to full scale, after removing rumble the ear barely hears. */
export function loudness(x: Samples) {
  const heard = filter(x.slice(), "high", 90, 0.5);
  const win = Math.min(x.length, Math.round(0.05 * RATE));
  let sum = 0;
  let max = 0;
  for (let i = 0; i < heard.length; i++) {
    sum += heard[i] ** 2;
    if (i >= win) sum -= heard[i - win] ** 2;
    max = Math.max(max, sum);
  }
  return 10 * Math.log10(Math.max(1e-12, max / win));
}
export function peak(x: Samples) {
  let p = 0;
  for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]));
  return p;
}

/** Sets the loudness, then rounds off any peak over `ceiling`. */
export function level(x: Samples, db: number, ceiling = 0.95) {
  const g = 10 ** ((db - loudness(x)) / 20);
  const knee = ceiling * 0.7;
  for (let i = 0; i < x.length; i++) {
    const v = x[i] * g;
    const a = Math.abs(v);
    x[i] = a <= knee ? v : Math.sign(v) * (knee + (ceiling - knee) * Math.tanh((a - knee) / (ceiling - knee)));
  }
  return x;
}

export interface StringSpec {
  /** Seconds. */
  at: number;
  len: number;
  freq: number;
  gain: number;
  rand: () => number;
  /** Seconds to ring out. Short = the palm resting on the string. */
  ring: number;
  /** 0 dull … 1 bright. */
  bright: number;
  /** Where it is picked, 0..0.5 of its length: nearer the end is sharper. */
  pick?: number;
  wrap?: boolean;
}
/** A plucked string: a burst of noise going round a loop that loses its treble (Karplus and Strong). */
export function pluck(out: Samples, s: StringSpec) {
  const period = RATE / s.freq;
  const loss = 0.5 - s.bright * 0.45;
  // The averaging filter delays by `loss` samples; the rest is the line, read between samples.
  const line = period - loss;
  const size = Math.ceil(line) + 2;
  const buf = new Float32Array(size);
  const burst = Math.floor(line);
  let soft = 0;
  for (let i = 0; i < burst; i++) {
    soft += (s.rand() * 2 - 1 - soft) * (0.35 + s.bright * 0.5);
    buf[i] = soft;
  }
  const comb = Math.max(1, Math.round(burst * (s.pick ?? 0.14)));
  const picked = buf.slice();
  for (let i = 0; i < burst; i++) buf[i] = picked[i] - picked[(i - comb + burst) % burst] * 0.8;
  const keep = 10 ** ((-3 * period) / RATE / s.ring);
  const start = Math.round(s.at * RATE);
  const n = Math.round(s.len * RATE);
  const release = Math.min(160, n / 4);
  let last = 0;
  let w = burst;
  for (let i = 0; i < n; i++) {
    const r = w - line + size * 2;
    const a = Math.floor(r);
    const f = r - a;
    const y = buf[a % size] * (1 - f) + buf[(a + 1) % size] * f;
    buf[w % size] = (y * (1 - loss) + last * loss) * keep;
    last = y;
    w++;
    const v = y * s.gain * Math.min(1, (n - i) / release);
    const j = start + i;
    if (j < out.length) out[j] += v;
    else if (s.wrap) out[j % out.length] += v;
  }
}

/** A tube amplifier pushed hard. Runs at four times the rate so the new harmonics don't fold back as fizz. */
export function amp(x: Samples, gain: number, bias = 0.15) {
  let prev = x[x.length - 1];
  const down = [makeFilter("low", 0.54), makeFilter("low", 1.3)];
  const over = (v: number, f: (x: number, freq: number) => number) => f(v, (RATE * 0.42) / 4);
  const zero = Math.tanh(bias);
  for (let i = 0; i < x.length; i++) {
    const to = x[i];
    let y = 0;
    for (let k = 1; k <= 4; k++) {
      const v = prev + ((to - prev) * k) / 4;
      const first = Math.tanh(v * gain + bias) - zero;
      y = over(over(Math.tanh(first * 2.2), down[0]), down[1]);
    }
    prev = to;
    x[i] = y;
  }
  return x;
}
