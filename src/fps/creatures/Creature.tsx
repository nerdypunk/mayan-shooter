import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Matrix4 } from "three";
import { clock, FRAME } from "../core/system";
import type { Enemy } from "../enemies/types";
import { enemies } from "../enemies/enemies";
import { worldSkin } from "./worldSkin";
import { createCreature, profiles, type Kind } from "./index";
import { tear } from "../vfx/gore/Gore";
import type { Motion } from "./rig";
import type { CreatureDef } from "./types";

type Appearance = { fade?: number; phase?: number; exposed?: readonly boolean[] };

function motion(enemy: Enemy & Appearance, distance: number): Motion {
  const { action, actionTime, state, stateTime, def } = enemy;
  const health = enemy.health / def.maxHealth;
  const move = def.kind === "coloso" ? enemy.memory.move : 0;
  const phase = enemy.phase ?? (health > 2 / 3 ? 1 : health > 1 / 3 ? 2 : 3);
  const probeRow = enemies.indexOf(enemy) * 2;
  const center = def.height * .5 + (def.kind === "cria" ? enemy.renderPos.y : 0);
  const base = { facing: Math.PI, velocity: enemy.vel.length(), distance, health, phase, move,
    exposed: enemy.exposed, probeRow, center };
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

/** Its own colours, without the flash of the last hit or the pulse of a stagger, for what is left of it. */
function calm(rig: ReturnType<typeof createCreature>, last: Motion) {
  const pose = { ...last, hitAge: Infinity };
  rig.update({ ...pose, state: "idle" });
  const { count, instanceColor } = rig.mesh;
  const colors = instanceColor!.array.slice(0, count * 3);
  rig.update(pose);
  if (rig.mesh.count === count) instanceColor!.array.set(colors);
}

export function Swarm({ pack }: { pack: Enemy[] }) {
  const capacity = Math.max(40, pack.length);
  const rig = useMemo(() => {
    const rig = createCreature("cria", capacity);
    rig.mesh.material = worldSkin;
    return rig;
  }, [capacity]);
  const transform = useMemo(() => new Matrix4(), []);
  const torn = useMemo(() => new WeakSet<Enemy>(), []);
  useEffect(() => rig.dispose, [rig]);
  useFrame(({ camera }) => {
    for (const enemy of pack) {
      if (enemy.state !== "dying" || torn.has(enemy)) continue;
      // Alone in the mesh for a moment, to hand over its blocks and nobody else's.
      torn.add(enemy);
      rig.begin();
      rig.append({ ...motion(enemy, camera.position.distanceTo(enemy.renderPos)), hitAge: Infinity });
      tear(enemy, rig.mesh, transform.makeRotationY(enemy.yaw).setPosition(enemy.renderPos));
    }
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
    const placement = useMemo(() => new Matrix4(), []);
    const torn = useRef(false);
    const last = useRef<Motion | null>(null);
    useEffect(() => rig.dispose, [rig]);
    useFrame(({ camera }) => {
      if (enemy.state === "dying") {
        if (!torn.current) {
          torn.current = true;
          // It falls apart in the very pose it was last seen in.
          calm(rig, last.current ?? motion(enemy, camera.position.distanceTo(enemy.renderPos)));
          tear(enemy, rig.mesh, placement.makeRotationY(enemy.yaw).setPosition(enemy.renderPos));
        }
        rig.group.visible = false;
        return;
      }
      last.current = motion(enemy, camera.position.distanceTo(enemy.renderPos));
      rig.update(last.current);
      rig.group.scale.y = enemy.state === "spawning" ? Math.min(1, enemy.stateTime / Math.max(.01, enemy.def.spawnTime)) : 1;
    }, FRAME.visuals);
    return <primitive object={rig.group} />;
  }
  return { kind, Component: Creature };
}
