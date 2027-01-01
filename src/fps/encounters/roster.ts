// Who can come, from when, and what each wave is about.
import type { L10n } from "../../i18n";

export interface Recruit {
  kind: string;
  /** How much of the crowd's weight one arrival takes. */
  weight: number;
  /** Minutes into the run before it can appear. */
  from: number;
  /** How often, next to the others. */
  share: number;
  /** Most of them at once: early, and after ten minutes. */
  most: [number, number];
  /** Arrive this many at a time. */
  pack?: number;
}

export const ROSTER: Recruit[] = [
  { kind: "ascua", weight: 1.5, from: 0, share: 4, most: [2, 4] },
  { kind: "descarnado", weight: 4, from: 0, share: 5, most: [4, 9], pack: 4 },
  { kind: "astilla", weight: 2, from: 0, share: 8, most: [3, 5] },
  { kind: "cria", weight: 2.5, from: 3, share: 0.7, most: [3, 6], pack: 3 },
  { kind: "puas", weight: 2, from: 0.6, share: 4, most: [2, 5] },
  { kind: "bombardero", weight: 3, from: 1.2, share: 3.5, most: [1, 3] },
  { kind: "acechador", weight: 3, from: 1, share: 4, most: [2, 4] },
  { kind: "escudo", weight: 3.5, from: 0.5, share: 4.5, most: [2, 4] },
  { kind: "invocador", weight: 4, from: 2.5, share: 2.5, most: [1, 2] },
  { kind: "guerrero", weight: 2.5, from: 1, share: 5, most: [2, 4] },
  { kind: "sacerdote", weight: 4.5, from: 2.5, share: 2.5, most: [1, 2] },
  { kind: "caldera", weight: 7, from: 2.5, share: 3, most: [1, 3] },
];

export interface Theme {
  name: L10n;
  /** Multiplies the share of these kinds. */
  more: Record<string, number>;
  /** How big the crowd is next to a normal wave. */
  size: number;
}
const t = (es: string, en: string, more: Record<string, number>, size = 1): Theme => ({ name: { es, en }, more, size });

/** A wave only comes once its first kind is out. */
export const THEMES: Theme[] = [
  t("La Jauría", "The Pack", { ascua: 4, acechador: 2 }, 1.1),
  t("Lluvia de Obsidiana", "Obsidian Rain", { astilla: 6, bombardero: 2 }),
  t("La Plaga", "The Plague", { cria: 6, invocador: 3 }),
  t("Cielo Roto", "Broken Sky", { puas: 8 }, 0.95),
  t("El Asedio", "The Siege", { bombardero: 7, escudo: 3, astilla: 2 }, 0.95),
  t("Sombras de Xibalbá", "Shadows of Xibalba", { acechador: 8, ascua: 0.5 }, 0.9),
  t("El Muro", "The Wall", { escudo: 8, astilla: 2 }),
  t("La Invocación", "The Calling", { invocador: 9, cria: 2 }),
  t("Tierra Ardiente", "Burning Earth", { caldera: 9, ascua: 1.5 }, 1.1),
  t("La Noche Entera", "The Whole Night", { caldera: 1.5, invocador: 1.5, acechador: 1.5, escudo: 1.5, bombardero: 1.5 }, 1.25),
];
export const BOSS_THEME = t("El Coloso", "The Coloso", { ascua: 2, puas: 2, caldera: 0, invocador: 0, bombardero: 0 }, 0.5);
