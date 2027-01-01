import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { Matrix4 } from "three";
import { clock, FRAME } from "../core/system";
import type { Enemy } from "../enemies/types";
import { enemies } from "../enemies/enemies";
import { worldSkin } from "./worldSkin";
import { createCreature, profiles, type Kind } from "./index";
import type { Motion } from "./rig";
import type { CreatureDef } from "./types";

type Appearance = { fade?: number; phase?: number; exposed?: readonly boolean[] };

function motion(enemy: Enemy & Appearance, distance: number): Motion {
  const { action, actionTime, state, stateTime, def } = enemy;
  const health = enemy.health / def.maxHealth;
  const move = def.kind === "coloso" || def.kind === "sacerdote" ? enemy.memory.move : 0;
  const phase = enemy.phase ?? (health > 2 / 3 ? 1 : health > 1 / 3 ? 2 : 3);
  const probeRow = enemies.indexOf(enemy) * 2;
  const center = def.height * .5 + (def.kind === "cria" ? enemy.renderPos.y : 0);
  const base = { facing: Math.PI, velocity: enemy.vel.length(), distance, health, phase, move,
    exposed: enemy.exposed, probeRow, center };
  if (state === "dying")
    return { ...base, state: "death", time: stateTime / Math.max(.01, def.dyingTime) };
  if (state === "staggered") return { ...base, state: "stagger", time: stateTime };
  if (action === "stunned") return { ...base, state: "stagger", time: actionTime };
  const hitAge = clock.time - enemy.hurtAt;
  if (action === "windup" || action === "attack") {
    const pace = def.kind === "coloso" && action === "windup" && enemy.memory.windup > 0
      ? profiles.coloso.windup / enemy.memory.windup : 1;
    return { ...base, state: action, time: actionTime * pace, hitAge };
  }
  const fade = (enemy.fade ?? 0) * .81;
  return { ...base, state: action === "move" ? "move" : "idle", time: actionTime, hitAge, fade };
}

export function Swarm({ pack }: { pack: Enemy[] }) {
  const capacity = Math.max(40, pack.length);
  const rig = useMemo(() => {
    const rig = createCreature("cria", capacity);
    rig.mesh.material = worldSkin;
    return rig;
  }, [capacity]);
  const transform = useMemo(() => new Matrix4(), []);
  useEffect(() => rig.dispose, [rig]);
  useFrame(({ camera }) => {
    rig.begin();
    for (const enemy of pack) {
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
    useFrame(({ camera }) => {
      rig.update(motion(enemy, camera.position.distanceTo(enemy.renderPos)));
      rig.group.scale.y = enemy.state === "spawning" ? Math.min(1, enemy.stateTime / Math.max(.01, enemy.def.spawnTime)) : 1;
    }, FRAME.visuals);
    return <primitive object={rig.group} />;
  }
  return { kind, Component: Creature };
}
