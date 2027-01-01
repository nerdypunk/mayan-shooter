// What a sound effect is, for the engine (mixer.ts) and for the registry of recorded files (sfx/index.ts).

/** Where it plays. Weapons and the player push `enemies`, `world` and the music down for a moment. */
export type Bus = "weapons" | "player" | "enemies" | "world" | "ui";

export interface SoundDef {
  /** Takes of the same sound, as URLs (`import url from "./x.ogg"`). One is picked each time, never the same twice in a row. */
  files: string[];
  /** Added to the file's own level, in dB (default 0). */
  db?: number;
  /** Default: guessed from the name (see `busOf` in mixer.ts). */
  bus?: Bus;
  /** Who survives a crowd: 0 background, 1 normal (default), 2 important, 3 never cut. */
  priority?: 0 | 1 | 2 | 3;
  /** Most copies at once (default 4). The quietest gives way. */
  max?: number;
  /** Seconds before the same sound can start again (default 0.06). */
  gap?: number;
  /** Metres until it has lost half its level (default 14). Use 40 or more for things heard across an arena. */
  reach?: number;
  /** Random pitch change (default 0.03 = ±3%). */
  vary?: number;
  /** Repeats until stopped. The file must loop cleanly. */
  loop?: boolean;
}
export type SoundRegistry = Record<string, SoundDef>;
