// Plays the loops of score.ts and follows the fight: layers come in on the bar, with a beat of
// silence and a hit before the whole band does.
import type { BakedMusic } from "./bake.worker";
import { barOf, STEM_NAMES, type Stem, type TrackName } from "./score";
import type { Mixer } from "./mixer";

/**
 * 1 the arena has closed · 2 fighting · 3 the fight at its worst. Level 0 is `calm`, on its own.
 * Each row is how loud every stem is.
 */
const LEVELS: Record<Stem, number>[] = [
  { pulse: 0, drums: 0, bass: 0, guitars: 0, choir: 0 },
  { pulse: 1.2, drums: 0, bass: 0.5, guitars: 0, choir: 0 },
  { pulse: 0.5, drums: 1, bass: 0.9, guitars: 1, choir: 0 },
  { pulse: 0.6, drums: 1.1, bass: 1, guitars: 1.1, choir: 1 },
];
const CALM = 1.3;
/** Made while the page loads; the others when `prepare` asks. */
export const FIRST_TRACK: TrackName = "plaza";
export type Mood = "play" | "paused" | "dead";

interface Playing {
  track: TrackName;
  startedAt: number;
  gains: Map<Stem, GainNode>;
  sources: AudioBufferSourceNode[];
}

export class Music {
  private stems = new Map<Stem, AudioBuffer>();
  /** Whose stems those are. */
  private ready: TrackName = FIRST_TRACK;
  private drop: AudioBuffer | null = null;
  private calm: GainNode;
  private playing: Playing | null = null;
  private tone: BiquadFilterNode;
  private fader: GainNode;
  level = 0;

  /** `bake` asks for a track; its stems come back through `add`. */
  constructor(private mixer: Mixer, private bake: (t: TrackName) => void) {
    const { ctx } = mixer;
    this.tone = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 15000, Q: 0.4 });
    this.fader = new GainNode(ctx, { gain: 1 });
    this.calm = new GainNode(ctx, { gain: 0 });
    this.calm.connect(this.tone).connect(this.fader).connect(mixer.music);
  }

  /** Call it well before the fight: making a track takes a few seconds. */
  prepare(track: TrackName) {
    if (this.ready === track) return;
    this.ready = track;
    this.stems.clear();
    this.bake(track);
  }

  add(b: BakedMusic) {
    const { ctx } = this.mixer;
    const buffer = this.mixer.buffer(b.channels);
    if (b.loop === "drop") this.drop = buffer;
    else if (b.loop === "calm") {
      const src = new AudioBufferSourceNode(ctx, { buffer, loop: true });
      src.connect(this.calm);
      src.start();
      if (this.level === 0) this.calm.gain.setTargetAtTime(CALM, ctx.currentTime, 1);
    } else if (b.track === this.ready) {
      this.stems.set(b.loop, buffer);
      if (this.level > 0 && !this.playing) this.begin(ctx.currentTime);
    }
  }

  private begin(now: number) {
    if (this.stems.size < STEM_NAMES.length) return; // still being made: `add` tries again
    const { ctx } = this.mixer;
    const p: Playing = { track: this.ready, startedAt: now + 0.06, gains: new Map(), sources: [] };
    for (const [stem, buffer] of this.stems) {
      const gain = new GainNode(ctx, { gain: LEVELS[this.level][stem] });
      const src = new AudioBufferSourceNode(ctx, { buffer, loop: true });
      src.connect(gain).connect(this.tone);
      src.start(p.startedAt);
      p.gains.set(stem, gain);
      p.sources.push(src);
    }
    this.playing = p;
    this.calm.gain.cancelScheduledValues(now);
    this.calm.gain.setTargetAtTime(0, now, 0.25);
  }

  private end(now: number) {
    const p = this.playing;
    if (!p) return;
    this.playing = null;
    for (const gain of p.gains.values()) {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, 0.55);
    }
    p.sources.forEach((s) => s.stop(now + 4));
    this.calm.gain.cancelScheduledValues(now);
    this.calm.gain.setTargetAtTime(CALM, now + 1.5, 1.2);
  }

  setLevel(level: number, now = this.mixer.ctx.currentTime) {
    if (level === this.level) return;
    const before = this.level;
    this.level = level;
    if (level === 0) return this.end(now);
    if (!this.playing) return this.begin(now);

    const p = this.playing;
    const bar = barOf(p.track);
    const entrance = before === 1 && level > 1;
    const hush = entrance ? bar / 4 : 0;
    const bars = Math.max(0, Math.ceil((now + 0.03 + hush - p.startedAt) / bar));
    const at = p.startedAt + bars * bar;
    for (const [stem, gain] of p.gains) {
      gain.gain.cancelScheduledValues(now);
      if (entrance) gain.gain.setTargetAtTime(0, at - hush, 0.01);
      gain.gain.setTargetAtTime(LEVELS[level][stem], at, level > before ? 0.004 : 0.6);
    }
    if (!entrance || !this.drop) return;
    const src = new AudioBufferSourceNode(this.mixer.ctx, { buffer: this.drop });
    src.connect(this.tone);
    src.start(at);
  }

  setMood(mood: Mood, now = this.mixer.ctx.currentTime) {
    const [freq, gain, time] = { play: [15000, 1, 0.12], paused: [420, 0.55, 0.12], dead: [170, 0.35, 0.7] }[mood];
    this.tone.frequency.cancelScheduledValues(now);
    this.tone.frequency.setTargetAtTime(freq, now, time);
    this.fader.gain.cancelScheduledValues(now);
    this.fader.gain.setTargetAtTime(gain, now, time);
  }
}
