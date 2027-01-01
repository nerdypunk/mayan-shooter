// The night changes with the wave. Each theme has a mood and a second choice, so two waves in a row never
// look the same. The run starts in the plain eclipse, which costs nothing: `look.active` is false and the
// extra pass in Post.tsx is skipped. Force one from the console with `fps.mood.wave = "storm"` (null = back).
import { MathUtils, Vector3, type Camera } from "three";
import { shared } from "../../voxel/material";
import { playSound } from "../audio/live";
import { on } from "../core/events";
import { getPhase } from "../core/session";
import { useSettings } from "../core/settings";
import { mood } from "./mood";

type RGB = [number, number, number];
interface Look {
  /** Multiplies the light that doesn't come from a fire, a shot or an explosion. */
  ambient: RGB;
  /** Light around the player, so what is close can always be read. */
  fill: number;
  /** Multiplies the light of the fires. */
  fire: number;
  /** How grey the ground, the stone and the creatures turn (fires keep their colour). */
  drain: number;
  /** Colour of the air, how much of it per metre, and how much more lies on the ground up to `fogHeight`. */
  air: RGB;
  haze: number;
  ground: number;
  fogHeight: number;
  /** The fires glow in the air. */
  glow: number;
  sky: RGB;
  skyDrain: number;
  /** 0..1: clouds over the whole sky. */
  cover: number;
  /** Multiplies the ring of the eclipse and its glow. */
  corona: RGB;
  horizon: RGB;
  sunHaze: RGB;
  gun: RGB;
  ash: number;
  embers: number;
  rain: number;
  lightning: number;
}

const ECLIPSE: Look = {
  ambient: [1, 1, 1],
  fill: 0,
  fire: 1,
  drain: 0,
  air: [0.1, 0.06, 0.055],
  haze: 0,
  ground: 0,
  fogHeight: 1.5,
  glow: 0,
  sky: [1, 1, 1],
  skyDrain: 0,
  cover: 0,
  corona: [1, 1, 1],
  horizon: [0.219, 0.054, 0.084],
  sunHaze: [0.93, 0.147, 0.053],
  gun: [1, 1, 1],
  ash: 0,
  embers: 0,
  rain: 0,
  lightning: 0,
};

const MOODS = {
  eclipse: ECLIPSE,
  /** The dead: cold fog to the chest, the sun a pale ring behind it. */
  dead: {
    ...ECLIPSE,
    ambient: [0.62, 0.74, 0.76],
    fill: 0.08,
    drain: 0.6,
    air: [0.105, 0.125, 0.122],
    haze: 0.007,
    ground: 0.2,
    fogHeight: 1.3,
    glow: 1,
    sky: [0.3, 0.37, 0.38],
    skyDrain: 0.95,
    cover: 0.75,
    corona: [0.45, 0.5, 0.48],
    horizon: [0.16, 0.16, 0.16],
    sunHaze: [0.3, 0.26, 0.22],
    gun: [0.74, 0.82, 0.85],
  },
  /** The eclipse bleeds. */
  blood: {
    ...ECLIPSE,
    ambient: [1.05, 0.4, 0.34],
    fill: 0.1,
    drain: 0.25,
    air: [0.11, 0.012, 0.009],
    haze: 0.007,
    ground: 0.03,
    fogHeight: 2.5,
    glow: 0.5,
    sky: [0.5, 0.11, 0.09],
    skyDrain: 0.15,
    cover: 0.15,
    corona: [3.6, 1.6, 1],
    horizon: [0.24, 0.02, 0.016],
    sunHaze: [0.9, 0.07, 0.03],
    gun: [1, 0.62, 0.57],
  },
  /** The forest burns somewhere: brown air, ash coming down, embers on the wind. */
  ash: {
    ...ECLIPSE,
    ambient: [0.74, 0.58, 0.48],
    fill: 0.08,
    fire: 1.25,
    drain: 0.45,
    air: [0.105, 0.058, 0.034],
    haze: 0.017,
    ground: 0.02,
    fogHeight: 4,
    glow: 0.8,
    sky: [0.5, 0.33, 0.23],
    skyDrain: 0.45,
    cover: 0.85,
    corona: [0.6, 0.4, 0.3],
    horizon: [0.25, 0.1, 0.045],
    sunHaze: [0.7, 0.2, 0.06],
    gun: [0.86, 0.74, 0.66],
    ash: 1,
    embers: 1,
  },
  /** Rain, and lightning far away that cuts out whatever stands in front of it. */
  storm: {
    ...ECLIPSE,
    ambient: [0.42, 0.52, 0.66],
    fill: 0.09,
    fire: 1.1,
    drain: 0.55,
    air: [0.03, 0.04, 0.056],
    haze: 0.012,
    ground: 0.02,
    fogHeight: 3,
    glow: 0.5,
    sky: [0.16, 0.22, 0.31],
    skyDrain: 0.9,
    cover: 1,
    corona: [0.12, 0.12, 0.12],
    horizon: [0.06, 0.08, 0.11],
    sunHaze: [0.1, 0.1, 0.12],
    gun: [0.58, 0.68, 0.8],
    rain: 1,
    lightning: 1,
  },
  /** Only the fires. */
  dark: {
    ...ECLIPSE,
    ambient: [0.13, 0.17, 0.25],
    fill: 0.1,
    fire: 1.55,
    drain: 0.5,
    air: [0.006, 0.008, 0.012],
    haze: 0.02,
    ground: 0.015,
    fogHeight: 3,
    glow: 0.45,
    sky: [0.035, 0.042, 0.07],
    skyDrain: 0.55,
    cover: 0.5,
    corona: [1.6, 1.2, 1],
    horizon: [0.03, 0.03, 0.045],
    sunHaze: [0.08, 0.04, 0.03],
    gun: [0.42, 0.47, 0.56],
  },
} satisfies Record<string, Look>;
export type WaveMood = keyof typeof MOODS;

/** By the theme's English name: its mood, and the one it takes if the last wave already had that. */
const THEME_MOODS: Record<string, [WaveMood, WaveMood]> = {
  "The Pack": ["eclipse", "ash"],
  "Obsidian Rain": ["storm", "ash"],
  "The Plague": ["dead", "dark"],
  "Broken Sky": ["storm", "blood"],
  "The Siege": ["ash", "blood"],
  "Shadows of Xibalba": ["dark", "dead"],
  "The Wall": ["eclipse", "storm"],
  "The Calling": ["blood", "dead"],
  "Burning Earth": ["ash", "dark"],
  "The Whole Night": ["dark", "storm"],
  "The Coloso": ["blood", "storm"],
};
/** Themes added later: by what their name talks about. */
const WORDS: [RegExp, WaveMood, WaveMood][] = [
  [/dead|death|bone|skelet|skull|flay|grave|tomb|walk|plague|risen|rot/i, "dead", "dark"],
  [/blood|priest|sacrific|altar|eclipse|heart|call|boss/i, "blood", "dead"],
  [/fire|ash|ember|burn|smoke|siege|mortar/i, "ash", "blood"],
  [/storm|sky|rain|thunder|wind|warrior|war\b|march/i, "storm", "ash"],
  [/dark|shadow|night|black|hunt|silen/i, "dark", "dead"],
];
const ANY: WaveMood[] = ["dead", "storm", "blood", "ash", "dark"];

export function moodFor(name: string, wave: number, last: WaveMood): WaveMood {
  const known = THEME_MOODS[name] ?? WORDS.find(([words]) => words.test(name))?.slice(1);
  const [first, second] = (known ?? [ANY[wave % ANY.length], ANY[(wave + 1) % ANY.length]]) as [WaveMood, WaveMood];
  // The run opens in the plain eclipse.
  return first === last && wave > 1 ? second : first;
}

const copy = (l: Look): Look => structuredClone(l);
/** What the sky, the light and the air look like right now. */
export const look = { ...copy(ECLIPSE), active: false };
/** The lightning: how bright it is, where it is (world direction), and its shape. */
export const bolt = { flash: 0, dir: new Vector3(0, 0.4, 1).normalize(), seed: 0 };

const FADE = 6;
let now: WaveMood = "eclipse";
let from = copy(ECLIPSE);
let faded = 1;
let forced: WaveMood | null = null;

function turn(to: WaveMood, seconds = FADE) {
  const { active: _, ...at } = look;
  from = copy(at);
  now = to;
  faded = seconds ? 0 : 1;
}
on("survival:wave", ({ wave, name }) => turn(moodFor(name.en, wave, now)));
on("session:reset", () => {
  turn("eclipse", 0);
  age = Infinity;
});

let age = Infinity;
let next = 3;
function strike(dt: number, camera: Camera) {
  // A slow frame must not skip the flash.
  age += Math.min(dt, 0.05);
  next -= dt * look.lightning;
  if (next <= 0 && look.lightning > 0.5) {
    next = 5 + Math.random() * 8;
    age = 0;
    // Mostly somewhere in front, so it does its work.
    camera.getWorldDirection(bolt.dir);
    const a = Math.atan2(bolt.dir.z, bolt.dir.x) + (Math.random() - 0.5) * (Math.random() < 0.7 ? 1.5 : 6);
    bolt.dir.set(Math.cos(a), 0.42, Math.sin(a)).normalize();
    bolt.seed = Math.random() * 90;
    const away = 0.6 + Math.random() * 1.4;
    // Silent until a sound has this name.
    setTimeout(() => getPhase() === "playing" && playSound("ambient.thunder", { volume: 1.2 - away * 0.4 }), away * 1000);
  }
  // Two strokes and an afterglow. Never more: quick flashes are dangerous to some people.
  const calm = useSettings.getState().reducedMotion;
  const pulse = (at: number, fall: number) => (age < at ? 0 : Math.exp((at - age) * fall));
  bolt.flash = calm ? 0.25 * pulse(0, 3) : Math.max(pulse(0, 13) * 0.8, pulse(0.38, 5.5));
  bolt.flash *= look.lightning * +(bolt.flash > 0.004);
}

const isRGB = (v: unknown): v is RGB => Array.isArray(v);
export function stepMood(dt: number, camera: Camera) {
  const wanted = mood.wave ?? null;
  if (wanted !== forced) {
    forced = wanted;
    turn(wanted ?? "eclipse", 0);
  }
  const running = getPhase() === "playing" || !!forced;
  const to: Look = MOODS[now];
  if (running) faded = Math.min(1, faded + dt / FADE);
  const k = MathUtils.smootherstep(faded, 0, 1);
  for (const key of Object.keys(to) as (keyof Look)[]) {
    const a = from[key];
    const b = to[key];
    const out = look[key];
    if (isRGB(a) && isRGB(b) && isRGB(out)) for (let i = 0; i < 3; i++) out[i] = MathUtils.lerp(a[i], b[i], k);
    else (look[key] as number) = MathUtils.lerp(a as number, b as number, k);
  }
  look.active = now !== "eclipse" || faded < 1;
  strike(running ? dt : 0, camera);
  shared.fogColor.value.setRGB(...look.horizon);
  shared.sunHaze.value.setRGB(...look.sunHaze);
}
