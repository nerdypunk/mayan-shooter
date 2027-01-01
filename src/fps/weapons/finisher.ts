// F: lunge at a staggered enemy and kill it. Nothing can hurt the player meanwhile.
import { Vector3 } from "three";
import { damage, damageableById } from "../core/combat";
import { emit } from "../core/events";
import { clock } from "../core/system";
import type { Enemy } from "../enemies/types";
import { consume } from "../player/input";
import { endLunge, player, PLAYER_FEET, PLAYER_RADIUS, protectPlayer, startLunge, type Lunge } from "../player/player";
import { bodyPoint, enemiesAhead } from "./targeting";

declare module "../core/events" {
  interface GameEvents {
    /** The staggered enemy F would finish right now, or null. Emitted when it changes. */
    "finisher:target": { enemy: number | null };
    /** F with nobody to finish. */
    "melee:swing": Record<string, never>;
    /** The lunge starts; the blow lands `strikeIn` seconds later and the player is free `time` seconds after the start. */
    "finisher:started": { enemy: number; kind: string; pos: Vector3; strikeIn: number; time: number };
    /** The blow lands. enemy:died with cause "finisher" follows at once. */
    "finisher:struck": { enemy: number; kind: string; point: Vector3; dir: Vector3 };
  }
}

/** Damage.cause of a finisher kill. */
export const FINISHER = "finisher";

const REACH = 4;
const CONE = 0.6;
/** Pressing F this long before an enemy staggers or comes into reach still counts. */
const BUFFER = 0.2;
const LUNGE = 0.15;
const STRIKE = 0.2;
const TIME = 0.34;
/** Still safe for a moment after, to get away. */
const GRACE = 0.3;

let asked = -1;
let current: { enemy: Enemy; age: number; struck: boolean; lunge: Lunge } | null = null;

let told: number | null = null;
function tell(enemy: number | null) {
  if (enemy === told) return;
  told = enemy;
  emit("finisher:target", { enemy });
}

const away = new Vector3();
/** Where to stand: right in front of it, at its height. */
function follow(e: Enemy, l: Lunge) {
  away.copy(player.pos).sub(e.pos).setY(0);
  if (away.lengthSq() < 0.0001) away.copy(player.forward).negate().setY(0);
  away.normalize().multiplyScalar(e.def.radius + PLAYER_RADIUS + 0.55);
  l.to.copy(e.pos).add(away);
  l.to.y = e.pos.y + PLAYER_FEET + 0.05;
  bodyPoint(e, l.look);
}

function strike(e: Enemy, stand: Vector3) {
  const target = damageableById(e.id);
  // Too far from the spot: something solid got in the way of the lunge.
  if (!target || player.pos.distanceTo(stand) > 1) return;
  const point = bodyPoint(e, new Vector3());
  const dir = point.clone().sub(player.eye).normalize();
  emit("finisher:struck", { enemy: e.id, kind: e.def.kind, point, dir });
  damage(target, { amount: Math.max(e.health, e.def.maxHealth), cause: FINISHER, point, normal: dir.clone().negate(), dir });
}

/** True while the move has the player's hands. */
export function stepFinisher(dt: number) {
  const pressed = consume("melee");
  if (pressed) asked = clock.time;
  if (!current) {
    const enemy = enemiesAhead(REACH, CONE, (e) => e.state === "staggered")[0]?.enemy;
    tell(enemy?.id ?? null);
    if (!enemy) {
      if (pressed) emit("melee:swing", {});
      return false;
    }
    if (asked < 0 || clock.time - asked > BUFFER) return false;
    asked = -1;
    tell(null);
    const lunge: Lunge = { to: new Vector3(), look: new Vector3(), left: LUNGE };
    follow(enemy, lunge);
    current = { enemy, age: 0, struck: false, lunge };
    startLunge(lunge);
    protectPlayer(TIME + GRACE);
    emit("finisher:started", { enemy: enemy.id, kind: enemy.def.kind, pos: enemy.pos, strikeIn: STRIKE, time: TIME });
    return true;
  }
  const c = current;
  c.age += dt;
  if (!c.struck) {
    // Killed by something else on the way in.
    if (c.enemy.state === "dying") {
      resetFinisher();
      return false;
    }
    follow(c.enemy, c.lunge);
    if (c.age >= STRIKE) {
      c.struck = true;
      strike(c.enemy, c.lunge.to);
      c.lunge.to.copy(player.pos);
    }
  }
  if (c.age < TIME) return true;
  resetFinisher();
  return false;
}

export function resetFinisher() {
  asked = -1;
  current = null;
  tell(null);
  endLunge();
}
