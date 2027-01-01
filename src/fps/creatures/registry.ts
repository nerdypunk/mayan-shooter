import { placeholderLook } from "./Placeholder";
import type { CreatureDef } from "./types";

/** Looks with a component of their own. The creatures in index.ts don't need one: `Swarm` draws them all together. */
export const CREATURES: CreatureDef[] = [placeholderLook];
