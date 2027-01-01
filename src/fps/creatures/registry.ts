import { placeholderLook } from "./Placeholder";
import { creatureLook } from "./Creature";
import { profiles, type Kind } from "./index";
import type { CreatureDef } from "./types";

export const CREATURES: CreatureDef[] = [
  placeholderLook,
  ...Object.keys(profiles).map(kind => creatureLook(kind as Kind)),
];
