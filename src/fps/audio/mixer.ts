// Where every sound meets: effects, music and interface go through one limiter and a hard ceiling,
// so a loud fight gets dense, never clipped. Works on a live or an offline context, so the same
// code that plays can be measured.
import { RATE, type Samples } from "./dsp";

export interface PlayOptions {
  /** 0..1 on top of the sound's own level. */
  volume?: number;
  /** -1 left … 1 right. */
  pan?: number;
  /** Metres from the ear: quieter and duller. */
  distance?: number;
  /** 1 = as baked. */
  rate?: number;
  /** Push the music down for a moment: 0..1. */
  duck?: number;
}

const MAX_VOICES = 36;
/** The same sound can't start twice within this (s): shotgun pellets and crowds become one hit. */
const GAP: [RegExp, number][] = [
  [/^hit\.(enemy|world)$/, 0.045],
  [/\.fire$/, 0.03],
  [/\.(hurt|idle)$/, 0.12],
  [/^(arena|victory|pickup\.weapon)/, 0.5],
];
const DEFAULT_GAP = 0.06;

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

export class Mixer {
  readonly ctx: BaseAudioContext;
  /** Music plugs in here. */
  readonly music: GainNode;
  /** Everything, after the ceiling: the player's volume setting. */
  readonly volume: GainNode;
  private sfx: GainNode;
  private ui: GainNode;
  private duckGain: GainNode;
  private bank = new Map<string, AudioBuffer[]>();
  private lastAt = new Map<string, number>();
  private lastTake = new Map<string, number>();
  private voices = 0;

  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
    const gain = (v: number) => new GainNode(ctx, { gain: v });
    this.sfx = gain(1);
    this.ui = gain(1);
    this.music = gain(1);
    this.duckGain = gain(1);
    this.volume = gain(1);
    const glue = new DynamicsCompressorNode(ctx, { threshold: -16, knee: 10, ratio: 3, attack: 0.003, release: 0.14 });
    const limiter = new DynamicsCompressorNode(ctx, { threshold: -5, knee: 2, ratio: 20, attack: 0.001, release: 0.09 });
    // Chrome's compressors add their own make-up gain; this takes it back out.
    const trim = gain(0.62);
    const clip = new WaveShaperNode(ctx, { curve: ceiling() });
    this.sfx.connect(glue).connect(trim).connect(limiter);
    this.ui.connect(limiter);
    this.music.connect(this.duckGain).connect(limiter);
    limiter.connect(gain(0.8)).connect(clip).connect(this.volume).connect(ctx.destination);
  }

  buffer(channels: Samples[]) {
    const b = new AudioBuffer({ length: channels[0].length, numberOfChannels: channels.length, sampleRate: RATE });
    channels.forEach((c, i) => b.copyToChannel(c, i));
    return b;
  }
  addSound(name: string, takes: Samples[]) {
    this.bank.set(name, takes.map((t) => this.buffer([t])));
  }
  has(name: string) {
    return this.bank.has(name);
  }

  play(name: string, o: PlayOptions = {}, at = this.ctx.currentTime) {
    const takes = this.bank.get(name);
    if (!takes) return;
    const gap = GAP.find(([re]) => re.test(name))?.[1] ?? DEFAULT_GAP;
    if (at - (this.lastAt.get(name) ?? -9) < gap) return;
    const d = o.distance ?? 0;
    const g = (o.volume ?? 1) / (1 + (Math.max(0, d - 4) / 14) ** 1.3);
    // When it is crowded, what is far away goes first.
    if (g < 0.02 || this.voices >= MAX_VOICES || (this.voices > MAX_VOICES * 0.7 && g < 0.3)) return;
    this.lastAt.set(name, at);

    // Never the same take twice in a row.
    const last = this.lastTake.get(name) ?? -1;
    const take = takes.length === 1 ? 0 : (last + 1 + Math.floor(Math.random() * (takes.length - 1))) % takes.length;
    this.lastTake.set(name, take);

    const { ctx } = this;
    const src = new AudioBufferSourceNode(ctx, { buffer: takes[take], playbackRate: (o.rate ?? 1) * (0.97 + Math.random() * 0.06) });
    let end: AudioNode = src.connect(new GainNode(ctx, { gain: g }));
    if (d > 8) end = end.connect(new BiquadFilterNode(ctx, { type: "lowpass", frequency: Math.max(900, 16000 * Math.exp(-(d - 8) / 22)), Q: 0.3 }));
    if (o.pan) end = end.connect(new StereoPannerNode(ctx, { pan: o.pan }));
    end.connect(name.startsWith("ui.") ? this.ui : this.sfx);
    this.voices++;
    src.onended = () => {
      this.voices--;
      end.disconnect();
    };
    src.start(at);
    if (o.duck) {
      const p = this.duckGain.gain;
      p.cancelScheduledValues(at);
      p.setTargetAtTime(1 - o.duck, at, 0.012);
      p.setTargetAtTime(1, at + 0.16, 0.22);
    }
  }
}
