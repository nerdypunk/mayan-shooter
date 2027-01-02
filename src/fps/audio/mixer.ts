// Where every sound meets. Works on a live or an offline context, so the code that plays can be measured.
//
//   weapons, player ───────────────► sum ─► limiter ─► ceiling ─► volume ─► out
//   enemies, world ─► glue ─► bed ───┘ │
//   music ──────────────────► bed ─────┘   `duck` pushes both beds down for a moment, `muffle` takes their top off
//   ui ────────────────────────────────┘
import { RATE, type Samples } from "./dsp";
import type { Bus, SoundDef } from "./types";

export interface PlayOptions {
  /** 0..1 on top of the sound's own level. */
  volume?: number;
  /** -1 left … 1 right. */
  pan?: number;
  /** Metres from the ear: quieter and duller. */
  distance?: number;
  /** 1 = as recorded. */
  rate?: number;
  /** Push enemies, world and music down for a moment: 0..1. */
  duck?: number;
}
/** A sound that is playing. */
export interface Voice {
  move(o: { volume?: number; pan?: number; distance?: number }): void;
  stop(fade?: number): void;
}

type Meta = Omit<SoundDef, "files">;
interface Entry {
  takes: AudioBuffer[];
  meta: Meta;
  recorded: boolean;
}
interface Playing {
  name: string;
  bus: Bus;
  /** How much it would be missed. */
  score: number;
  stop(fade?: number): void;
}

/** Most voices at once, in all and per bus: 40 enemies can't bury the gun or the browser. */
const MAX_VOICES = 48;
const BUS_VOICES: Record<Bus, number> = { weapons: 12, player: 8, enemies: 16, world: 12, ui: 4 };
const WEAPON = /^(jaguar|serpiente|eclipse)\.|^(dry|hit\.enemy|hit\.kill|hit\.weak|finisher\.|melee\.|tool\.)/;
export function busOf(name: string): Bus {
  if (name.startsWith("ui.")) return "ui";
  if (WEAPON.test(name)) return "weapons";
  if (/^(player|pickup|bullet|shell)\./.test(name)) return "player";
  return /^(hit|explosion|arena|victory|ambient)/.test(name) ? "world" : "enemies";
}
/** Defaults for what the registry doesn't say. */
function metaOf(name: string): Meta {
  if (/\.fire$/.test(name)) return { gap: 0.03, priority: 3, max: 6 };
  if (/^hit\.(enemy|world)/.test(name)) return { gap: 0.045, priority: 0 };
  if (/\.(idle|hurt|impact)$/.test(name)) return { gap: 0.1, priority: 0, max: 3 };
  if (/\.(windup|stagger|death|alert)$/.test(name)) return { priority: 2 };
  if (/^(arena|victory|pickup\.weapon|boss|coloso)/.test(name)) return { gap: 0.3, priority: 3, reach: 60 };
  if (/^(finisher|player\.(hurt|death|heart)|explosion)/.test(name)) return { priority: 2 };
  return {};
}

/** tanh above the knee: nothing can leave above 0.97. */
function ceiling() {
  const n = 4097;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    c[i] = Math.sign(x) * (a < 0.75 ? a : 0.75 + 0.22 * Math.tanh((a - 0.75) / 0.22));
  }
  return c;
}
/** Hz: nothing muffled. */
const OPEN = 20000;
const dull = (d: number) => (d > 8 ? Math.max(900, 18000 * Math.exp(-(d - 8) / 24)) : 18000);

export class Mixer {
  readonly ctx: BaseAudioContext;
  /** Music plugs in here. */
  readonly music: GainNode;
  /** Everything, after the ceiling: the player's volume setting. */
  readonly volume: GainNode;
  readonly buses: Record<Bus, GainNode>;
  private beds: { node: GainNode; depth: number }[];
  private ears: BiquadFilterNode;
  private bank = new Map<string, Entry>();
  private lastAt = new Map<string, number>();
  private lastTake = new Map<string, number>();
  private playing = new Set<Playing>();

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
    const gain = (v: number) => new GainNode(ctx, { gain: v });
    this.buses = { weapons: gain(1), player: gain(1), enemies: gain(1), world: gain(1), ui: gain(1) };
    this.music = gain(1);
    this.volume = gain(1);
    const sum = gain(0.9);
    this.ears = new BiquadFilterNode(ctx, { type: "lowpass", frequency: OPEN, Q: 0 });
    const musicBed = gain(1);
    const fxBed = gain(1);
    this.beds = [{ node: musicBed, depth: 1 }, { node: fxBed, depth: 0.5 }];
    const glue = new DynamicsCompressorNode(ctx, { threshold: -20, knee: 10, ratio: 3, attack: 0.004, release: 0.16 });
    const limiter = new DynamicsCompressorNode(ctx, { threshold: -5, knee: 2, ratio: 20, attack: 0.001, release: 0.09 });
    const clip = new WaveShaperNode(ctx, { curve: ceiling() });
    for (const b of ["weapons", "player", "ui"] as const) this.buses[b].connect(sum);
    for (const b of ["enemies", "world"] as const) this.buses[b].connect(glue);
    // Chrome's compressors add their own make-up gain; these gains take it back out.
    glue.connect(gain(0.55)).connect(fxBed).connect(this.ears);
    this.music.connect(musicBed).connect(this.ears).connect(sum);
    sum.connect(limiter).connect(gain(0.8)).connect(clip).connect(this.volume).connect(ctx.destination);
  }

  get voices() {
    return this.playing.size;
  }
  buffer(channels: Samples[]) {
    const b = new AudioBuffer({ length: channels[0].length, numberOfChannels: channels.length, sampleRate: RATE });
    channels.forEach((c, i) => b.copyToChannel(c, i));
    return b;
  }
  /** A synthesized sound: only used while there is no file for it. */
  addSound(name: string, takes: Samples[]) {
    if (this.bank.get(name)?.recorded) return;
    this.bank.set(name, { takes: takes.map((t) => this.buffer([t])), meta: metaOf(name), recorded: false });
  }
  addRecording(name: string, takes: AudioBuffer[], meta: Meta) {
    this.bank.set(name, { takes, meta: { ...metaOf(name), ...meta }, recorded: true });
  }
  has(name: string) {
    return this.bank.has(name);
  }

  /** Makes room for a newcomer by stopping whatever matters least. False if that is the newcomer. */
  private room(name: string, bus: Bus, score: number, max: number) {
    const tooMany = (list: Playing[], limit: number) => {
      if (list.length < limit) return true;
      const least = list.reduce((a, b) => (b.score < a.score ? b : a));
      if (least.score > score) return false;
      least.stop(0.02);
      return true;
    };
    const all = [...this.playing];
    return tooMany(all.filter((v) => v.name === name), max) && tooMany(all.filter((v) => v.bus === bus), BUS_VOICES[bus]) && tooMany(all, MAX_VOICES);
  }

  play(name: string, o: PlayOptions = {}, at = this.ctx.currentTime): Voice | null {
    const entry = this.bank.get(name);
    if (!entry) return null;
    const { takes, meta } = entry;
    if (at - (this.lastAt.get(name) ?? -9) < (meta.gap ?? 0.06)) return null;
    const base = 10 ** ((meta.db ?? 0) / 20);
    const loud = (v = 1, d = 0) => (v * base) / (1 + (Math.max(0, d - 4) / (meta.reach ?? 14)) ** 1.3);
    const g = loud(o.volume, o.distance);
    if (g < 0.015 * base && !meta.loop) return null;
    const bus = meta.bus ?? busOf(name);
    const score = g * 4 ** (meta.priority ?? 1);
    if (!this.room(name, bus, score, meta.max ?? 4)) return null;
    this.lastAt.set(name, at);

    // Never the same take twice in a row.
    const last = this.lastTake.get(name) ?? -1;
    const take = takes.length === 1 ? 0 : (last + 1 + Math.floor(Math.random() * (takes.length - 1))) % takes.length;
    this.lastTake.set(name, take);

    const { ctx } = this;
    const vary = meta.vary ?? 0.03;
    const src = new AudioBufferSourceNode(ctx, { buffer: takes[take], loop: meta.loop, playbackRate: (o.rate ?? 1) * (1 - vary + Math.random() * vary * 2) });
    const level = new GainNode(ctx, { gain: g });
    const spatial = o.distance !== undefined || o.pan !== undefined || meta.loop;
    const air = spatial ? new BiquadFilterNode(ctx, { type: "lowpass", frequency: dull(o.distance ?? 0), Q: 0.3 }) : null;
    const pan = spatial ? new StereoPannerNode(ctx, { pan: o.pan ?? 0 }) : null;
    if (air && pan) src.connect(air).connect(level).connect(pan).connect(this.buses[bus]);
    else src.connect(level).connect(this.buses[bus]);

    const voice: Playing = {
      name,
      bus,
      score,
      stop: (fade = 0.05) => {
        this.playing.delete(voice);
        level.gain.setTargetAtTime(0, ctx.currentTime, fade / 3);
        src.stop(ctx.currentTime + fade * 1.5);
      },
    };
    this.playing.add(voice);
    src.onended = () => {
      this.playing.delete(voice);
      (pan ?? level).disconnect();
    };
    src.start(at);
    if (o.duck) this.duck(o.duck, at);
    return {
      stop: voice.stop,
      move: (m) => {
        const t = ctx.currentTime;
        level.gain.setTargetAtTime(loud(m.volume, m.distance), t, 0.05);
        voice.score = loud(m.volume, m.distance) * 4 ** (meta.priority ?? 1);
        air?.frequency.setTargetAtTime(dull(m.distance ?? 0), t, 0.05);
        pan?.pan.setTargetAtTime(m.pan ?? 0, t, 0.05);
      },
    };
  }

  /** A heavy blow: everything but the guns and the player's own body sounds from under water for a moment. 0..1. */
  muffle(amount: number, at = this.ctx.currentTime) {
    const { frequency } = this.ears;
    frequency.cancelScheduledValues(at);
    frequency.setTargetAtTime(1500 - 1050 * amount, at, 0.012);
    frequency.setTargetAtTime(OPEN, at + 0.15 + 0.3 * amount, 0.5);
  }
  private duck(amount: number, at: number) {
    for (const { node, depth } of this.beds) {
      node.gain.cancelScheduledValues(at);
      node.gain.setTargetAtTime(1 - amount * depth, at, 0.012);
      node.gain.setTargetAtTime(1, at + 0.16, 0.22);
    }
  }
}
