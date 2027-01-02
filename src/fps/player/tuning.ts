// Movement feel. Metres and seconds.
export const MOVE = {
  run: 9.5,
  sprint: 13,
  groundAccel: 95,
  airAccel: 70,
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
  /** Highest ledge that can be grabbed, above the soles. */
  mantleReach: 2.1,
  /** How close the wall has to be (beyond the player's own radius). */
  mantleGrab: 0.45,
  /** Climbing takes mantleTime plus mantleTimePerMetre for each metre of height. */
  mantleTime: 0.13,
  mantleTimePerMetre: 0.07,
  maxFall: 40,
  /** Thrown by a blast: the most speed it can add up to, along the ground and upwards. */
  throwTop: 30,
  throwUp: 22,
  /** Thrown, faster than running: speed lost per second in the air and on the ground (m/s²), and how fast the keys bend the flight (rad/s). */
  throwDrag: 1.5,
  throwGrip: 20,
  throwTurn: 3.2,
  /** Pulling the keys against the flight. */
  throwBrake: 38,
  /** Maya stairs are 45–55°; their invisible ramps must stay walkable. */
  maxSlope: (62 * Math.PI) / 180,
};
