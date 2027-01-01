// What spawns in each arena. Arena ids and spawn points come from arenas/data.ts.

export interface Wave {
  spawns: {
    kind: string;
    count: number;
    /** Spawn point ids to use; default = any that suits the enemy. */
    at?: string[];
  }[];
  /** The next wave starts when this many are left (default 0). */
  nextAt?: number;
}

export const WAVES: Record<string, Wave[]> = {
  "great-plaza": [{ spawns: [{ kind: "placeholder", count: 4 }], nextAt: 1 }, { spawns: [{ kind: "placeholder", count: 6 }] }],
  ballcourt: [{ spawns: [{ kind: "placeholder", count: 4 }], nextAt: 1 }, { spawns: [{ kind: "placeholder", count: 6 }] }],
  acropolis: [{ spawns: [{ kind: "placeholder", count: 4 }], nextAt: 1 }, { spawns: [{ kind: "placeholder", count: 6 }] }],
};
