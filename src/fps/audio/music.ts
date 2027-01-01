// Plays the loops of score.ts together and fades them in and out with the fight, on the bar.
import { BAR_SECONDS, STEM_NAMES, type Stem } from "./score";
import type { Samples } from "./dsp";
import type { Mixer } from "./mixer";

/**
 * 0 exploring · 1 the arena has closed · 2 fighting · 3 the fight at its worst.
 * Each row is how loud every stem is at that level.
 */
const LEVELS: Record<Stem, number>[] = [
  { calm: 1.6, pulse: 0, drums: 0, bass: 0, guitars: 0, choir: 0 },
  { calm: 0.7, pulse: 1, drums: 0, bass: 0.55, guitars: 0, choir: 0 },
  { calm: 0, pulse: 0.8, drums: 0.9, bass: 0.9, guitars: 0.9, choir: 0 },
  { calm: 0, pulse: 0.7, drums: 1.1, bass: 1, guitars: 1.1, choir: 1 },
];
export type Mood = "play" | "paused" | "dead";

export class Music {
  private stems = new Map<Stem, GainNode>();
  private buffers = new Map<Stem, AudioBuffer>();
  private tone: BiquadFilterNode;
  private fader: GainNode;
  private startedAt = -1;
  level = 0;

  constructor(private mixer: Mixer) {
    const { ctx } = mixer;
    this.tone = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 15000, Q: 0.4 });
    this.fader = new GainNode(ctx, { gain: 1 });
    this.tone.connect(this.fader).connect(mixer.music);
  }

  /** The loops start when the last one arrives, all on the same sample. */
  addStem(name: Stem, channels: Samples[]) {
    this.buffers.set(name, this.mixer.buffer(channels));
    if (this.buffers.size < STEM_NAMES.length) return;
    const { ctx } = this.mixer;
    this.startedAt = ctx.currentTime + 0.1;
    for (const [stem, buffer] of this.buffers) {
      const gain = new GainNode(ctx, { gain: 0 });
      const src = new AudioBufferSourceNode(ctx, { buffer, loop: true });
      src.connect(gain).connect(this.tone);
      src.start(this.startedAt);
      gain.gain.setTargetAtTime(LEVELS[this.level][stem], this.startedAt, 0.5);
      this.stems.set(stem, gain);
    }
  }

  /** Takes effect on the next bar: quick to build, slow to calm down. */
  setLevel(level: number, now = this.mixer.ctx.currentTime) {
    if (level === this.level) return;
    const rising = level > this.level;
    this.level = level;
    if (this.startedAt < 0) return;
    const bars = Math.max(0, Math.ceil((now + 0.02 - this.startedAt) / BAR_SECONDS));
    const at = this.startedAt + bars * BAR_SECONDS;
    for (const [stem, gain] of this.stems) {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(LEVELS[level][stem], at, rising ? 0.03 : 0.9);
    }
  }

  setMood(mood: Mood, now = this.mixer.ctx.currentTime) {
    const [freq, gain, time] = { play: [15000, 1, 0.12], paused: [420, 0.55, 0.12], dead: [170, 0.35, 0.7] }[mood];
    this.tone.frequency.cancelScheduledValues(now);
    this.tone.frequency.setTargetAtTime(freq, now, time);
    this.fader.gain.cancelScheduledValues(now);
    this.fader.gain.setTargetAtTime(gain, now, time);
  }
}
