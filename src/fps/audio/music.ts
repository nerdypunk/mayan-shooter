import type { Mixer } from "./mixer";
import { audioFile, levels, pieces, score, stems, type Piece } from "./score";

const raw = new Map<string, Promise<ArrayBuffer>>();
const decoded = new Map<string, Promise<AudioBuffer>>();
const keys = (piece: Piece) => stems.map(s => `${piece}-${s}`);
let decoder: OfflineAudioContext;

function download(key: string) {
  if (!raw.has(key)) {
    const request = fetch(audioFile(key)).then(r => {
      if (!r.ok) throw Error(`${key}: ${r.status}`);
      return r.arrayBuffer();
    });
    request.catch(() => raw.delete(key));
    raw.set(key, request);
  }
  return raw.get(key)!;
}

function read(key: string) {
  if (!decoded.has(key)) {
    const request = download(key).then(bytes => {
      decoder ??= new OfflineAudioContext(1, 1, 48000);
      return decoder.decodeAudioData(bytes.slice(0));
    });
    request.catch(() => decoded.delete(key));
    decoded.set(key, request);
  }
  return decoded.get(key)!;
}

export function preloadMusic() {
  for (const key of ["dread", "death", "taken"]) void read(key);
  const first = Promise.allSettled(keys("mandibula").map(read));
  void first.then(async () => {
    for (const piece of pieces.slice(1)) await Promise.allSettled(keys(piece).map(download));
  });
}

interface Layer {
  src: AudioBufferSourceNode;
  gain: GainNode;
}

interface Band {
  piece: Piece;
  start: number;
  layers: Layer[];
}

export interface Run {
  wave: number;
  pace: "surge" | "peak" | "breather";
  eclipse: number;
  powers: unknown[];
  shards: number;
  boss: number | null;
}

export class Music {
  private band?: Band;
  private pending?: Piece;
  private dread?: Layer;
  private tone: BiquadFilterNode;
  private bus: GainNode;
  private shards = 0;
  private kills: number[] = [];
  private hold = 0;
  private retriedAt = -10;
  level = 0;

  constructor(private mixer: Mixer) {
    const { ctx } = mixer;
    this.tone = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 18000, Q: 0.1 });
    this.bus = new GainNode(ctx);
    this.tone.connect(this.bus).connect(mixer.music);
    read("dread").then(buffer => {
      this.dread = this.loop(buffer, ctx.currentTime, levels[this.band ? this.level : 0][3]);
    }).catch(() => console.warn("No music bed"));
  }

  private loop(buffer: AudioBuffer, at: number, amount: number): Layer {
    const { ctx } = this.mixer;
    const src = new AudioBufferSourceNode(ctx, { buffer, loop: true });
    const gain = new GainNode(ctx, { gain: amount });
    src.connect(gain).connect(this.tone);
    src.start(at);
    return { src, gain };
  }

  private beat() {
    const now = this.mixer.ctx.currentTime;
    if (!this.band) return now + .012;
    const beat = 60 / score[this.band.piece].bpm;
    return this.band.start + Math.max(0, Math.ceil((now + .012 - this.band.start) / beat)) * beat;
  }

  private fade(layer: Layer, amount: number, at: number, tau = .028) {
    layer.gain.gain.cancelScheduledValues(this.mixer.ctx.currentTime);
    layer.gain.gain.setTargetAtTime(amount, at, tau);
  }

  private stop(at: number) {
    for (const layer of this.band?.layers ?? []) {
      this.fade(layer, 0, at, .044);
      layer.src.stop(at + .29);
    }
    this.band = undefined;
    this.pending = undefined;
  }

  private cue(piece: Piece) {
    if (piece === this.band?.piece) {
      this.pending = undefined;
      return;
    }
    if (this.pending === piece || this.mixer.ctx.currentTime < this.retriedAt + 4) return;
    this.pending = piece;
    Promise.all(keys(piece).map(read)).then(buffers => {
      if (this.pending !== piece) return;
      const start = this.beat();
      this.stop(start);
      const layers = buffers.map((b, i) => this.loop(b, start, levels[this.level][i]));
      this.band = { piece, start, layers };
      if (this.dread) this.fade(this.dread, levels[this.level][3], start);
      for (const old of pieces) {
        if (old !== piece) for (const key of keys(old)) decoded.delete(key);
      }
    }).catch(() => {
      if (this.pending !== piece) return;
      this.pending = undefined;
      this.retriedAt = this.mixer.ctx.currentTime;
      console.warn(`Missing music: ${piece}`);
    });
  }

  hit(name: "death" | "taken") {
    const { ctx } = this.mixer;
    read(name).then(buffer => {
      const src = new AudioBufferSourceNode(ctx, { buffer });
      src.connect(this.mixer.music);
      src.start();
    }).catch(() => {});
  }

  kill(time: number) {
    this.kills.push(time);
  }

  follow(run: Run, alive: number, health: number, time: number) {
    if (run.shards > this.shards) this.hit("taken");
    this.shards = run.shards;
    while (this.kills.length && this.kills[0] < time - 5) this.kills.shift();
    if (run.wave > 0) this.cue(run.boss !== null ? "coloso" : pieces[(run.wave - 1) % 3]);
    const fury = run.boss !== null || run.pace === "peak" || run.eclipse >= .75 ||
      alive >= 13 || run.powers.length || this.kills.length >= 5 || (health < 33 && alive >= 3);
    const want = !run.wave || (run.pace === "breather" && run.boss === null) ? 0
      : fury ? 3 : alive >= 4 || this.kills.length >= 2 ? 2 : 1;
    if (want >= this.level) this.hold = time + 2;
    if (want === this.level || (want > 0 && want < this.level && time < this.hold)) return;
    this.level = want;
    const at = this.beat();
    this.band?.layers.forEach((layer, i) => this.fade(layer, levels[want][i], at));
    if (this.dread) this.fade(this.dread, levels[this.band ? want : 0][3], at, .09);
  }

  reset() {
    const now = this.mixer.ctx.currentTime;
    this.stop(now);
    this.shards = this.level = this.hold = 0;
    this.kills = [];
    if (this.dread) this.fade(this.dread, 1, now);
    this.setMood("play");
  }

  setMood(mood: "play" | "paused" | "dead") {
    const now = this.mixer.ctx.currentTime;
    if (mood === "dead") {
      this.stop(now);
      this.level = 0;
      if (this.dread) this.fade(this.dread, 1, now);
    }
    this.tone.frequency.setTargetAtTime(mood === "play" ? 18000 : 520, now, .075);
    this.bus.gain.setTargetAtTime(mood === "play" ? 1 : .38, now, .11);
  }
}
