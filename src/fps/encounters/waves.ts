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
  /** Most alive at once, not counting swarms (default 14). Attack turns stay limited whatever the crowd. */
  crowd?: number;
}

// Each wave adds one thing to think about. Plaza: rushers, shots to dodge, a swarm, the sky, then mortars.
export const WAVES: Record<string, Wave[]> = {
  "great-plaza": [
    { spawns: [{ kind: "ascua", count: 6 }], nextAt: 2 },
    { spawns: [{ kind: "ascua", count: 7 }, { kind: "astilla", count: 4 }], nextAt: 3 },
    { spawns: [{ kind: "cria", count: 15 }, { kind: "astilla", count: 4 }], nextAt: 4 },
    { spawns: [{ kind: "puas", count: 4 }, { kind: "ascua", count: 9 }, { kind: "astilla", count: 4 }], nextAt: 4 },
    { spawns: [{ kind: "bombardero", count: 2 }, { kind: "cria", count: 15 }, { kind: "ascua", count: 8 }, { kind: "astilla", count: 4 }], crowd: 16 },
  ],
  // What hides, what blocks, and what calls more.
  ballcourt: [
    { spawns: [{ kind: "astilla", count: 5 }, { kind: "puas", count: 5 }], nextAt: 3 },
    { spawns: [{ kind: "acechador", count: 3 }, { kind: "cria", count: 15 }, { kind: "ascua", count: 6 }], nextAt: 4 },
    { spawns: [{ kind: "escudo", count: 4 }, { kind: "bombardero", count: 2 }, { kind: "puas", count: 5 }], nextAt: 4 },
    { spawns: [{ kind: "invocador", count: 1 }, { kind: "ascua", count: 10 }, { kind: "astilla", count: 6 }], nextAt: 5, crowd: 16 },
    { spawns: [{ kind: "caldera", count: 1 }, { kind: "escudo", count: 3 }, { kind: "acechador", count: 4 }, { kind: "ascua", count: 8 }, { kind: "puas", count: 4 }], crowd: 18 },
  ],
  // Everything, then the coloso.
  acropolis: [
    { spawns: [{ kind: "ascua", count: 12 }, { kind: "astilla", count: 6 }], nextAt: 5, crowd: 18 },
    { spawns: [{ kind: "escudo", count: 5 }, { kind: "bombardero", count: 3 }, { kind: "cria", count: 20 }, { kind: "puas", count: 4 }], nextAt: 5, crowd: 18 },
    { spawns: [{ kind: "invocador", count: 2 }, { kind: "acechador", count: 5 }, { kind: "puas", count: 7 }, { kind: "astilla", count: 5 }], nextAt: 5, crowd: 20 },
    { spawns: [{ kind: "caldera", count: 2 }, { kind: "ascua", count: 14 }, { kind: "astilla", count: 7 }, { kind: "cria", count: 15 }], nextAt: 6, crowd: 22 },
    { spawns: [{ kind: "bombardero", count: 4 }, { kind: "escudo", count: 4 }, { kind: "acechador", count: 5 }, { kind: "puas", count: 6 }, { kind: "cria", count: 20 }], nextAt: 6, crowd: 22 },
    { spawns: [{ kind: "caldera", count: 3 }, { kind: "invocador", count: 2 }, { kind: "ascua", count: 14 }, { kind: "puas", count: 6 }, { kind: "astilla", count: 6 }], crowd: 25 },
    { spawns: [{ kind: "coloso", count: 1, at: ["c", "s"] }, { kind: "ascua", count: 8 }, { kind: "puas", count: 4 }], crowd: 8 },
  ],
};
