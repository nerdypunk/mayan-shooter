// Every enemy in the game. Add one here and a look with the same kind in creatures/registry.ts.
import { ascua } from "./ascua";
import { astilla } from "./astilla";
import { caldera } from "./caldera";
import { placeholder } from "./placeholder";
import { puas } from "./puas";
import type { EnemyDef } from "./types";

export const ENEMIES: EnemyDef[] = [placeholder, ascua, astilla, puas, caldera];
