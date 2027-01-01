// The look of the light. `time` picks sun, moon and sky colours (src/game/time.ts).
import type { WaveMood } from "./waveMood";

export interface Mood {
  eclipse?: boolean;
  /** 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset. */
  time: number;
  /** Distance (m) at which ~63% of a surface has faded into the haze. */
  fogDist: number;
  /** Holds the look of one kind of wave (waveMood.ts), whatever wave it is. */
  wave?: WaveMood | null;
}

export const MOODS = {
  eclipse: { time: 0.327, fogDist: 149, eclipse: true },
  dusk: { time: 0.722, fogDist: 420, eclipse: false },
  day: { time: 0.35, fogDist: 3200, eclipse: false },
} satisfies Record<string, Mood>;

export const mood: Mood = { ...MOODS.eclipse };
