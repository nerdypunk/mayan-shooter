// Small synthesizer: every sound is made here, no audio files.
import { useSettings } from "../core/settings";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;

/** Browsers only allow sound after a click or key press: call it from one. */
export function unlockAudio() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    master.connect(limiter).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const apply = () => void (master!.gain.value = useSettings.getState().volume);
    apply();
    useSettings.subscribe(apply);
  }
  void ctx.resume();
}

interface Env {
  /** Seconds. */
  length: number;
  volume: number;
  /** Seconds from now. */
  delay?: number;
}

function envelope({ length, volume, delay = 0 }: Env) {
  const t = ctx!.currentTime + delay;
  const g = ctx!.createGain();
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  g.connect(master!);
  return { g, t };
}

/** A note sliding from one pitch to another (Hz). */
export function tone(from: number, to: number, e: Env & { type?: OscillatorType }) {
  if (!ctx) return;
  const { g, t } = envelope(e);
  const o = ctx.createOscillator();
  o.type = e.type ?? "square";
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + e.length);
  o.connect(g);
  o.start(t);
  o.stop(t + e.length);
}

/** Filtered noise: shots, steps, impacts. */
export function hiss(from: number, to: number, e: Env & { filter?: BiquadFilterType }) {
  if (!ctx) return;
  const { g, t } = envelope(e);
  const s = ctx.createBufferSource();
  s.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = e.filter ?? "lowpass";
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + e.length);
  s.connect(f).connect(g);
  s.start(t, Math.random() * 0.5, e.length);
}
