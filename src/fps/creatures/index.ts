import { flyer } from "./flyer";
import { heavy } from "./heavy";
import { ranged } from "./ranged";
import { cria } from "./cria";
import { acechador } from "./acechador";
import { escudo } from "./escudo";
import { bombardero } from "./bombardero";
import { invocador } from "./invocador";
import { coloso } from "./coloso";
import { guerrero } from "./guerrero";
import { sacerdote } from "./sacerdote";
import { descarnado } from "./descarnado";
import { LIVING, type Manner } from "./body";
import type { Pile } from "./pile";
import { createRig } from "./rig";
import { rusher } from "./rusher";

export const profiles = {
  ascua: { sculpt: rusher, scale: .1, windup: .45, radius: .62, height: 1.4, weakRadius: .38 },
  astilla: { sculpt: ranged, scale: .094, windup: .7, radius: .48, height: 2.12, weakRadius: .31 },
  puas: { sculpt: flyer, scale: .089, windup: .63, radius: .51, height: 1.26, weakRadius: .27 },
  caldera: { sculpt: heavy, scale: .109, windup: .92, radius: 1.12, height: 2.88, weakRadius: .45 },
  cria: { sculpt: cria, scale: .052, windup: .28, radius: .30, height: .62, weakRadius: 0 },
  acechador: { sculpt: acechador, scale: .08, windup: .54, radius: .56, height: 1.68, weakRadius: .32 },
  escudo: { sculpt: escudo, scale: .1, windup: .85, radius: .86, height: 2.32, weakRadius: .46 },
  bombardero: { sculpt: bombardero, scale: .1, windup: 1.1, radius: .83, height: 2.52, weakRadius: .4 },
  invocador: { sculpt: invocador, scale: .085, windup: 1.25, radius: .52, height: 2.38, weakRadius: .36 },
  coloso: { sculpt: coloso, scale: .16, windup: 1.35, radius: 2.16, height: 6.9, weakRadius: .82 },
  guerrero: { sculpt: guerrero, scale: .05, windup: .55, radius: .42, height: 2.05, weakRadius: .25 },
  sacerdote: { sculpt: sacerdote, scale: .05, windup: 1.2, radius: .48, height: 2.6, weakRadius: .3 },
  descarnado: { sculpt: descarnado, scale: .047, windup: .52, radius: .4, height: 1.8, weakRadius: .24 },
} as const;

/** Kinds whose sculpt makes a different body each time, in turn: how many there are. */
export const bodies: Partial<Record<Kind, number>> = { descarnado: 3 };

/** The dead: no muscle left to twitch, longer steps and fewer of them. */
const manners: Partial<Record<Kind, Manner>> = {
  guerrero: { reach: 1.6, nerves: 0, heavy: 1.2, damping: .8, raise: .55, blow: 1.2 },
  sacerdote: { reach: 1.4, nerves: 0, heavy: 1.4, damping: .75, raise: .6, blow: 1.5 },
  descarnado: { reach: 1.5, nerves: .15, heavy: 1.3, damping: .6, raise: .6, blow: 1.25 },
};

export type Kind = keyof typeof profiles;

export function createCreature(kind: Kind, pile?: Pile) {
  const profile = profiles[kind];
  return createRig(profile.sculpt, profile.scale, profile.windup, pile, manners[kind] ?? LIVING);
}
