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
  { kind: "ascua", weight: 1.5, from: 0, share: 10, most: [6, 14] },
  { kind: "astilla", weight: 2, from: 0.3, share: 6, most: [3, 8] },
  { kind: "cria", weight: 2.5, from: 0.7, share: 4, most: [10, 20], pack: 5 },
  { kind: "puas", weight: 2, from: 1.1, share: 4, most: [3, 8] },
  { kind: "bombardero", weight: 3, from: 1.8, share: 2.5, most: [1, 5] },
  { kind: "acechador", weight: 3, from: 2.4, share: 3, most: [2, 6] },
  { kind: "escudo", weight: 3.5, from: 3, share: 2.5, most: [2, 6] },
  { kind: "invocador", weight: 4, from: 3.8, share: 1.5, most: [1, 3] },
  { kind: "caldera", weight: 7, from: 4.5, share: 1.5, most: [1, 4] },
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
  t("La Jauría", "The Pack", { ascua: 5 }, 1.1),
  t("Lluvia de Obsidiana", "Obsidian Rain", { astilla: 6, bombardero: 2 }),
  t("La Plaga", "The Plague", { cria: 8, invocador: 2 }, 1.15),
  t("Cielo Roto", "Broken Sky", { puas: 8 }, 0.95),
  t("El Asedio", "The Siege", { bombardero: 7, escudo: 3, astilla: 2 }, 0.95),
  t("Sombras de Xibalbá", "Shadows of Xibalba", { acechador: 8, ascua: 0.5 }, 0.9),
  t("El Muro", "The Wall", { escudo: 8, astilla: 2 }),
  t("La Invocación", "The Calling", { invocador: 9, cria: 2 }),
  t("Tierra Ardiente", "Burning Earth", { caldera: 9, ascua: 1.5 }, 1.1),
  t("La Noche Entera", "The Whole Night", { caldera: 1.5, invocador: 1.5, acechador: 1.5, escudo: 1.5, bombardero: 1.5 }, 1.25),
];
export const BOSS_THEME = t("El Coloso", "The Coloso", { ascua: 2, puas: 2, caldera: 0, invocador: 0, bombardero: 0 }, 0.5);
