import { placeholderLook } from "./Placeholder";
import { creatureLook } from "./Creature";
import type { CreatureDef } from "./types";

export const CREATURES: CreatureDef[] = [
  placeholderLook,
  creatureLook("ascua"),
  creatureLook("astilla"),
  creatureLook("puas"),
  creatureLook("caldera"),
];
