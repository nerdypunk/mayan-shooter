import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Frustum, MathUtils, Matrix4, Sphere, Vector3, type Camera } from "three";
import { on } from "../core/events";
import { clock, FRAME } from "../core/system";
import type { Enemy } from "../enemies/types";
import { enemies } from "../enemies/enemies";
import { worldSkin } from "./worldSkin";
import { bodies, createCreature, profiles, type Kind } from "./index";
import { Pile } from "./pile";
import { remember } from "./remains";
import type { Motion } from "./rig";

type Appearance = { fade?: number; phase?: number; exposed?: readonly boolean[] };

function motion(enemy: Enemy & Appearance, distance: number): Motion {
  const { action, state, def } = enemy;
  // The state's own clocks move in steps: back to the moment the picture shows.
  const lag = clock.drawn - clock.time;
  const actionTime = Math.max(0, enemy.actionTime + lag), stateTime = Math.max(0, enemy.stateTime + lag);
  const health = enemy.health / def.maxHealth;
  const move = enemy.memory.move ?? 0;
  const phase = enemy.phase ?? (health > 2 / 3 ? 1 : health > 1 / 3 ? 2 : 3);
  const base = { facing: Math.PI, velocity: enemy.vel.length(), distance, health, phase, move,
    exposed: enemy.exposed, id: enemy.id, clock: clock.drawn, place: enemy.renderPos, yaw: enemy.renderYaw,
    airborne: !enemy.grounded && !enemy.passive };
  if (state === "staggered") return { ...base, state: "stagger", time: stateTime };
  if (action === "stunned") return { ...base, state: "stagger", time: actionTime };
  const hitAge = Math.max(0, clock.drawn - enemy.hurtAt);
  if (action === "windup" || action === "attack") {
    const pace = action === "windup" && enemy.memory.windup > 0
      ? profiles[def.kind as Kind].windup / enemy.memory.windup : 1;
    return { ...base, state: action, time: actionTime * pace, hitAge };
  }
  const fade = (enemy.fade ?? 0) * .81;
  return { ...base, state: action === "move" || (def.heft && base.velocity > .5) ? "move" : "idle", time: actionTime, hitAge, fade };
}

export const inHerd = (kind: string) => kind in profiles;

/** Every creature, whatever its kind, into one pile: the rig of each kind poses them one after another. */
function createHerd() {
  const pile = new Pile(worldSkin, 8192);
  const rigs = new Map(Object.keys(profiles).map(kind =>
    [kind, Array.from({ length: bodies[kind as Kind] ?? 1 }, () => createCreature(kind as Kind, pile))]));
  const rigOf = (kind: string, id: number) => {
    const made = rigs.get(kind);
    return made?.[id % made.length];
  };
  const view = new Matrix4(), frustum = new Frustum(), place = new Matrix4(), body = new Sphere(), dir = new Vector3();
  const seen: { row: number; distance: number }[] = [], spare: typeof seen = [];

  function draw(camera: Camera) {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    spare.push(...seen.splice(0));
    enemies.forEach((enemy, row) => {
      const rig = rigOf(enemy.def.kind, enemy.id);
      // The dead are not drawn here: remains.ts keeps their last pose and vfx/gore takes it apart.
      if (!rig || enemy.state === "dying") return;
      body.center.copy(enemy.renderPos).y += enemy.def.height * .5;
      // Limbs and wings reach well past the capsule.
      body.radius = Math.max(4, enemy.def.height * 1.3);
      if (!frustum.intersectsSphere(body)) return rig.keep(enemy.id);
      const spot = spare.pop() ?? { row, distance: 0 };
      spot.row = row;
      spot.distance = camera.position.distanceTo(enemy.renderPos);
      seen.push(spot);
    });
    // The nearest first: what they cover is not painted twice.
    seen.sort((a, b) => a.distance - b.distance);
    pile.begin();
    for (const { row, distance } of seen) {
      const enemy = enemies[row], { def, renderPos, state, stateTime } = enemy;
      place.makeRotationY(enemy.renderYaw);
      if (state === "spawning") place.elements[5] = MathUtils.clamp(stateTime / Math.max(.01, def.spawnTime), .01, 1);
      place.setPosition(renderPos);
      const pose = motion(enemy, distance);
      remember(enemy, pose);
      pose.probeRow = row * 2;
      pose.center = def.height * .5 + renderPos.y;
      rigOf(def.kind, enemy.id)!.append(pose, place);
    }
    pile.end();
    for (const made of rigs.values()) for (const rig of made) rig.prune();
  }

  /** Shots throw the part they land on. */
  const feelHits = () => on("hit:enemy", ({ enemy, kind, point, normal, damage }) => {
    if (damage > 0) rigOf(kind, enemy)?.strike(enemy, point, dir.copy(normal).negate(), Math.min(1.7, .3 + damage / 45));
  });
  return { pile, draw, feelHits };
}

export function Swarm() {
  const herd = useMemo(createHerd, []);
  useEffect(() => herd.pile.dispose, [herd]);
  useEffect(herd.feelHits, [herd]);
  useFrame(({ camera }) => herd.draw(camera), FRAME.visuals);
  return <primitive object={herd.pile.group} />;
}
