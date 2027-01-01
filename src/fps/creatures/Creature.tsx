import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Matrix4, Vector3 } from "three";
import { on } from "../core/events";
import { clock, FRAME } from "../core/system";
import type { Enemy } from "../enemies/types";
import { enemies } from "../enemies/enemies";
import { remember } from "./remains";
import { worldSkin } from "./worldSkin";
import { createCreature, profiles, type Kind } from "./index";
import type { createRig, Motion } from "./rig";
import type { CreatureDef } from "./types";

type Appearance = { fade?: number; phase?: number; exposed?: readonly boolean[] };

function poseOf(enemy: Enemy & Appearance, distance: number): Motion {
  const { action, actionTime, state, stateTime, def } = enemy;
  const health = enemy.health / def.maxHealth;
  const move = enemy.memory.move ?? 0;
  const phase = enemy.phase ?? (health > 2 / 3 ? 1 : health > 1 / 3 ? 2 : 3);
  const probeRow = enemies.indexOf(enemy) * 2;
  const center = def.height * .5 + (def.kind === "cria" ? enemy.renderPos.y : 0);
  const base = { facing: Math.PI, velocity: enemy.vel.length(), distance, health, phase, move,
    exposed: enemy.exposed, probeRow, center, id: enemy.id, clock: clock.time, place: enemy.renderPos, yaw: enemy.yaw,
    airborne: !enemy.grounded && !enemy.passive };
  if (state === "staggered") return { ...base, state: "stagger", time: stateTime };
  if (action === "stunned") return { ...base, state: "stagger", time: actionTime };
  const hitAge = clock.time - enemy.hurtAt;
  if (action === "windup" || action === "attack") {
    const pace = action === "windup" && enemy.memory.windup > 0
      ? profiles[def.kind as Kind].windup / enemy.memory.windup : 1;
    return { ...base, state: action, time: actionTime * pace, hitAge };
  }
  const fade = (enemy.fade ?? 0) * .81;
  return { ...base, state: action === "move" ? "move" : "idle", time: actionTime, hitAge, fade };
}

/** The dead are not drawn here: remains.ts keeps their last pose and vfx/gore takes it apart. */
function motion(enemy: Enemy, distance: number) {
  const pose = poseOf(enemy, distance);
  remember(enemy, pose);
  return pose;
}

/** Shots throw the part they land on. */
const feelHits = (rig: ReturnType<typeof createRig>, mine: (id: number) => boolean) => {
  const dir = new Vector3();
  return on("hit:enemy", ({ enemy, point, normal, damage }) => {
    if (damage > 0 && mine(enemy)) rig.strike(enemy, point, dir.copy(normal).negate(), Math.min(1.7, .3 + damage / 45));
  });
};

export function Swarm({ pack }: { pack: Enemy[] }) {
  const capacity = Math.max(40, pack.length);
  const rig = useMemo(() => {
    const rig = createCreature("cria", capacity);
    rig.mesh.material = worldSkin;
    return rig;
  }, [capacity]);
  const transform = useMemo(() => new Matrix4(), []);
  useEffect(() => rig.dispose, [rig]);
  useEffect(() => feelHits(rig, id => pack.some(e => e.id === id)), [rig, pack]);
  useFrame(({ camera }) => {
    rig.begin();
    for (const enemy of pack) {
      if (enemy.state === "dying") continue;
      transform.makeRotationY(enemy.yaw);
      if (enemy.state === "spawning") {
        const y = Math.max(.01, enemy.stateTime / Math.max(.01, enemy.def.spawnTime));
        transform.elements[5] = Math.min(1, y);
      }
      transform.setPosition(enemy.renderPos);
      rig.append(motion(enemy, camera.position.distanceTo(enemy.renderPos)), transform);
    }
    rig.end();
  }, FRAME.visuals);
  return <primitive object={rig.group} />;
}

export function creatureLook(kind: Kind): CreatureDef {
  function Creature({ enemy }: { enemy: Enemy }) {
    const rig = useMemo(() => {
      const rig = createCreature(kind);
      rig.mesh.material = worldSkin;
      return rig;
    }, []);
    useEffect(() => rig.dispose, [rig]);
    useEffect(() => feelHits(rig, id => id === enemy.id), [rig, enemy]);
    useFrame(({ camera }) => {
      if (enemy.state === "dying") {
        rig.group.visible = false;
        return;
      }
      rig.update(motion(enemy, camera.position.distanceTo(enemy.renderPos)));
      rig.group.scale.y = enemy.state === "spawning" ? Math.min(1, enemy.stateTime / Math.max(.01, enemy.def.spawnTime)) : 1;
    }, FRAME.visuals);
    return <primitive object={rig.group} />;
  }
  return { kind, Component: Creature };
}
