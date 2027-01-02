// Player preferences, saved on this device.
import { create } from "zustand";
import { useGame, type Quality } from "../../state/useGame";

export interface Settings {
  sensitivity: number;
  invertY: boolean;
  /** Vertical field of view in degrees. */
  fov: number;
  /** Everything, 0..1. */
  volume: number;
  /** Music only, 0..1, on top of `volume`. */
  musicVolume: number;
  /** The renderer reads it from useGame; kept here so it is saved. */
  quality: Quality;
  showFps: boolean;
  /** How much the view and the gun are thrown about, 0..1. Starts at 0 when the system asks for less motion. */
  cameraShake: number;
  /** No HUD shake, sweeps or pulses. Starts as the system's own setting. */
  reducedMotion: boolean;
}
const KEY = "copan-fps-settings";
const calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const defaults: Settings = { sensitivity: 1, invertY: false, fov: 72, volume: 0.7, musicVolume: 0.7, quality: "auto", showFps: false, cameraShake: calm ? 0 : 1, reducedMotion: calm };

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    // Anything that isn't what the menu and the mixer expect would stop them: back to the default.
    for (const [key, value] of Object.entries(defaults))
      if (typeof saved[key] !== typeof value) delete saved[key];
    // Saved before this setting existed, by someone who had asked for less motion.
    if (saved.reducedMotion) saved.cameraShake ??= 0;
    return { ...defaults, ...saved };
  } catch {
    return defaults;
  }
}
export const useSettings = create<Settings>(load);
export function setSettings(s: Partial<Settings>) {
  useSettings.setState(s);
  if (s.quality) useGame.getState().setQuality(s.quality);
  try {
    localStorage.setItem(KEY, JSON.stringify(useSettings.getState()));
  } catch {
    /* private mode */
  }
}

useGame.getState().setQuality(useSettings.getState().quality);
// The F3 panel changes the quality too.
useGame.subscribe(({ quality }) => {
  if (quality !== useSettings.getState().quality) setSettings({ quality });
});
