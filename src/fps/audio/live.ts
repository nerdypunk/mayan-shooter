// The one mixer the game plays through, and the worker that fills it.
import { useSettings } from "../core/settings";
import type { Baked } from "./bake.worker";
import { Mixer, type PlayOptions } from "./mixer";
import { Music } from "./music";

let mixer: Mixer | null = null;
let music: Music | null = null;
/** What the worker made before the first click. */
let waiting: Baked[] = [];
let worker: Worker | null = null;

function store(b: Baked) {
  if (!mixer || !music) waiting.push(b);
  else if ("sound" in b) mixer.addSound(b.sound, b.takes);
  else music.addStem(b.stem, b.channels);
}

/** Starts making the sounds, so they are ready before the first shot. */
export function bakeAudio() {
  if (worker) return;
  worker = new Worker(new URL("./bake.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (e: MessageEvent<Baked>) => store(e.data);
  worker.onerror = (e) => console.warn("No sound: the audio worker failed.", e.message);
}

/** Browsers only allow sound after a click or key press: call it from one. */
export function unlockAudio() {
  if (!mixer) {
    const ctx = new AudioContext({ latencyHint: "interactive" });
    const m = (mixer = new Mixer(ctx));
    music = new Music(m);
    const apply = () => {
      const { volume, musicVolume } = useSettings.getState();
      // Squared: the slider feels even from end to end.
      m.volume.gain.setTargetAtTime(volume ** 2, ctx.currentTime, 0.02);
      m.music.gain.setTargetAtTime(musicVolume ** 2 * 1.6, ctx.currentTime, 0.02);
    };
    apply();
    useSettings.subscribe(apply);
    document.addEventListener("visibilitychange", () => void (document.hidden ? ctx.suspend() : ctx.resume()));
    waiting.forEach(store);
    waiting = [];
  }
  const { ctx } = mixer;
  if (ctx instanceof AudioContext && ctx.state !== "running") void ctx.resume();
}

export const playSound = (name: string, o?: PlayOptions) => mixer?.play(name, o);
export const hasSound = (name: string) => !!mixer?.has(name);
export const getMusic = () => music;
