// Movement feel. Metres and seconds.
export const MOVE = {
  run: 9.5,
  sprint: 13,
  groundAccel: 95,
  airAccel: 48,
  /** Slowing down with no keys held. */
  groundStop: 80,
  airStop: 6,
  gravity: 25,
  jump: 9.2,
  airJump: 9,
  airJumps: 1,
  /** Jump still works this long after walking off an edge. */
  coyote: 0.1,
  /** A jump pressed this long before landing still counts. */
  jumpBuffer: 0.12,
  maxFall: 40,
  /** Maya stairs are 45–55°; their invisible ramps must stay walkable. */
  maxSlope: (62 * Math.PI) / 180,
};
