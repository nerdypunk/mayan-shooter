// Who can come, from when, and the shapes a wave can take: who, from where, in what formation and when.
import type { L10n } from "../../i18n";

export interface Recruit {
  kind: string;
  /** How much of the crowd's weight one arrival takes. */
  weight: number;
  /** Minutes into the run before it can appear. */
  from: number;
  /** How often, next to the others, where a wave doesn't say. */
  share: number;
  /** Most of them at once: early, and after ten minutes. */
  most: [number, number];
  /** Arrive this many at a time. */
  pack?: number;
  /** Who comes instead while this kind isn't in the game. */
  standIn?: string;
}

export const ROSTER: Recruit[] = [
  { kind: "ascua", weight: 1.5, from: 0, share: 4, most: [2, 4] },
  { kind: "astilla", weight: 2, from: 0, share: 6, most: [3, 5] },
  { kind: "cria", weight: 2.5, from: 2.5, share: 0.7, most: [3, 6], pack: 3 },
  { kind: "puas", weight: 2, from: 0.5, share: 4, most: [2, 5] },
  { kind: "bombardero", weight: 3, from: 1, share: 3, most: [1, 3] },
  { kind: "acechador", weight: 3, from: 0.7, share: 4, most: [2, 4] },
  { kind: "escudo", weight: 3.5, from: 0.5, share: 4, most: [2, 4] },
  { kind: "invocador", weight: 4, from: 2.5, share: 2, most: [1, 2] },
  { kind: "caldera", weight: 7, from: 2.5, share: 3, most: [1, 3] },
  { kind: "descarnado", weight: 1.3, from: 0, share: 7, most: [4, 9], standIn: "ascua" },
  { kind: "guerrero", weight: 2.5, from: 0, share: 6, most: [2, 5], standIn: "astilla" },
  { kind: "sacerdote", weight: 4, from: 1, share: 2.5, most: [1, 2], standIn: "invocador" },
];

/**
 * Where a group comes from. The front is a fixed side of the map, chosen when the wave starts:
 * front · back (opposite) · flanks (both sides of the front, in turns) · around (each group from another side)
 * · ahead (where the player is going) · behind (where they aren't looking).
 */
export type Side = "front" | "back" | "flanks" | "around" | "ahead" | "behind";
/** pack: shoulder to shoulder · line: a wide front · column: one after another · wedge · ring: the first one in the middle. */
export type Form = "pack" | "line" | "column" | "wedge" | "ring";

/** One movement of a wave. */
export interface Act {
  /** Who, and how often next to each other. Empty = nobody comes. */
  who: Record<string, number>;
  /** The crowd to reach, next to what the moment of the run asks for. */
  fill: number;
  side: Side;
  form: Form;
  /** Bodies per group. */
  group: number;
  /** Seconds between groups. */
  gap: number;
  /** The fallen are replaced for as long as it lasts. Otherwise they come once, and the act ends when few are left. */
  steady?: boolean;
  /** Seconds at most. */
  lasts: number;
  /** The first of every group. */
  lead?: string;
  /** Exactly this many bodies, early and after ten minutes, instead of `fill`. */
  count?: [number, number];
  /** How many of a kind at once, next to its usual limit. */
  most?: number;
  /** Metres of walking to where they appear. */
  range?: [number, number];
  /** They climb out of the ground in plain view. */
  rise?: boolean;
}

export type Tempo = "burst" | "grind" | "stalk" | "flood" | "air";
export interface Theme {
  /** Stable: the sky, the missions and the sounds can depend on it. */
  id: string;
  name: L10n;
  /** Two waves of the same tempo never follow each other. */
  tempo: Tempo;
  /** Minutes into the run before it can come. */
  from: number;
  acts: Act[];
  /** Seconds of silence once it is beaten. 0 = the next one rolls in over what is left of it. */
  rest: number;
  /** How fast they run, next to the usual. */
  haste?: number;
  /** How many more may attack at once. */
  bold?: number;
}

const quiet = (lasts: number): Act => ({ who: {}, fill: 0, side: "around", form: "pack", group: 0, gap: 1, lasts });

export const THEMES: Theme[] = [
  {
    // A breath, and then every side at once.
    id: "emboscada", name: { es: "La Emboscada", en: "The Ambush" }, tempo: "burst", from: 0, rest: 6, bold: 1,
    acts: [
      quiet(4),
      { who: { guerrero: 5, ascua: 3, descarnado: 3, acechador: 2 }, fill: 1.55, side: "around", form: "pack", group: 2, gap: 0.12, lasts: 20, most: 2, range: [14, 30] },
      quiet(2.5),
      { who: { acechador: 4, guerrero: 3, ascua: 3 }, fill: 1.3, side: "around", form: "wedge", group: 2, gap: 0.12, lasts: 18, most: 2, range: [14, 30] },
    ],
  },
  {
    // One front that doesn't move: a line walks in under the mortars, and a last charge.
    id: "asedio", name: { es: "El Asedio", en: "The Siege" }, tempo: "grind", from: 1, rest: 5,
    acts: [
      { who: { bombardero: 1 }, fill: 1, side: "front", form: "line", group: 2, gap: 0.5, lasts: 3, count: [1, 3], most: 1.5, range: [30, 48] },
      { who: { guerrero: 4, escudo: 4, astilla: 2 }, fill: 0.95, side: "front", form: "line", group: 3, gap: 4.5, lasts: 30, steady: true, most: 1.5, range: [24, 48] },
      { who: { guerrero: 5, descarnado: 4, ascua: 2 }, fill: 1.35, side: "front", form: "line", group: 4, gap: 0.4, lasts: 18, most: 2, range: [20, 44] },
    ],
  },
  {
    // Two or three that are worth a whole crowd, again and again, and the last one is the worst.
    id: "caceria", name: { es: "La Cacería", en: "The Hunt" }, tempo: "stalk", from: 0.7, rest: 6, haste: 1.18, bold: 2,
    acts: [
      { who: { acechador: 1 }, fill: 1, side: "behind", form: "pack", group: 1, gap: 0.8, lasts: 16, count: [2, 4], most: 2 },
      quiet(3),
      { who: { guerrero: 3, escudo: 2 }, fill: 1, side: "flanks", form: "pack", group: 1, gap: 0.5, lasts: 16, count: [3, 5], most: 2 },
      quiet(3),
      { who: { caldera: 3, sacerdote: 2, acechador: 1 }, fill: 1, side: "around", form: "pack", group: 1, gap: 0.6, lasts: 22, count: [2, 4], most: 2 },
    ],
  },
  {
    // Columns of the dead out of one side; when the tide turns they come from the other.
    id: "marea", name: { es: "La Marea de los Muertos", en: "Tide of the Dead" }, tempo: "flood", from: 0, rest: 6,
    acts: [
      { who: { descarnado: 1 }, fill: 1.15, side: "front", form: "column", group: 5, gap: 1.4, lasts: 18, steady: true, most: 2.4 },
      { who: { descarnado: 8, guerrero: 1 }, fill: 1.25, side: "back", form: "column", group: 6, gap: 1.2, lasts: 16, steady: true, most: 2.4 },
      { who: { descarnado: 1 }, fill: 1.6, side: "flanks", form: "column", group: 6, gap: 0.3, lasts: 18, most: 3, lead: "sacerdote" },
    ],
  },
  {
    // Flights from one end of the sky to the other, with time in between to look up.
    id: "cielo", name: { es: "Cielo Roto", en: "Broken Sky" }, tempo: "air", from: 0.6, rest: 5,
    acts: [
      { who: { puas: 1 }, fill: 0.9, side: "front", form: "wedge", group: 3, gap: 0.5, lasts: 12, most: 2, range: [26, 48] },
      quiet(2),
      { who: { puas: 1 }, fill: 1.05, side: "back", form: "wedge", group: 3, gap: 0.5, lasts: 12, most: 2, range: [26, 48] },
      quiet(2),
      { who: { puas: 6, astilla: 3, guerrero: 2 }, fill: 1.4, side: "around", form: "wedge", group: 3, gap: 0.3, lasts: 18, most: 2, range: [22, 48] },
    ],
  },
  {
    // Nothing. Then all of it, from in front.
    id: "calma", name: { es: "La Calma", en: "The Silence" }, tempo: "burst", from: 0, rest: 8, haste: 1.08,
    acts: [
      quiet(9),
      { who: { guerrero: 5, descarnado: 5, escudo: 2, ascua: 2, caldera: 1 }, fill: 2, side: "ahead", form: "line", group: 4, gap: 0.15, lasts: 30, most: 2.5, range: [22, 46] },
    ],
  },
  {
    // Two walls that close, one on each side.
    id: "tenaza", name: { es: "La Tenaza", en: "The Pincer" }, tempo: "grind", from: 0, rest: 5,
    acts: [
      { who: { guerrero: 5, astilla: 3, escudo: 2 }, fill: 1.2, side: "flanks", form: "line", group: 2, gap: 0.3, lasts: 16, most: 2, range: [20, 42] },
      { who: { guerrero: 5, escudo: 3, astilla: 2 }, fill: 1.1, side: "flanks", form: "line", group: 3, gap: 2, lasts: 16, steady: true, most: 2, range: [18, 40] },
      { who: { escudo: 3, guerrero: 3, acechador: 2 }, fill: 1.25, side: "behind", form: "line", group: 3, gap: 0.3, lasts: 16, most: 2 },
    ],
  },
  {
    // Each priest walks in the middle of its guard. One procession, another, and then two at a time.
    id: "procesion", name: { es: "La Procesión", en: "The Procession" }, tempo: "stalk", from: 1.3, rest: 6,
    acts: [
      { who: { guerrero: 1 }, lead: "sacerdote", fill: 1, side: "ahead", form: "ring", group: 4, gap: 1, lasts: 18, count: [4, 8], most: 2, range: [26, 48] },
      { who: { descarnado: 1 }, lead: "sacerdote", fill: 1, side: "behind", form: "ring", group: 5, gap: 1, lasts: 18, count: [5, 10], most: 2, range: [24, 48] },
      { who: { guerrero: 2, escudo: 1 }, lead: "sacerdote", fill: 1.4, side: "flanks", form: "ring", group: 4, gap: 0.3, lasts: 22, most: 2.5, range: [24, 48] },
    ],
  },
  {
    // The ground around the player is full of them. They don't come: they get up.
    id: "osario", name: { es: "El Osario", en: "The Ossuary" }, tempo: "flood", from: 0, rest: 5,
    acts: [
      { who: { descarnado: 5, guerrero: 2 }, fill: 0.85, side: "around", form: "pack", group: 1, gap: 0.55, lasts: 16, steady: true, most: 2, range: [13, 24], rise: true },
      quiet(3),
      { who: { descarnado: 4, guerrero: 4 }, fill: 1.55, side: "around", form: "pack", group: 2, gap: 0.15, lasts: 20, most: 2.5, range: [13, 26], rise: true },
    ],
  },
  {
    // Fast packs, one after another, each from another side.
    id: "jauria", name: { es: "La Jauría", en: "The Pack" }, tempo: "burst", from: 0, rest: 5, haste: 1.1,
    acts: [
      { who: { ascua: 1 }, fill: 0.95, side: "front", form: "pack", group: 4, gap: 0.2, lasts: 9, most: 2.5 },
      { who: { ascua: 1 }, fill: 1, side: "back", form: "pack", group: 4, gap: 0.2, lasts: 9, most: 2.5 },
      { who: { ascua: 3, acechador: 1 }, fill: 1.1, side: "flanks", form: "pack", group: 3, gap: 0.2, lasts: 9, most: 2.5 },
      { who: { ascua: 4, acechador: 3 }, fill: 1.45, side: "around", form: "pack", group: 3, gap: 0.15, lasts: 16, most: 3 },
    ],
  },
  {
    // A wide arc of shooters, always out in front, that moves when it breaks.
    id: "obsidiana", name: { es: "Lluvia de Obsidiana", en: "Obsidian Rain" }, tempo: "grind", from: 0, rest: 5,
    acts: [
      { who: { astilla: 1 }, fill: 1.05, side: "ahead", form: "line", group: 4, gap: 0.5, lasts: 12, most: 2, range: [24, 46] },
      { who: { astilla: 5, bombardero: 2 }, fill: 1.05, side: "flanks", form: "line", group: 3, gap: 0.5, lasts: 12, most: 2, range: [24, 46] },
      { who: { ascua: 2, guerrero: 3, astilla: 2 }, fill: 1.35, side: "ahead", form: "line", group: 3, gap: 0.25, lasts: 16, most: 2, range: [18, 40] },
    ],
  },
  {
    // Never more than a pair in sight, never from where the player looks, and never a rest.
    id: "sombras", name: { es: "Sombras de Xibalbá", en: "Shadows of Xibalba" }, tempo: "stalk", from: 1, rest: 4, haste: 1.1, bold: 1,
    acts: [
      { who: { acechador: 1 }, fill: 0.7, side: "behind", form: "pack", group: 2, gap: 3.5, lasts: 26, steady: true, most: 1.5 },
      { who: { acechador: 5, guerrero: 2 }, fill: 1.15, side: "around", form: "pack", group: 1, gap: 0.2, lasts: 16, most: 2 },
    ],
  },
  {
    // The small ones, everywhere, for as long as their callers stand.
    id: "plaga", name: { es: "La Plaga", en: "The Plague" }, tempo: "flood", from: 2.5, rest: 6,
    acts: [
      { who: { cria: 4, descarnado: 2 }, lead: "invocador", fill: 1, side: "around", form: "ring", group: 4, gap: 1.2, lasts: 24, steady: true, most: 1.6 },
      { who: { cria: 3, descarnado: 2 }, lead: "sacerdote", fill: 1.35, side: "front", form: "ring", group: 6, gap: 0.3, lasts: 20, most: 2 },
    ],
  },
  {
    // The heavy ones open the way, and the fast ones come through behind them.
    id: "tierra", name: { es: "Tierra Ardiente", en: "Burning Earth" }, tempo: "burst", from: 2.5, rest: 6,
    acts: [
      { who: { caldera: 1 }, fill: 1, side: "ahead", form: "line", group: 1, gap: 0.5, lasts: 5, count: [1, 3], most: 2, range: [24, 46] },
      { who: { ascua: 4, guerrero: 2 }, fill: 1.15, side: "ahead", form: "wedge", group: 3, gap: 1.2, lasts: 16, steady: true, most: 2 },
      { who: { caldera: 3, ascua: 4 }, fill: 1.35, side: "flanks", form: "wedge", group: 2, gap: 0.3, lasts: 22, most: 2.5 },
    ],
  },
  {
    // Everybody, more each time, and it doesn't end: the next wave walks in over it.
    id: "noche", name: { es: "La Noche Entera", en: "The Whole Night" }, tempo: "grind", from: 3, rest: 0,
    acts: [
      { who: { descarnado: 4, astilla: 2, guerrero: 2 }, fill: 0.9, side: "front", form: "pack", group: 2, gap: 0.6, lasts: 14, steady: true, most: 1.5 },
      { who: { guerrero: 3, escudo: 2, puas: 2, acechador: 2 }, fill: 1.1, side: "flanks", form: "pack", group: 2, gap: 0.5, lasts: 14, steady: true, most: 1.5 },
      { who: { caldera: 2, sacerdote: 2, guerrero: 3, bombardero: 1, puas: 2, descarnado: 3 }, fill: 1.35, side: "around", form: "pack", group: 2, gap: 0.3, lasts: 18, steady: true, most: 1.5 },
    ],
  },
];

/** The boss wave. Who walks with it changes: the dead, the sky, or its guard. Its acts repeat until it falls. */
export const BOSS_THEME: Omit<Theme, "acts"> & { escorts: Act[][] } = {
  id: "coloso", name: { es: "El Coloso", en: "The Coloso" }, tempo: "grind", from: 0, rest: 8,
  escorts: [
    [
      quiet(7),
      { who: { descarnado: 1 }, fill: 0.6, side: "flanks", form: "column", group: 4, gap: 1, lasts: 16, most: 1.5 },
    ],
    [
      quiet(6),
      { who: { puas: 1 }, fill: 0.5, side: "back", form: "wedge", group: 3, gap: 0.5, lasts: 14, most: 1.5 },
      quiet(4),
      { who: { ascua: 1 }, fill: 0.5, side: "flanks", form: "pack", group: 3, gap: 0.5, lasts: 14, most: 1.5 },
    ],
    [
      { who: { guerrero: 1 }, fill: 0.55, side: "front", form: "line", group: 3, gap: 0.5, lasts: 16, most: 1.5 },
      quiet(6),
    ],
  ],
};
