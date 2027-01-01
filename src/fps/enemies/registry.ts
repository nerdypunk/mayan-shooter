// Every enemy in the game. Add one here and a look with the same kind in creatures/registry.ts.
import { acechador } from "./acechador";
import { ascua } from "./ascua";
import { astilla } from "./astilla";
import { bombardero } from "./bombardero";
import { caldera } from "./caldera";
import { coloso } from "./coloso";
import { cria } from "./cria";
import { descarnado } from "./descarnado";
import { escudo } from "./escudo";
import { guerrero } from "./guerrero";
import { invocador } from "./invocador";
import { placeholder } from "./placeholder";
import { puas } from "./puas";
import { sacerdote } from "./sacerdote";
import type { EnemyDef } from "./types";

export const ENEMIES: EnemyDef[] = [placeholder, ascua, astilla, puas, caldera, cria, acechador, escudo, bombardero, invocador, coloso, guerrero, sacerdote, descarnado];
