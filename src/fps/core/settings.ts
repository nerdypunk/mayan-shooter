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
}
const KEY = "copan-fps-settings";
const defaults: Settings = { sensitivity: 1, invertY: false, fov: 72, volume: 0.7, musicVolume: 0.7, quality: "auto", showFps: false };

function load(): Settings {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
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
