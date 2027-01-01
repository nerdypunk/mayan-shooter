// Player preferences, saved on this device.
import { create } from "zustand";

export interface Settings {
  sensitivity: number;
  invertY: boolean;
  /** Vertical field of view in degrees. */
  fov: number;
  volume: number;
}
const KEY = "copan-fps-settings";
const defaults: Settings = { sensitivity: 1, invertY: false, fov: 72, volume: 0.7 };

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
  try {
    localStorage.setItem(KEY, JSON.stringify(useSettings.getState()));
  } catch {
    /* private mode */
  }
}
