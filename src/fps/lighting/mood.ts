// The look of the light. `time` picks sun, moon and sky colours (src/game/time.ts).
export interface Mood {
  /** 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset. */
  time: number;
  /** Distance (m) at which ~63% of a surface has faded into the haze. */
  fogDist: number;
}

export const MOODS = {
  dusk: { time: 0.722, fogDist: 420 },
} satisfies Record<string, Mood>;

export const mood: Mood = { ...MOODS.dusk };
