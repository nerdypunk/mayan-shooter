import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { createMonumentMaterial } from "../../voxel/material";
import { clock, FRAME } from "../core/system";
import type { Enemy } from "../enemies/types";
import { createCreature, profiles, type Kind } from "./index";
import { patina, type Motion } from "./rig";
import type { CreatureDef } from "./types";

const skin = createMonumentMaterial(patina());
skin.vertexShader = "varying vec3 vPigment;\n" + skin.vertexShader.replace(
  "void main() {", "void main() { vPigment = instanceColor;",
);
skin.fragmentShader = "varying vec3 vPigment;\n" + skin.fragmentShader
  .replace("texture2D(map, vUv)", "texture2D(map, vUv) * vec4(vPigment, 1.0)")
  .replace("c += tex.rgb * glow", "c += tex.rgb * 0.19; c += tex.rgb * glow");

function motion(enemy: Enemy, windup: number): Motion {
  const { action, actionTime, state, stateTime, def } = enemy;
  const base = { facing: Math.PI, velocity: enemy.vel.length() };
  if (state === "dying")
    return { ...base, state: "death", time: stateTime / Math.max(.01, def.dyingTime) };
  if (state === "staggered") return { ...base, state: "stagger", time: stateTime };
  const hitAge = clock.time - enemy.hurtAt;
  if (action === "windup" || action === "attack") {
    const time = action === "windup" ? Math.min(actionTime, windup - .05) : windup + actionTime;
    return { ...base, state: "attack", time, hitAge };
  }
  return { ...base, state: action === "move" ? "move" : "idle", time: actionTime, hitAge };
}

export function creatureLook(kind: Kind): CreatureDef {
  function Creature({ enemy }: { enemy: Enemy }) {
    const rig = useMemo(() => createCreature(kind, skin), []);
    useEffect(() => rig.dispose, [rig]);
    useFrame(() => {
      rig.update(motion(enemy, profiles[kind].windup));
      rig.group.scale.y = enemy.state === "spawning" ? Math.min(1, enemy.stateTime / Math.max(.01, enemy.def.spawnTime)) : 1;
    }, FRAME.visuals);
    return <primitive object={rig.group} />;
  }
  return { kind, Component: Creature };
}
