// What spawns in each arena. Arena ids and spawn points come from arenas/data.ts.

export interface Wave {
  /** They arrive mixed: one of each in turn. */
  spawns: {
    kind: string;
    count: number;
    /** Spawn point ids to use; default = any that suits the enemy. */
    at?: string[];
  }[];
  /** The next wave starts when this many are left (default 0). */
  nextAt?: number;
}

// Each wave adds one thing to think about. Plaza: rushers, then shots to dodge, then the sky.
export const WAVES: Record<string, Wave[]> = {
  "great-plaza": [
    { spawns: [{ kind: "ascua", count: 5 }], nextAt: 2 },
    { spawns: [{ kind: "ascua", count: 5 }, { kind: "astilla", count: 3 }], nextAt: 2 },
    { spawns: [{ kind: "puas", count: 3 }, { kind: "ascua", count: 6 }, { kind: "astilla", count: 3 }] },
  ],
  // Ranged and flyers hold the slopes; the first caldera closes the alley.
  ballcourt: [
    { spawns: [{ kind: "astilla", count: 4 }, { kind: "puas", count: 3 }], nextAt: 2 },
    { spawns: [{ kind: "ascua", count: 9 }, { kind: "puas", count: 4 }], nextAt: 3 },
    { spawns: [{ kind: "caldera", count: 1 }, { kind: "ascua", count: 6 }, { kind: "astilla", count: 5 }] },
  ],
  acropolis: [
    { spawns: [{ kind: "ascua", count: 8 }, { kind: "astilla", count: 5 }], nextAt: 3 },
    { spawns: [{ kind: "caldera", count: 1 }, { kind: "puas", count: 6 }, { kind: "astilla", count: 4 }], nextAt: 3 },
    { spawns: [{ kind: "ascua", count: 9 }, { kind: "puas", count: 4 }, { kind: "astilla", count: 5 }], nextAt: 2 },
    { spawns: [{ kind: "caldera", count: 3 }, { kind: "ascua", count: 7 }, { kind: "puas", count: 4 }] },
  ],
};
