// The one mixer the game plays through, and the worker that fills it.
import { useSettings } from "../core/settings";
import type { Baked } from "./bake.worker";
import { Mixer, type PlayOptions, type Voice } from "./mixer";
import { Music, preloadMusic } from "./music";
import { SFX } from "./sfx";

let mixer: Mixer | null = null;
/** The browser has no sound to give: play on without it, and don't ask again on every key. */
let silent = false;
let music: Music | null = null;
/** What the worker made before the first click. */
let waiting: Baked[] = [];
let worker: Worker | null = null;

function store(b: Baked) {
  if (!mixer || !music) waiting.push(b);
  else mixer.addSound(b.sound, b.takes);
}

/** Downloads every file at once; a name that also has a recipe in sounds.ts switches over as its files arrive. */
const files = new Map<string, Promise<ArrayBuffer[]>>();
function download() {
  const get = async (url: string) => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    return r.arrayBuffer();
  };
  // The guns have no recipe to fall back on, so a lost download gets a second chance.
  const retry = (url: string) => get(url).catch(() => new Promise((r) => setTimeout(r, 1500)).then(() => get(url)));
  for (const [name, def] of Object.entries(SFX)) {
    const all = Promise.all(def.files.map(retry));
    all.catch((e) => console.warn(`Sound "${name}" did not load.`, e));
    files.set(name, all);
  }
}
function decode(m: Mixer) {
  for (const [name, all] of files)
    all
      .then((raw) => Promise.all(raw.map((r) => m.ctx.decodeAudioData(r))))
      .then((takes) => m.addRecording(name, takes, SFX[name]))
      .catch(() => {}); // already reported, or unreadable: the recipe stays, if it has one
}

/** Starts making and downloading the sounds, so they are ready before the first shot. */
export function bakeAudio() {
  if (worker) return;
  preloadMusic();
  download();
  worker = new Worker(new URL("./bake.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (e: MessageEvent<Baked>) => store(e.data);
  worker.onerror = (e) => console.warn("No sound: the audio worker failed.", e.message);
}

/** Browsers only allow sound after a click or key press: call it from one. */
export function unlockAudio() {
  if (silent) return;
  if (!mixer) {
    let ctx: AudioContext;
    try {
      ctx = new AudioContext({ latencyHint: "interactive" });
    } catch (e) {
      silent = true;
      return console.warn("No sound: the browser refused an audio context.", e);
    }
    const m = (mixer = new Mixer(ctx));
    music = new Music(m);
    const apply = () => {
      const { volume, musicVolume } = useSettings.getState();
      // Squared: the slider feels even from end to end.
      m.volume.gain.setTargetAtTime(volume ** 2, ctx.currentTime, 0.02);
      m.music.gain.setTargetAtTime(musicVolume ** 2 * 2.7, ctx.currentTime, 0.02);
    };
    apply();
    useSettings.subscribe(apply);
    document.addEventListener("visibilitychange", () => void (document.hidden ? ctx.suspend() : ctx.resume()));
    waiting.forEach(store);
    waiting = [];
    decode(m);
  }
  const { ctx } = mixer;
  if (ctx instanceof AudioContext && ctx.state !== "running") void ctx.resume();
}

export const playSound = (name: string, o?: PlayOptions): Voice | null => mixer?.play(name, o) ?? null;
export const muffle = (amount: number) => mixer?.muffle(amount);
/** Plays the first of these names that exists: the most specific one first. */
export const playFirst = (names: string[], o?: PlayOptions) => playSound(names.find(hasSound) ?? names[0], o);
export const hasSound = (name: string) => !!mixer?.has(name);
export const getMusic = () => music;

/** Places that hum, crackle or roar without stopping. The nearest few are heard. */
export interface Emitter {
  /** A sound with `loop: true`. */
  sound: string;
  pos: { x: number; y: number; z: number };
}
export const emitters = new Set<Emitter>();
/** Returns the function that removes it, which fits a React effect. */
export function addEmitter(e: Emitter) {
  emitters.add(e);
  return () => void emitters.delete(e);
}
