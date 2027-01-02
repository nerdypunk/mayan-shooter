// Blasts that throw the player. Their own launcher throws hard and costs a little (the rocket jump); enemies' only shove.
import { Vector3 } from "three";
import { emit } from "../core/events";
import { lineOfSight } from "../core/physics";
import { useView } from "../core/session";
import { useSurvival } from "../encounters/survival";
import { hurtSelf, player, PLAYER_FEET, PLAYER_HALF, PLAYER_RADIUS, throwPlayer } from "./player";

declare module "../core/events" {
  interface GameEvents {
    /** Thrown by their own shot. Not a blow: `player:hurt` stays quiet. `power` 0..1. */
    "player:thrown": { point: Vector3; feet: Vector3; power: number; damage: number; cause: "self" };
  }
}

export const BLAST = {
  /** Metres from the body to the burst: full strength up to `full`, nothing from `reach` on. */
  full: 1.5,
  reach: 4.6,
  /** Speed given at full strength, m/s. */
  up: 11.5,
  across: 15,
  /** A shot beside or behind still lifts the feet off the ground: this share of `up`, at least. */
  lift: 0.45,
  damage: 12,
  /** How much of it armour takes, while there is any. */
  armor: 0.5,
  /** Speed an enemy's explosion gives at its centre, along the ground. */
  shove: 4,
};

const near = new Vector3();
const feet = new Vector3();
const push = new Vector3();

/** From the body's surface to a point. */
function gap(point: Vector3) {
  near.copy(player.pos);
  near.y += Math.max(-PLAYER_HALF, Math.min(PLAYER_HALF, point.y - player.pos.y));
  return Math.max(0, near.distanceTo(point) - PLAYER_RADIUS);
}

/** The player's own shot burst here. */
export function blastSelf(point: Vector3) {
  const power = Math.min(1, (BLAST.reach - gap(point)) / (BLAST.reach - BLAST.full));
  if (power <= 0) return;
  feet.copy(player.pos).setY(player.pos.y - PLAYER_FEET + 0.1);
  if (!lineOfSight(point, player.pos) && !lineOfSight(point, feet)) return;
  // From beside the chest it pushes level, from under the feet straight up.
  push.copy(point.y > player.pos.y ? near : player.pos).sub(point).normalize();
  // Over the head it only pushes down; anywhere else it always lifts.
  if (push.y > -0.5) push.y = Math.max(push.y, BLAST.lift);
  push.set(push.x * BLAST.across, push.y * BLAST.up, push.z * BLAST.across).multiplyScalar(power);
  if (!throwPlayer(push)) return;
  const jade = useSurvival.getState().powers.some((p) => p.kind === "jade");
  const damage = jade ? 0 : hurtSelf(Math.round(BLAST.damage * power), BLAST.armor);
  emit("player:thrown", { point, feet, power, damage, cause: "self" });
}

/** An enemy's explosion, `strength` 0..1 by distance. */
export function shovePlayer(point: Vector3, strength: number) {
  if (useView.getState().health <= 0) return;
  push.copy(player.pos).sub(point).setY(0);
  if (push.lengthSq() < 0.01) return;
  player.vel.addScaledVector(push.normalize(), BLAST.shove * strength);
}
